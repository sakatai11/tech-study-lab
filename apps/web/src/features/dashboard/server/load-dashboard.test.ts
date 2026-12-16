import { afterEach, describe, expect, it, vi } from 'vitest'

const getLessonRouteParams = vi.hoisted(() =>
  vi.fn((): { domain: string; topic: string; lesson: string }[] => []),
)
const getLessonContent = vi.hoisted(() => vi.fn())
const getOrderedTopicRoutes = vi.hoisted(() =>
  vi.fn((): { domain: string; topic: string; order: number }[] => []),
)

vi.mock('@/lib/content', () => ({
  getLessonContent,
  getLessonRouteParams,
  getOrderedTopicRoutes,
}))

import { loadDashboardStatic, loadLessonTitles } from './load-dashboard'

function mockSameDayLessons(routes: ReturnType<typeof getLessonRouteParams>) {
  getLessonRouteParams.mockReturnValue(routes)
  getLessonContent.mockImplementation((lessonId: string) => ({
    ...routes.find((route) => route.lesson === lessonId),
    lessonId,
    publishedAt: '2026-10-17',
    title: lessonId === 'security-xss-01' ? 'XSSを防ぐ安全な画面表示' : lessonId,
    estimatedMinutes: 18,
    questions: [{ id: 'q1' }],
  }))
}

describe('loadDashboardStatic', () => {
  afterEach(() => {
    getLessonRouteParams.mockReset()
    getLessonRouteParams.mockReturnValue([])
    getLessonContent.mockReset()
    getOrderedTopicRoutes.mockReset()
    getOrderedTopicRoutes.mockReturnValue([])
  })

  it('uses /home when no bundled lesson is available', () => {
    expect(loadDashboardStatic()).toEqual({
      continueHref: '/home',
      learnHref: undefined,
      quizHref: undefined,
    })
  })

  it('exposes metadata for the newest lesson even when it comes last in display order', () => {
    getLessonRouteParams.mockReturnValue([
      { domain: 'security', topic: 'xss', lesson: 'security-xss-01' },
      { domain: 'frontend', topic: 'vue', lesson: 'frontend-vue-02' },
    ])
    getLessonContent.mockImplementation((lesson: string) =>
      lesson === 'frontend-vue-02'
        ? {
            domain: 'frontend',
            topic: 'vue',
            lessonId: lesson,
            publishedAt: '2026-12-14',
            title: 'Vue の基本',
            estimatedMinutes: 18,
            questions: [{ id: 'q1' }],
          }
        : {
            domain: 'security',
            topic: 'xss',
            lessonId: lesson,
            publishedAt: '2026-07-13',
            title: 'XSS',
            estimatedMinutes: 10,
            questions: [],
          },
    )

    expect(loadDashboardStatic()).toEqual({
      continueHref: '/learn/frontend/vue/frontend-vue-02',
      continueTitle: 'Vue の基本',
      continueEstimatedMinutes: 18,
      continueQuestionCount: 1,
      learnHref: '/learn/frontend/vue/frontend-vue-02',
      quizHref: '/quiz/frontend-vue-02',
    })
  })

  it('breaks publication date ties by domain order, topic order, topic name, then lesson ID', () => {
    // bundle は content/ のパス順なので backend が先に来る。表示順では security が先頭。
    mockSameDayLessons([
      { domain: 'backend', topic: 'auth', lesson: 'backend-auth-01' },
      { domain: 'frontend', topic: 'react', lesson: 'frontend-react-01' },
      { domain: 'security', topic: 'csrf', lesson: 'security-csrf-01' },
      {
        domain: 'security',
        topic: 'sql-injection',
        lesson: 'security-sql-injection-01',
      },
      { domain: 'security', topic: 'xxe', lesson: 'security-xxe-01' },
      { domain: 'security', topic: 'xss', lesson: 'security-xss-02' },
      { domain: 'security', topic: 'xss', lesson: 'security-xss-01' },
    ])
    getOrderedTopicRoutes.mockReturnValue([
      { domain: 'backend', topic: 'auth', order: 0 },
      { domain: 'frontend', topic: 'react', order: 0 },
      { domain: 'security', topic: 'csrf', order: 1 },
      { domain: 'security', topic: 'xxe', order: 0 },
      { domain: 'security', topic: 'sql-injection', order: 2 },
      { domain: 'security', topic: 'xss', order: 0 },
    ])
    expect(loadDashboardStatic()).toMatchObject({
      continueHref: '/learn/security/xss/security-xss-01',
      continueTitle: 'XSSを防ぐ安全な画面表示',
      learnHref: '/learn/security/xss/security-xss-01',
      quizHref: '/quiz/security-xss-01',
    })
  })

  it('falls back to the next domain when the leading domain has no lessons', () => {
    mockSameDayLessons([
      { domain: 'backend', topic: 'auth', lesson: 'backend-auth-01' },
      { domain: 'frontend', topic: 'react', lesson: 'frontend-react-01' },
    ])
    getOrderedTopicRoutes.mockReturnValue([
      { domain: 'backend', topic: 'auth', order: 0 },
      { domain: 'frontend', topic: 'react', order: 0 },
      { domain: 'security', topic: 'xss', order: 0 },
    ])

    expect(loadDashboardStatic().quizHref).toBe('/quiz/frontend-react-01')
  })
})

describe('loadLessonTitles [ADR-0019]', () => {
  afterEach(() => {
    getLessonRouteParams.mockReset()
    getLessonRouteParams.mockReturnValue([])
    getLessonContent.mockReset()
  })

  it('maps bundled lesson IDs to titles as serializable props', () => {
    getLessonRouteParams.mockReturnValue([
      { domain: 'security', topic: 'xss', lesson: 'lesson-1' },
      { domain: 'security', topic: 'xss', lesson: 'missing' },
    ])
    getLessonContent.mockImplementation((lesson: string) =>
      lesson === 'lesson-1' ? { title: 'XSS lesson' } : undefined,
    )

    expect(loadLessonTitles()).toEqual({ 'lesson-1': 'XSS lesson' })
  })
})
