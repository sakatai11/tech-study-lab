import { describe, expect, it } from 'vitest'

import {
  DOMAIN_LABELS,
  LESSON_ID_MAX_LENGTH,
  QUESTION_ID_MAX_LENGTH,
  domainKeySchema,
  lessonIdSchema,
  questionIdSchema,
  topicFrontmatterSchema,
  validatedLessonFrontmatterSchema,
} from './content'

const validQuestion = {
  type: 'mcq' as const,
  prompt: 'What is XSS?',
  choices: ['A vulnerability', 'A framework'],
  answerIndex: 0,
  explanation: 'XSS is a vulnerability.',
}

const validLessonFrontmatter = {
  domain: 'security' as const,
  topic: 'xss',
  lessonId: 'security-xss-01',
  title: 'XSS basics',
  estimatedMinutes: 18,
  publishedAt: '2026-07-13',
  questions: [
    {
      id: 'security-xss-01-q1',
      ...validQuestion,
    },
    {
      id: 'security-xss-01-q2',
      ...validQuestion,
    },
  ],
}

describe('topicFrontmatterSchema', () => {
  it('accepts valid topic frontmatter', () => {
    expect(
      topicFrontmatterSchema.safeParse({
        topic: 'xss',
        title: 'XSS',
        order: 1,
      }).success,
    ).toBe(true)
  })

  it('rejects invalid topic frontmatter', () => {
    expect(
      topicFrontmatterSchema.safeParse({
        topic: '',
        title: 'XSS',
        order: 1,
      }).success,
    ).toBe(false)

    expect(
      topicFrontmatterSchema.safeParse({
        topic: 'xss',
        title: '',
        order: 1,
      }).success,
    ).toBe(false)

    expect(
      topicFrontmatterSchema.safeParse({
        topic: 'xss',
        title: 'XSS',
        order: -1,
      }).success,
    ).toBe(false)

    expect(
      topicFrontmatterSchema.safeParse({
        topic: 'xss',
        title: 'XSS',
        order: 1.5,
      }).success,
    ).toBe(false)
  })
})

describe('lessonIdSchema and questionIdSchema', () => {
  it('accept valid ids', () => {
    expect(lessonIdSchema.safeParse('security-xss-01').success).toBe(true)
    expect(questionIdSchema.safeParse('security-xss-01-q1').success).toBe(true)
  })

  it('reject invalid ids', () => {
    const invalidIds = ['Security-xss-01', 'security_xss_01', '', '日本語']

    for (const id of invalidIds) {
      expect(lessonIdSchema.safeParse(id).success).toBe(false)
      expect(questionIdSchema.safeParse(id).success).toBe(false)
    }
  })

  it('accept ids up to the max length and reject longer ids', () => {
    expect(lessonIdSchema.safeParse('a'.repeat(LESSON_ID_MAX_LENGTH)).success).toBe(true)
    expect(lessonIdSchema.safeParse('a'.repeat(LESSON_ID_MAX_LENGTH + 1)).success).toBe(false)
    expect(questionIdSchema.safeParse('a'.repeat(QUESTION_ID_MAX_LENGTH)).success).toBe(true)
    expect(questionIdSchema.safeParse('a'.repeat(QUESTION_ID_MAX_LENGTH + 1)).success).toBe(false)
  })
})

describe('validatedLessonFrontmatterSchema', () => {
  it('accepts questions whose ids match the lesson question ID pattern', () => {
    expect(validatedLessonFrontmatterSchema.safeParse(validLessonFrontmatter).success).toBe(true)
  })

  it('rejects questions whose ids use a different lesson prefix', () => {
    const result = validatedLessonFrontmatterSchema.safeParse({
      ...validLessonFrontmatter,
      questions: [
        {
          ...validLessonFrontmatter.questions[0],
          id: 'security-xss-02-q1',
        },
      ],
    })

    expect(result.success).toBe(false)
    if (result.success) {
      throw new Error('expected validation failure')
    }

    expect(result.error.issues[0]?.path).toEqual(['questions', 0, 'id'])
  })

  it.each(['security-xss-01-q', 'security-xss-01-q-abc'])(
    'rejects questions whose ids omit a numeric suffix',
    (questionId) => {
      const result = validatedLessonFrontmatterSchema.safeParse({
        ...validLessonFrontmatter,
        questions: [
          {
            ...validLessonFrontmatter.questions[0],
            id: questionId,
          },
        ],
      })

      expect(result.success).toBe(false)
    },
  )
})

describe('DOMAIN_LABELS', () => {
  it('covers every domain key and uses unique display orders', () => {
    expect(Object.keys(DOMAIN_LABELS).sort()).toEqual([...domainKeySchema.options].sort())

    const orders = Object.values(DOMAIN_LABELS)
      .map((value) => value.order)
      .sort((a, b) => a - b)

    expect(orders).toEqual([1, 2, 3, 4])
    expect(new Set(orders).size).toBe(4)
  })

  it.each(['2024-02-29', '2099-12-31'])('accepts publishedAt %s', (publishedAt) => {
    expect(
      validatedLessonFrontmatterSchema.parse({ ...validLessonFrontmatter, publishedAt })
        .publishedAt,
    ).toBe(publishedAt)
  })

  it.each(['2026-2-01', '2026/02/01', '2026-02-30', '2026-13-01', '2025-02-29'])(
    'rejects malformed or impossible publishedAt %s',
    (publishedAt) => {
      expect(
        validatedLessonFrontmatterSchema.safeParse({ ...validLessonFrontmatter, publishedAt })
          .success,
      ).toBe(false)
    },
  )

  it('requires publishedAt', () => {
    const { publishedAt: _, ...missingDate } = validLessonFrontmatter
    expect(validatedLessonFrontmatterSchema.safeParse(missingDate).success).toBe(false)
  })

  it('prompts authors to quote a YAML date parsed as a Date', () => {
    expect(() =>
      validatedLessonFrontmatterSchema.parse({
        ...validLessonFrontmatter,
        publishedAt: new Date('2026-07-13'),
      }),
    ).toThrow(/quote/)
  })

  it('requires a positive integer estimatedMinutes', () => {
    expect(
      validatedLessonFrontmatterSchema.safeParse({
        ...validLessonFrontmatter,
        estimatedMinutes: 0,
      }).success,
    ).toBe(false)
    expect(
      validatedLessonFrontmatterSchema.safeParse({
        ...validLessonFrontmatter,
        estimatedMinutes: 1.5,
      }).success,
    ).toBe(false)
    expect(
      validatedLessonFrontmatterSchema.safeParse({
        ...validLessonFrontmatter,
        estimatedMinutes: 12,
      }).success,
    ).toBe(true)
  })
})
