// 教材リクエスト Issue から教材を執筆して PR を出すワークフロー（.github/workflows/content-request.yml）の
// 判定を受け持つ（ADR-0027、Issue #333）。
//
// ワークフローの YAML には条件分岐を書きすぎず、起動の可否・Issue 本文の解釈・変更範囲の検査をこのファイルに集めて
// テストで固定する。書き込み権限を持つジョブも実行するため、Node.js の標準モジュール以外を import しない。
//
// コマンド:
//   prepare <issue.json> <owner> <request.md>
//     Issue（REST API の応答）を検査し、教材リクエストを request.md に書き出す。
//     GITHUB_OUTPUT 形式で issue_number・domain・topic・branch を標準出力へ書く。
//   check-changes
//     標準入力の `git diff --cached --name-status -z` を読み、許可されない変更があれば失敗する。
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const CONTENT_REQUEST_LABEL = 'content-request'

/** `packages/shared/src/schema/content.ts` の domainKeySchema と同じ値（テストで一致を検査する）。 */
export const DOMAINS = ['security', 'frontend', 'backend', 'architecture']

const TOPIC_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const NO_RESPONSE = '_No response_'

/**
 * Issue テンプレート（.github/ISSUE_TEMPLATE/content-request.yml）の見出しと、読み取る項目の対応。
 * GitHub の Issue フォームは本文を `### <label>` と値の組で保存する。
 */
export const FIELDS = [
  { key: 'domain', label: '領域', required: true },
  { key: 'topic', label: 'トピック', required: true },
  { key: 'theme', label: 'レッスンのテーマ', required: true },
  { key: 'goals', label: '学習目標', required: true },
  { key: 'points', label: '扱う内容', required: true },
  { key: 'outOfScope', label: '扱わないこと', required: false },
  { key: 'notes', label: '補足・参考資料', required: false },
]

/** Issue フォームの本文を `### 見出し` ごとに分け、見出しと値の Map を返す。 */
export function formSections(body) {
  const sections = new Map()
  let current = null
  const lines = []
  const flush = () => {
    if (current !== null) sections.set(current, lines.join('\n').trim())
    lines.length = 0
  }
  for (const line of String(body ?? '')
    .replace(/\r\n/g, '\n')
    .split('\n')) {
    const heading = line.match(/^###\s+(.+?)\s*$/)
    if (heading) {
      flush()
      current = heading[1]
    } else if (current !== null) lines.push(line)
  }
  flush()
  return sections
}

/** 教材リクエストの本文を解釈する。不備があれば理由を並べた Error を投げる。 */
export function parseContentRequest(body) {
  const sections = formSections(body)
  const request = {}
  const problems = []
  for (const { key, label, required } of FIELDS) {
    const raw = sections.get(label)
    const value = raw === undefined || raw === NO_RESPONSE ? '' : raw
    if (required && value === '') problems.push(`「${label}」が空です`)
    request[key] = value
  }
  if (request.domain !== '' && !DOMAINS.includes(request.domain))
    problems.push(`「領域」は ${DOMAINS.join(' / ')} のいずれかにしてください: ${request.domain}`)
  if (request.topic !== '' && !TOPIC_PATTERN.test(request.topic))
    problems.push(`「トピック」は小文字英数とハイフンだけで書いてください: ${request.topic}`)
  if (problems.length > 0) throw new Error(problems.join('\n'))
  return request
}

/** 作業ブランチ名（AGENTS.md の Conventional Branch 命名）。 */
export function branchName(issueNumber, { domain, topic }) {
  if (!Number.isInteger(issueNumber) || issueNumber <= 0)
    throw new Error(`invalid issue number: ${issueNumber}`)
  return `chore/issue-${issueNumber}-content-${domain}-${topic}`
}

/**
 * Issue がこのワークフローを起動してよい教材リクエストかを検査する。
 * オーナーが書いた open の Issue で、専用ラベルが付いていることを求める（ADR-0027 決定1）。
 */
export function assertRunnableIssue(issue, owner) {
  const problems = []
  if (!owner) problems.push('repository owner is unknown')
  if (issue?.pull_request) problems.push('pull requests cannot be content requests')
  if (issue?.state !== 'open') problems.push(`issue must be open: ${issue?.state}`)
  if (issue?.user?.login !== owner)
    problems.push(`issue author must be the repository owner: ${issue?.user?.login}`)
  const labels = (issue?.labels ?? []).map((label) =>
    typeof label === 'string' ? label : label?.name,
  )
  if (!labels.includes(CONTENT_REQUEST_LABEL))
    problems.push(`issue must have the ${CONTENT_REQUEST_LABEL} label`)
  if (problems.length > 0) throw new Error(problems.join('\n'))
}

/** Claude に渡す依頼文（Issue の番号・タイトルと解釈済みの項目）。 */
export function requestMarkdown(issue, request) {
  const lines = [`# 教材リクエスト #${issue.number}: ${issue.title}`, '']
  for (const { key, label } of FIELDS) {
    lines.push(`## ${label}`, '', request[key] === '' ? '（指定なし）' : request[key], '')
  }
  return lines.join('\n')
}

/**
 * `git diff --cached --name-status -z` の出力から、許可されない変更を返す（ADR-0027 決定2）。
 *
 * 許可するのは `content/` 配下の Markdown の追加と変更だけである。削除・改名・種別変更は、
 * 記録済みの lessonId / questionId との紐付けを壊し得るため（ADR-0006）、自動化では扱わない。
 */
export function disallowedChanges(nameStatusZ) {
  const tokens = String(nameStatusZ)
    .split('\0')
    .filter((token) => token !== '')
  const problems = []
  for (let index = 0; index < tokens.length; ) {
    const status = tokens[index++]
    const paths = /^[RC]/.test(status)
      ? tokens.slice(index, index + 2)
      : tokens.slice(index, index + 1)
    index += paths.length
    const path = paths.at(-1) ?? ''
    if (!['A', 'M'].includes(status)) {
      problems.push(`${status} ${paths.join(' -> ')}: only additions and modifications are allowed`)
      continue
    }
    if (!isAllowedContentPath(path))
      problems.push(`${status} ${path}: only content/**/*.md may change`)
  }
  return problems
}

/** 自動化が変更してよいパスか。`content/` 配下の `.md` で、`..` や隠しパスを含まない。 */
export function isAllowedContentPath(path) {
  if (!path.startsWith('content/') || !path.endsWith('.md')) return false
  return path
    .split('/')
    .every((segment) => segment !== '' && segment !== '..' && !segment.startsWith('.'))
}

function prepare(issueFile, owner, requestFile) {
  const issue = JSON.parse(readFileSync(issueFile, 'utf8'))
  assertRunnableIssue(issue, owner)
  const request = parseContentRequest(issue.body)
  writeFileSync(requestFile, requestMarkdown(issue, request))
  const outputs = {
    issue_number: String(issue.number),
    domain: request.domain,
    topic: request.topic,
    branch: branchName(issue.number, request),
  }
  for (const [key, value] of Object.entries(outputs)) process.stdout.write(`${key}=${value}\n`)
}

function checkChanges() {
  const input = readFileSync(0, 'utf8')
  if (input.replace(/\0/g, '').trim() === '') throw new Error('no content changes were produced')
  const problems = disallowedChanges(input)
  if (problems.length > 0) throw new Error(`disallowed changes:\n${problems.join('\n')}`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, ...args] = process.argv.slice(2)
  try {
    if (command === 'prepare' && args.length === 3) prepare(...args)
    else if (command === 'check-changes' && args.length === 0) checkChanges()
    else
      throw new Error(
        'usage: content-request.mjs prepare <issue.json> <owner> <request.md> | check-changes',
      )
  } catch (error) {
    process.stderr.write(`${error.message}\n`)
    process.exit(1)
  }
}
