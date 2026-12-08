import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  CONTENT_REQUEST_LABEL,
  DOMAINS,
  FIELDS,
  GENERATED_PATHS,
  acceptedVerdict,
  assertRunnableIssue,
  branchName,
  disallowedChanges,
  parseContentRequest,
} from './content-request.mjs'

const script = fileURLToPath(new URL('./content-request.mjs', import.meta.url))
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const workflow = read('.github/workflows/content-request.yml')
const template = read('.github/ISSUE_TEMPLATE/content-request.yml')

/** Issue フォームが保存する形式の本文を作る。 */
function formBody(values) {
  return FIELDS.map(({ key, label }) => `### ${label}\n\n${values[key] ?? '_No response_'}`).join(
    '\n\n',
  )
}

const validValues = {
  domain: 'security',
  topic: 'csrf',
  theme: 'SameSite 属性と CSRF トークン',
  goals: '- SameSite=Lax で防げる範囲を説明できる',
  points: '- トップレベル遷移の扱い',
}

const ownerIssue = {
  number: 42,
  title: '[Content] CSRF の続き',
  state: 'open',
  user: { login: 'owner' },
  labels: [{ name: CONTENT_REQUEST_LABEL }],
  body: formBody(validValues),
}

/** ジョブ名の行から次のジョブ名の行までを返す。 */
function jobBlock(name) {
  const start = workflow.indexOf(`\n  ${name}:\n`)
  assert.notEqual(start, -1, `job ${name} not found`)
  const rest = workflow.slice(start + 1)
  const next = rest.slice(1).search(/\n {2}[a-z][a-z0-9-]*:\n/)
  return next === -1 ? rest : rest.slice(0, next + 1)
}

describe('教材リクエストの解釈 [ADR-0027]', () => {
  it('Issue フォームの本文から項目を読み、任意項目の未回答を空にする [ADR-0027]', () => {
    assert.deepEqual(parseContentRequest(formBody(validValues)), {
      ...validValues,
      outOfScope: '',
      notes: '',
    })
  })

  it('必須項目の欠落・領域外の domain・形式違いの topic を拒否する [ADR-0027]', () => {
    assert.throws(
      () => parseContentRequest(formBody({ ...validValues, goals: undefined })),
      /学習目標/,
    )
    assert.throws(() => parseContentRequest(formBody({ ...validValues, domain: 'devops' })), /領域/)
    for (const topic of ['../xss', 'CSRF', 'csrf token', 'csrf-', '-csrf', 'a/b'])
      assert.throws(
        () => parseContentRequest(formBody({ ...validValues, topic })),
        /トピック/,
        topic,
      )
    assert.throws(() => parseContentRequest(''), /領域/)
  })

  it('項目見出し以外の ### 行は値の一部として読み、同じ見出しの重複は最初を使う [ADR-0027]', () => {
    const body = `${formBody({ ...validValues, points: '### 例\n- 本文' })}\n\n### 領域\n\nbackend`
    const request = parseContentRequest(body)
    assert.equal(request.points, '### 例\n- 本文')
    assert.equal(request.domain, 'security')
  })

  it('作業ブランチ名は Issue 番号と domain・topic から決まる [ADR-0027]', () => {
    assert.equal(
      branchName(42, { domain: 'security', topic: 'csrf' }),
      'chore/issue-42-content-security-csrf',
    )
    assert.throws(() => branchName(0, { domain: 'security', topic: 'csrf' }))
  })

  it('領域の値は content schema の domainKeySchema と一致する [ADR-0027]', () => {
    const schema = read('packages/shared/src/schema/content.ts')
    const values = schema.match(/domainKeySchema = z\.enum\(\[([^\]]+)\]\)/)?.[1]
    assert.ok(values, 'domainKeySchema not found')
    assert.deepEqual(
      [...values.matchAll(/'([^']+)'/g)].map((match) => match[1]),
      DOMAINS,
    )
  })

  it('Issue テンプレートの項目見出し・選択肢・ラベルがスクリプトと一致する [ADR-0027]', () => {
    const labels = [...template.matchAll(/^ {6}label: (.+)$/gm)].map((match) => match[1].trim())
    assert.deepEqual(
      labels,
      FIELDS.map((field) => field.label),
    )
    for (const domain of DOMAINS) assert.match(template, new RegExp(`^ {8}- ${domain}$`, 'm'))
    assert.match(template, new RegExp(`^labels:\\n {2}- ${CONTENT_REQUEST_LABEL}$`, 'm'))
  })
})

describe('起動条件 [ADR-0027]', () => {
  it('オーナーが書いた open の Issue で専用ラベルがあるときだけ起動を認める [ADR-0027]', () => {
    assert.doesNotThrow(() => assertRunnableIssue(ownerIssue, 'owner'))
    assert.doesNotThrow(() =>
      assertRunnableIssue({ ...ownerIssue, labels: [CONTENT_REQUEST_LABEL] }, 'owner'),
    )
    const rejected = [
      { ...ownerIssue, user: { login: 'someone-else' } },
      { ...ownerIssue, state: 'closed' },
      { ...ownerIssue, labels: [{ name: 'chore' }] },
      { ...ownerIssue, pull_request: { url: 'x' } },
    ]
    for (const issue of rejected) assert.throws(() => assertRunnableIssue(issue, 'owner'))
    assert.throws(() => assertRunnableIssue(ownerIssue, ''))
  })

  it('ワークフローは issues の labeled と手動実行だけで起動し、実行者と Issue 作成者をオーナーに限る [ADR-0027]', () => {
    const on = workflow.slice(workflow.indexOf('\non:\n'), workflow.indexOf('\npermissions:'))
    assert.match(on, /\n {2}issues:\n {4}types: \[labeled\]\n/)
    assert.match(on, /\n {2}workflow_dispatch:\n/)
    assert.doesNotMatch(on, /pull_request|issue_comment|schedule|push:/)
    const author = jobBlock('author')
    const condition = author
      .match(/\n {4}if: >-\n((?: {6}.*\n)+)/)?.[1]
      .replace(/\s+/g, ' ')
      .trim()
    assert.equal(
      condition,
      "github.actor == github.repository_owner && (github.event_name == 'workflow_dispatch' || (github.event.label.name == 'content-request' && github.event.issue.user.login == github.repository_owner))",
    )
    assert.match(author, /content-request\.mjs prepare/)
  })
})

describe('権限と変更範囲 [ADR-0027]', () => {
  const target = { domain: 'security', topic: 'csrf' }
  const z = (...entries) =>
    `${entries
      .map(([status, mode, ...paths]) =>
        [`:000000 ${mode} 0000000 1234567 ${status}`, ...paths].join('\0'),
      )
      .join('\0')}\0`

  it('依頼された topic 直下の Markdown の追加・変更と生成物の変更だけを認める [ADR-0027]', () => {
    assert.deepEqual(
      disallowedChanges(
        z(
          ['A', '100644', 'content/security/csrf/security-csrf-02.md'],
          ['M', '100644', 'content/security/csrf/index.md'],
          ...GENERATED_PATHS.map((path) => ['M', '100644', path]),
        ),
        target,
      ),
      [],
    )
    for (const entry of [
      ['D', '000000', 'content/security/csrf/security-csrf-01.md'],
      ['R100', '100644', 'content/security/csrf/a.md', 'content/security/csrf/b.md'],
      ['A', '120000', 'content/security/csrf/evil.md'],
      ['A', '160000', 'content/security/csrf/sub.md'],
      ['A', '100755', 'content/security/csrf/run.md'],
      ['A', '100644', GENERATED_PATHS[0]],
      ['M', '100644', 'packages/shared/src/schema/content.ts'],
      ['A', '100644', '.github/workflows/evil.yml'],
      ['A', '100644', 'content/security/csrf/image.png'],
      ['A', '100644', 'content/security/xss/security-xss-02.md'],
      ['M', '100644', 'content/security/csrf/nested/x.md'],
      ['A', '100644', 'content/security/csrf/.hidden.md'],
      ['A', '100644', 'content/security/csrf/../x.md'],
    ])
      assert.equal(disallowedChanges(z(entry), target).length, 1, JSON.stringify(entry))
    assert.equal(disallowedChanges('garbage\0', target).length, 1)
  })

  it('CLI は変更がないとき・範囲外の変更があるときに失敗する [ADR-0027]', () => {
    const run = (input) =>
      spawnSync('node', [script, 'check-changes', 'security', 'csrf'], { input })
    assert.equal(run(z(['A', '100644', 'content/security/csrf/security-csrf-02.md'])).status, 0)
    assert.equal(run('').status, 1)
    assert.equal(run(z(['M', '100644', 'AGENTS.md'])).status, 1)
    assert.equal(spawnSync('node', [script, 'check-changes']).status, 1)
  })

  it('内容レビューの判定が pass で指摘0件のときだけ受け入れる [ADR-0027]', () => {
    const verdict = (value) =>
      JSON.stringify({ verdict: 'pass', mustFix: 0, shouldFix: 0, summary: 'ok', ...value })
    assert.equal(acceptedVerdict(verdict({})), 'ok')
    for (const value of [
      { verdict: 'fail' },
      { verdict: 'incomplete' },
      { mustFix: 1 },
      { shouldFix: 2 },
    ])
      assert.throws(() => acceptedVerdict(verdict(value)), JSON.stringify(value))
    assert.throws(() => acceptedVerdict(''), /structured verdict/)
    const dir = mkdtempSync(join(tmpdir(), 'tsl-verdict-'))
    const run = (output) =>
      spawnSync('node', [script, 'check-verdict', join(dir, 'review.md')], {
        env: { ...process.env, CLAUDE_STRUCTURED_OUTPUT: output },
      })
    assert.equal(run(verdict({ summary: '## 判定\npass' })).status, 0)
    assert.equal(readFileSync(join(dir, 'review.md'), 'utf8'), '## 判定\npass')
    assert.equal(run(verdict({ verdict: 'fail' })).status, 1)
  })

  it('prepare は依頼ファイルと GITHUB_OUTPUT 形式の値を書き出す [ADR-0027]', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tsl-content-request-'))
    writeFileSync(join(dir, 'issue.json'), JSON.stringify(ownerIssue))
    const output = execFileSync(
      'node',
      [script, 'prepare', join(dir, 'issue.json'), 'owner', join(dir, 'request.md')],
      { encoding: 'utf8' },
    )
    assert.equal(
      output,
      'issue_number=42\ndomain=security\ntopic=csrf\nbranch=chore/issue-42-content-security-csrf\n',
    )
    assert.match(readFileSync(join(dir, 'request.md'), 'utf8'), /## 学習目標\n\n- SameSite=Lax/)
    const other = spawnSync('node', [
      script,
      'prepare',
      join(dir, 'issue.json'),
      'someone-else',
      join(dir, 'other.md'),
    ])
    assert.equal(other.status, 1)
  })

  it('Claude を動かすジョブは読み取り権限だけを持ち、書き込みは範囲を検査し直す別ジョブが行う [ADR-0027]', () => {
    assert.match(workflow, /\npermissions: \{\}\n/)
    const author = jobBlock('author')
    const publish = jobBlock('publish')
    assert.match(author, /\n {4}permissions:\n {6}contents: read\n {6}issues: read\n {4}outputs:/)
    assert.match(author, /anthropics\/claude-code-action@[0-9a-f]{40} /)
    assert.match(author, /--permission-mode dontAsk/)
    const allowed = author.match(/--allowedTools "([^"]+)"/)?.[1].split(',') ?? []
    for (const tool of allowed) {
      if (/^(Edit|Write)\b/.test(tool)) assert.match(tool, /^(Edit|Write)\(content\/\*\*\)$/)
      if (tool.startsWith('Bash'))
        assert.match(tool, /^Bash\((pnpm content:validate|ls:\*|git status:\*|git diff:\*)\)$/)
    }
    assert.ok(allowed.includes('Edit(content/**)'), 'edits must be limited to content/')
    assert.match(author, /--json-schema '/)
    assert.match(author, /persist-credentials: false/)
    assert.match(author, /concurrency:\n {6}group: content-request-/)
    const order = [
      'claude-code-action',
      'check-verdict',
      'content:generate',
      'check-changes',
      'content:check',
    ]
    const positions = order.map((needle) => author.indexOf(needle))
    assert.ok(
      positions.every((position) => position !== -1),
      JSON.stringify(positions),
    )
    assert.deepEqual(
      [...positions].sort((a, b) => a - b),
      positions,
    )
    assert.doesNotMatch(publish, /claude-code-action|pnpm install|setup-node/)
    assert.match(publish, /needs: author/)
    assert.match(publish, /ref: \$\{\{ needs\.author\.outputs\.base_sha \}\}/)
    // パッチが書き換えたスクリプトで検査しないよう、当てる前に作業ツリーの外へ写したものを使う。
    for (const [job, block] of [
      ['author', author],
      ['publish', publish],
    ]) {
      const copy = block.indexOf(
        'cp scripts/content-request.mjs "$RUNNER_TEMP/content-request.mjs"',
      )
      assert.notEqual(copy, -1, job)
      assert.doesNotMatch(
        block,
        /node scripts\/content-request\.mjs (check-changes|check-verdict)/,
        job,
      )
    }
    assert.ok(
      publish.indexOf('cp scripts/content-request.mjs') < publish.indexOf('git apply --index'),
    )
    assert.ok(
      author.indexOf('cp scripts/content-request.mjs') < author.indexOf('claude-code-action'),
    )
    assert.match(
      publish,
      /node "\$RUNNER_TEMP\/content-request\.mjs" check-changes "\$DOMAIN" "\$TOPIC"/,
    )
    assert.match(publish, /persist-credentials: false/)
  })

  it('PR は develop 向けに作り、マージ・force push・権限の迂回をしない [ADR-0027]', () => {
    assert.match(workflow, /gh pr create --base develop /)
    assert.match(workflow, /refs #\$ISSUE_NUMBER/)
    assert.doesNotMatch(workflow, /closes #|gh pr merge|--auto|--force|push -f|--dangerously-/)
    for (const [, ref] of workflow.matchAll(/uses: [^@\s]+@(\S+)/g))
      assert.match(ref, /^[0-9a-f]{40}$/, `action must be pinned to a commit: ${ref}`)
  })
})
