import 'server-only'

import { DOMAIN_LABELS } from '@tsl/shared'

import { getLessonContent, getLessonRouteParams, getOrderedTopicRoutes } from '@/lib/content'

import type { DashboardStaticViewModel } from '../view-model'

/** 初回公開日の降順で選び、同日は教材の表示順で決める。 */
function findNewestLesson() {
  const topicOrders = new Map(
    getOrderedTopicRoutes().map((route) => [`${route.domain}/${route.topic}`, route.order]),
  )

  return getLessonRouteParams()
    .flatMap(({ lesson }) => {
      const content = getLessonContent(lesson)
      if (!content) return []
      return [
        {
          content,
          domainOrder: DOMAIN_LABELS[content.domain].order,
          topicOrder:
            topicOrders.get(`${content.domain}/${content.topic}`) ?? Number.POSITIVE_INFINITY,
        },
      ]
    })
    .sort(
      (a, b) =>
        b.content.publishedAt.localeCompare(a.content.publishedAt) ||
        a.domainOrder - b.domainOrder ||
        a.topicOrder - b.topicOrder ||
        a.content.topic.localeCompare(b.content.topic, 'en') ||
        a.content.lessonId.localeCompare(b.content.lessonId, 'en'),
    )[0]?.content
}

export function loadDashboardStatic(): DashboardStaticViewModel {
  const lesson = findNewestLesson()
  if (!lesson) {
    return { continueHref: '/home', learnHref: undefined, quizHref: undefined }
  }

  const learnHref = `/learn/${lesson.domain}/${lesson.topic}/${lesson.lessonId}`
  return {
    continueHref: learnHref,
    learnHref,
    quizHref: `/quiz/${lesson.lessonId}`,
    continueTitle: lesson.title,
    continueEstimatedMinutes: lesson.estimatedMinutes,
    continueQuestionCount: lesson.questions.length,
  }
}

/**
 * 最近のアクティビティに出すレッスン名。content 由来の静的データとして、
 * ビルド時に page から Client へ props で渡す（ADR-0019）。
 */
export function loadLessonTitles(): Record<string, string> {
  return Object.fromEntries(
    getLessonRouteParams().flatMap(({ lesson }) => {
      const content = getLessonContent(lesson)
      return content ? [[lesson, content.title] as const] : []
    }),
  )
}
