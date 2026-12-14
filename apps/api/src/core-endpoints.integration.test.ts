import { SELF, applyD1Migrations, env } from 'cloudflare:test'
import { drizzle } from 'drizzle-orm/d1'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { type DomainKey, LESSON_ID_MAX_LENGTH, QUESTION_ID_MAX_LENGTH } from '@tsl/shared'

import initialMigration from '../drizzle/migrations/0000_flowery_quasar.sql?raw'
import srsVersionMigration from '../drizzle/migrations/0001_add_srs_version.sql?raw'
import questionMetadataMigration from '../drizzle/migrations/0002_nasty_guardsmen.sql?raw'

import { createAnswerDeps } from './dal/answer-repository'
import { createReviewDeps } from './dal/review-repository'
import { FIXED_USER_ID } from './fixed-user'
import { createPublicApiApp } from './index'
import type { PlatformRateLimiter } from './persistent-write-rate-limit'
import { SrsConflictError } from './services/errors'

declare global {
  namespace Cloudflare {
    interface Env {
      DB: D1Database
      WEB_ORIGIN: string
    }
  }
}

function migrationQueries(sql: string): string[] {
  return sql
    .split('--> statement-breakpoint')
    .map((query) => query.trim())
    .filter((query) => query.length > 0)
}

async function seedQuestion(
  questionId: string,
  answerIndex: number,
  metadata?: {
    domain: DomainKey
    topic: string
    lessonId: string
    isActive?: boolean
  },
): Promise<void> {
  if (!metadata) {
    await env.DB.prepare('INSERT INTO questions (question_id, answer_index) VALUES (?, ?)')
      .bind(questionId, answerIndex)
      .run()
    return
  }

  await env.DB.prepare(
    'INSERT INTO questions (question_id, answer_index, domain, topic, lesson_id, is_active) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(
      questionId,
      answerIndex,
      metadata.domain,
      metadata.topic,
      metadata.lessonId,
      metadata.isActive === false ? 0 : 1,
    )
    .run()
}

async function seedLesson(lessonId: string, isActive = true): Promise<void> {
  await seedQuestion(`${lessonId}-q1`, 0, {
    domain: 'security',
    topic: 'xss',
    lessonId,
    isActive,
  })
}

async function countPersistentWrites(): Promise<unknown> {
  return await env.DB.prepare(
    'SELECT (SELECT COUNT(*) FROM answer_logs) AS answer_logs, (SELECT COUNT(*) FROM lesson_views) AS lesson_views, (SELECT COUNT(*) FROM srs_states) AS srs_states',
  ).first()
}

async function seedSrsState(
  questionId: string,
  dueAt: number,
  userId = FIXED_USER_ID,
  intervalDays = 1,
): Promise<void> {
  await env.DB.prepare(
    'INSERT INTO srs_states (user_id, question_id, ease, interval_days, due_at, reps, lapses) VALUES (?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(userId, questionId, 2500, intervalDays, dueAt, 1, 0)
    .run()
}

const allowingLimiter: PlatformRateLimiter = {
  async limit() {
    return { success: true }
  },
}

const allowingRateLimiters = {
  answers: allowingLimiter,
  lessonViews: allowingLimiter,
}

async function fetchPublic(path: string, init?: RequestInit): Promise<Response> {
  return await createPublicApiApp(async () => undefined, {
    rateLimiters: allowingRateLimiters,
  }).fetch(
    new Request(`https://api.example.com${path}`, {
      ...init,
      headers: {
        ...Object.fromEntries(new Headers(init?.headers)),
        'Cf-Access-Jwt-Assertion': 'valid-token',
      },
    }),
    {
      ...env,
      ACCESS_ISSUER: 'https://team.cloudflareaccess.com',
      ACCESS_AUDIENCE: 'access-audience',
    },
  )
}

describe('core API endpoints', () => {
  beforeAll(async () => {
    await applyD1Migrations(env.DB, [
      { name: '0000_flowery_quasar.sql', queries: migrationQueries(initialMigration) },
      { name: '0001_add_srs_version.sql', queries: migrationQueries(srsVersionMigration) },
      {
        name: '0002_nasty_guardsmen.sql',
        queries: migrationQueries(questionMetadataMigration),
      },
    ])
  })

  beforeEach(async () => {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM answer_logs'),
      env.DB.prepare('DELETE FROM srs_states'),
      env.DB.prepare('DELETE FROM questions'),
      env.DB.prepare('DELETE FROM lesson_views'),
    ])
  })

  it('ミドルウェアで確定したユーザーの教材閲覧を記録する [ADR-0003]', async () => {
    await seedLesson('security-xss-01')

    const response = await fetchPublic('/lesson-views', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ lessonId: 'security-xss-01' }),
    })

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toEqual({ recorded: true })
    await expect(
      env.DB.prepare('SELECT user_id, lesson_id, viewed_at FROM lesson_views').all(),
    ).resolves.toMatchObject({
      results: [
        {
          user_id: FIXED_USER_ID,
          lesson_id: 'security-xss-01',
          viewed_at: expect.any(Number),
        },
      ],
    })
  })

  it('クライアント指定の userId を拒否し教材閲覧を記録しない [ADR-0003]', async () => {
    const response = await fetchPublic('/lesson-views', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        lessonId: 'security-xss-01',
        userId: 'untrusted-user',
      }),
    })

    expect(response.status).toBe(400)
    await expect(env.DB.prepare('SELECT * FROM lesson_views').all()).resolves.toMatchObject({
      results: [],
    })
  })

  it.each([
    { case: '同期済みの問題がない', seed: async () => undefined },
    {
      case: 'content から外れて inactive になった',
      seed: () => seedLesson('security-xss-01', false),
    },
  ])('$case lessonId の閲覧は記録せず 404 を返す [ADR-0022]', async ({ seed }) => {
    await seed()

    const response = await fetchPublic('/lesson-views', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ lessonId: 'security-xss-01' }),
    })

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({
      error: {
        code: 'LESSON_NOT_FOUND',
        message: 'Lesson not found: security-xss-01',
      },
    })
    await expect(countPersistentWrites()).resolves.toEqual({
      answer_logs: 0,
      lesson_views: 0,
      srs_states: 0,
    })
  })

  it.each([
    { case: '上限を超える長さの', lessonId: 'a'.repeat(LESSON_ID_MAX_LENGTH + 1) },
    { case: '大文字を含む', lessonId: 'Security-xss-01' },
    { case: '許可しない記号を含む', lessonId: "security-xss-01' OR '1'='1" },
  ])('$case lessonId は検証で拒否し記録しない [ADR-0022]', async ({ lessonId }) => {
    await seedLesson(lessonId)

    const response = await fetchPublic('/lesson-views', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ lessonId }),
    })

    expect(response.status).toBe(400)
    await expect(countPersistentWrites()).resolves.toEqual({
      answer_logs: 0,
      lesson_views: 0,
      srs_states: 0,
    })
  })

  it.each([
    { case: '上限を超える長さの', questionId: 'a'.repeat(QUESTION_ID_MAX_LENGTH + 1) },
    { case: '大文字を含む', questionId: 'Security-xss-01-q1' },
    { case: '許可しない記号を含む', questionId: 'security_xss_01_q1' },
  ])('$case questionId は検証で拒否し解答を記録しない [ADR-0022]', async ({ questionId }) => {
    await seedQuestion(questionId, 0)

    const response = await fetchPublic('/answers', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ questionId, selectedIndex: 0 }),
    })

    expect(response.status).toBe(400)
    await expect(countPersistentWrites()).resolves.toEqual({
      answer_logs: 0,
      lesson_views: 0,
      srs_states: 0,
    })
  })

  it('grades an answer and atomically records its log and next SRS state for the fixed user [ADR-0002] [ADR-0005]', async () => {
    await seedQuestion('question-1', 2)

    const response = await fetchPublic('/answers', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        questionId: 'question-1',
        selectedIndex: 2,
        responseTimeMs: 800,
      }),
    })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ isCorrect: true, correctIndex: 2 })
    await expect(
      env.DB.prepare(
        'SELECT user_id, question_id, is_correct, response_time_ms FROM answer_logs',
      ).all(),
    ).resolves.toMatchObject({
      results: [
        {
          user_id: FIXED_USER_ID,
          question_id: 'question-1',
          is_correct: 1,
          response_time_ms: 800,
        },
      ],
    })
    await expect(
      env.DB.prepare('SELECT user_id, question_id, interval_days, reps FROM srs_states').all(),
    ).resolves.toMatchObject({
      results: [
        {
          user_id: FIXED_USER_ID,
          question_id: 'question-1',
          interval_days: 1,
          reps: 1,
        },
      ],
    })
  })

  it('maps a missing authoritative question to the public 404 error contract [ADR-0002]', async () => {
    const response = await fetchPublic('/answers', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ questionId: 'missing-question', selectedIndex: 0 }),
    })

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({
      error: {
        code: 'QUESTION_NOT_FOUND',
        message: 'Question not found: missing-question',
      },
    })
  })

  it('rejects a client-provided userId before it can affect the fixed user context [ADR-0003]', async () => {
    const response = await fetchPublic('/answers', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        questionId: 'question-1',
        selectedIndex: 2,
        userId: 'untrusted-user',
      }),
    })

    expect(response.status).toBe(400)
    await expect(env.DB.prepare('SELECT * FROM answer_logs').all()).resolves.toMatchObject({
      results: [],
    })
  })

  it.each([
    { endpoint: '/answers', body: { questionId: 'question-1', selectedIndex: 0 } },
    { endpoint: '/lesson-views', body: { lessonId: 'security-xss-01' } },
  ])(
    'returns the shared 429 contract before a public $endpoint D1 write [ADR-0004]',
    async ({ endpoint, body }) => {
      const deniedLimiter: PlatformRateLimiter = {
        async limit() {
          return { success: false }
        },
      }
      const rateLimiters = { answers: deniedLimiter, lessonViews: deniedLimiter }
      const request = new Request(`https://api.example.com${endpoint}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'Cf-Access-Jwt-Assertion': 'valid-token' },
        body: JSON.stringify(body),
      })
      const response = await createPublicApiApp(async () => undefined, { rateLimiters }).fetch(
        request,
        {
          ...env,
          ACCESS_AUDIENCE: 'access-audience',
          ACCESS_ISSUER: 'https://team.cloudflareaccess.com',
          WEB_ORIGIN: 'https://web.example.com',
        },
      )

      expect(response.status).toBe(429)
      expect(response.headers.get('Retry-After')).toBe('60')
      await expect(response.json()).resolves.toEqual({
        error: { code: 'RATE_LIMITED', message: 'Too Many Requests' },
      })
      await expect(
        env.DB.prepare(
          'SELECT (SELECT COUNT(*) FROM answer_logs) AS answer_logs, (SELECT COUNT(*) FROM lesson_views) AS lesson_views, (SELECT COUNT(*) FROM srs_states) AS srs_states',
        ).first(),
      ).resolves.toEqual({ answer_logs: 0, lesson_views: 0, srs_states: 0 })
    },
  )

  it.each([
    { endpoint: '/answers', body: { questionId: 'question-1', selectedIndex: 0 } },
    { endpoint: '/lesson-views', body: { lessonId: 'security-xss-01' } },
  ])(
    'fails closed without D1 changes when the limiter is unavailable for $endpoint [ADR-0004]',
    async ({ endpoint, body }) => {
      const unavailableLimiter: PlatformRateLimiter = {
        async limit() {
          throw new Error('limiter unavailable')
        },
      }
      const response = await createPublicApiApp(async () => undefined, {
        rateLimiters: { answers: unavailableLimiter, lessonViews: unavailableLimiter },
      }).fetch(
        new Request(`http://localhost${endpoint}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        }),
        env,
      )

      expect(response.status).toBe(503)
      await expect(response.json()).resolves.toEqual({
        error: { code: 'RATE_LIMIT_UNAVAILABLE', message: 'Rate limit unavailable' },
      })
      await expect(
        env.DB.prepare(
          'SELECT (SELECT COUNT(*) FROM answer_logs) AS answer_logs, (SELECT COUNT(*) FROM lesson_views) AS lesson_views, (SELECT COUNT(*) FROM srs_states) AS srs_states',
        ).first(),
      ).resolves.toEqual({ answer_logs: 0, lesson_views: 0, srs_states: 0 })
    },
  )

  it('records exactly one answer log per answer when it updates an existing SRS state [ADR-0009]', async () => {
    await seedQuestion('question-1', 2)

    for (const selectedIndex of [2, 0]) {
      const response = await fetchPublic('/answers', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ questionId: 'question-1', selectedIndex }),
      })
      expect(response.status).toBe(200)
    }

    await expect(
      env.DB.prepare(
        'SELECT is_correct FROM answer_logs ORDER BY answered_at, is_correct DESC',
      ).all(),
    ).resolves.toMatchObject({ results: [{ is_correct: 1 }, { is_correct: 0 }] })
    await expect(
      env.DB.prepare('SELECT reps, lapses, version FROM srs_states').first(),
    ).resolves.toEqual({
      reps: 0,
      lapses: 1,
      version: 2,
    })
  })

  it('rejects a stale SRS version without writing the answer log or the SRS state [ADR-0009]', async () => {
    await seedSrsState('question-1', 1_000)
    await env.DB.prepare('UPDATE srs_states SET version = 1 WHERE question_id = ?')
      .bind('question-1')
      .run()

    await expect(
      createAnswerDeps(drizzle(env.DB)).recordAnswer({
        userId: FIXED_USER_ID,
        questionId: 'question-1',
        isCorrect: true,
        answeredAt: 2_000,
        nextSrs: { ease: 2600, intervalDays: 6, reps: 2, lapses: 0, dueAt: 9_000 },
        expectedVersion: 0,
      }),
    ).rejects.toBeInstanceOf(SrsConflictError)

    await expect(env.DB.prepare('SELECT * FROM answer_logs').all()).resolves.toMatchObject({
      results: [],
    })
    await expect(
      env.DB.prepare('SELECT interval_days, reps, version FROM srs_states').first(),
    ).resolves.toEqual({ interval_days: 1, reps: 1, version: 1 })
  })

  describe('persistent write success logs', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('emits a PII-free success event after each persistent write [ADR-0004]', async () => {
      const info = vi.spyOn(console, 'info').mockImplementation(() => undefined)
      await seedQuestion('question-1', 2)
      await seedLesson('security-xss-01')

      const answerResponse = await fetchPublic('/answers', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ questionId: 'question-1', selectedIndex: 2 }),
      })
      const lessonViewResponse = await fetchPublic('/lesson-views', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ lessonId: 'security-xss-01' }),
      })

      expect(answerResponse.status).toBe(200)
      expect(lessonViewResponse.status).toBe(201)
      expect(info.mock.calls).toEqual([
        [
          JSON.stringify({
            event: 'persistent_write_succeeded',
            endpoint: 'POST /answers',
            writeUnit: 'answer_log_and_srs_state',
          }),
        ],
        [
          JSON.stringify({
            event: 'persistent_write_succeeded',
            endpoint: 'POST /lesson-views',
            writeUnit: 'lesson_view',
          }),
        ],
      ])
    })
  })

  it('returns due items at the due boundary in order with a maximum of twenty items [ADR-0005]', async () => {
    const now = Date.now()
    await Promise.all(
      Array.from({ length: 21 }, (_, index) =>
        seedSrsState(`question-${index + 1}`, now - (21 - index) * 1_000),
      ),
    )
    await seedSrsState('not-due', now + 60_000)
    await seedSrsState('other-user', now - 60_000, 'another-user')

    const [queueResponse, countResponse] = await Promise.all([
      fetchPublic('/review/queue'),
      fetchPublic('/dashboard/due-count'),
    ])

    expect(queueResponse.status).toBe(200)
    await expect(queueResponse.json()).resolves.toEqual({
      hasMore: true,
      items: Array.from({ length: 20 }, (_, index) => ({
        questionId: `question-${index + 1}`,
        dueAt: now - (21 - index) * 1_000,
      })),
    })
    expect(countResponse.status).toBe(200)
    await expect(countResponse.json()).resolves.toEqual({ dueCount: 21 })
  })

  it('includes a state due exactly at the supplied time in the queue and count [ADR-0005]', async () => {
    const now = 1_700_000_000_000
    await seedSrsState('before', now - 1)
    await seedSrsState('at-boundary', now)
    await seedSrsState('after', now + 1)

    const reviewDeps = createReviewDeps(drizzle(env.DB))

    await expect(reviewDeps.findDueQuestions(FIXED_USER_ID, now)).resolves.toEqual({
      hasMore: false,
      items: [
        { questionId: 'before', dueAt: now - 1 },
        { questionId: 'at-boundary', dueAt: now },
      ],
    })
    await expect(reviewDeps.countDueQuestions(FIXED_USER_ID, now)).resolves.toBe(2)
  })

  it('returns ordered four-domain summaries with active questions, mastery boundary, and user isolation [ADR-0003] [ADR-0006]', async () => {
    await seedQuestion('security-1', 0, {
      domain: 'security',
      topic: 'xss',
      lessonId: 'security-xss-01',
    })
    await seedQuestion('security-2', 0, {
      domain: 'security',
      topic: 'xss',
      lessonId: 'security-xss-01',
    })
    await seedQuestion('security-3', 0, {
      domain: 'security',
      topic: 'csrf',
      lessonId: 'security-csrf-01',
      isActive: false,
    })
    await seedQuestion('backend-1', 0, {
      domain: 'backend',
      topic: 'api',
      lessonId: 'backend-api-01',
    })
    await seedSrsState('security-1', 1_700_000_000_000, FIXED_USER_ID, 20)
    await seedSrsState('security-2', 1_700_000_000_000, FIXED_USER_ID, 21)
    await seedSrsState('security-2', 1_700_000_000_000, 'another-user', 99)
    await seedSrsState('backend-1', 1_700_000_000_000, FIXED_USER_ID, 21)

    const response = await fetchPublic('/domains')

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      domains: [
        {
          domain: 'security',
          masteredQuestionCount: 1,
          totalQuestionCount: 2,
          masteryRate: 50,
          topicCount: 1,
          lessonCount: 1,
        },
        {
          domain: 'frontend',
          masteredQuestionCount: 0,
          totalQuestionCount: 0,
          masteryRate: 0,
          topicCount: 0,
          lessonCount: 0,
        },
        {
          domain: 'backend',
          masteredQuestionCount: 1,
          totalQuestionCount: 1,
          masteryRate: 100,
          topicCount: 1,
          lessonCount: 1,
        },
        {
          domain: 'architecture',
          masteredQuestionCount: 0,
          totalQuestionCount: 0,
          masteryRate: 0,
          topicCount: 0,
          lessonCount: 0,
        },
      ],
    })
  })

  it('keeps the domains route behind Access and maps repository failures to 500 [ADR-0008] [ADR-0021]', async () => {
    const publicResponse = await createPublicApiApp().fetch(
      new Request('https://api.example.com/domains'),
      {
        ...env,
        ACCESS_AUDIENCE: 'access-audience',
        ACCESS_ISSUER: 'https://team.cloudflareaccess.com',
        WEB_ORIGIN: 'https://web.example.com',
      },
    )
    expect(publicResponse.status).toBe(401)

    const failingDb = {
      prepare() {
        throw new Error('D1 query failed')
      },
    } as unknown as D1Database
    const failingResponse = await createPublicApiApp(async () => undefined).fetch(
      new Request('http://localhost/domains'),
      { ...env, DB: failingDb },
    )
    expect(failingResponse.status).toBe(500)
    await expect(failingResponse.json()).resolves.toEqual({
      error: { code: 'INTERNAL', message: 'Internal Server Error' },
    })
  })

  it('allows an Access-verified public write and rejects unauthorized writes before D1 changes [ADR-0008] [ADR-0021]', async () => {
    const app = createPublicApiApp(async () => undefined, { rateLimiters: allowingRateLimiters })
    const bindings = {
      ...env,
      ACCESS_AUDIENCE: 'access-audience',
      ACCESS_ISSUER: 'https://team.cloudflareaccess.com',
      WEB_ORIGIN: 'https://web.example.com',
    }
    const lessonViewRequest = (headers: Record<string, string> = {}) =>
      new Request('https://api.example.com/lesson-views', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify({ lessonId: 'security-xss-01' }),
      })

    await seedQuestion('protected-question', 0)
    await seedLesson('security-xss-01')
    const [unauthorizedLessonView, unauthorizedAnswer] = await Promise.all([
      app.fetch(lessonViewRequest(), bindings),
      app.fetch(
        new Request('https://api.example.com/answers', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ questionId: 'protected-question', selectedIndex: 0 }),
        }),
        bindings,
      ),
    ])

    expect(unauthorizedLessonView.status).toBe(401)
    expect(unauthorizedAnswer.status).toBe(401)
    await expect(
      env.DB.prepare(
        'SELECT (SELECT COUNT(*) FROM answer_logs) AS answer_logs, (SELECT COUNT(*) FROM lesson_views) AS lesson_views, (SELECT COUNT(*) FROM srs_states) AS srs_states',
      ).first(),
    ).resolves.toEqual({ answer_logs: 0, lesson_views: 0, srs_states: 0 })

    const authorized = await app.fetch(
      lessonViewRequest({ 'Cf-Access-Jwt-Assertion': 'valid-token' }),
      bindings,
    )
    expect(authorized.status).toBe(201)
    await expect(env.DB.prepare('SELECT user_id FROM lesson_views').all()).resolves.toMatchObject({
      results: [{ user_id: FIXED_USER_ID }],
    })
  })

  it('rejects an unauthorized non-loopback write through the default public Worker before D1 changes [ADR-0008] [ADR-0021]', async () => {
    const response = await SELF.fetch('https://api.test/answers', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ questionId: 'protected-question', selectedIndex: 0 }),
    })

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'UNAUTHORIZED', message: 'Unauthorized' },
    })
    await expect(
      env.DB.prepare(
        'SELECT (SELECT COUNT(*) FROM answer_logs) AS answer_logs, (SELECT COUNT(*) FROM lesson_views) AS lesson_views, (SELECT COUNT(*) FROM srs_states) AS srs_states',
      ).first(),
    ).resolves.toEqual({ answer_logs: 0, lesson_views: 0, srs_states: 0 })
  })
})
