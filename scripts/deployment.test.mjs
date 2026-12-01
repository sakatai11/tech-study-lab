import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { parse as parseJsonc } from 'jsonc-parser'
import { parse as parseToml } from 'smol-toml'

import {
  assertDeploymentProtection,
  assertFreshSource,
  assertTargetConfig,
  assertWorkflowContext,
  createManifest,
  getTarget,
  lastRelease,
  releaseStages,
  runRelease,
  validateManifest,
} from './deployment-lib.mjs'
import { conditionsId } from './performance-lib.mjs'

const tree = 'b'.repeat(40)
const version = '11111111-1111-1111-1111-111111111111'
const verified = {
  tree,
  runId: '10',
  runAttempt: '1',
  apiVersion: version,
  webVersion: version,
  performance: {
    passed: true,
    conditionsId: conditionsId(),
    tree,
    runId: '10',
    runAttempt: '1',
    apiVersion: version,
    webVersion: version,
    cpu: { status: 'passed' },
  },
}

test('branch and environment cannot be selected independently', () => {
  assertWorkflowContext('verification', {
    GITHUB_REF: 'refs/heads/develop',
    GITHUB_EVENT_NAME: 'push',
  })
  assert.throws(() =>
    assertWorkflowContext('production', {
      GITHUB_REF: 'refs/heads/develop',
      GITHUB_EVENT_NAME: 'push',
    }),
  )
  assert.throws(() =>
    assertWorkflowContext('verification', {
      GITHUB_REF: 'refs/heads/develop',
      GITHUB_EVENT_NAME: 'pull_request',
    }),
  )
  assert.throws(() => getTarget('--config'))
})

test('release baseline survives failed runs and is invalidated by rollback', async () => {
  const failed = {
    id: 3,
    sha: 'c'.repeat(40),
    payload: { kind: 'tsl-release', contentTree: 'd'.repeat(40) },
  }
  const success = {
    id: 2,
    sha: 'a'.repeat(40),
    payload: { kind: 'tsl-release', contentTree: 'b'.repeat(40) },
  }
  const auto = { id: 4, sha: 'c'.repeat(40), payload: {} }
  let records = [auto, failed, success]
  const api = async (path) =>
    path.startsWith('deployments?')
      ? records
      : path.includes('/3/')
        ? [{ state: 'failure' }]
        : [{ state: 'success' }]
  assert.equal((await lastRelease('verification', api)).contentTree, 'b'.repeat(40))
  records = [{ id: 5, sha: 'c'.repeat(40), payload: { kind: 'tsl-rollback' } }, ...records]
  assert.equal(await lastRelease('verification', api), null)
})

test('an unfinished mutation invalidates the baseline until a newer success [ADR-0018]', async () => {
  const success = { id: 1, sha: 'a'.repeat(40), payload: { kind: 'tsl-release', tree } }
  const attempt = { id: 2, sha: 'b'.repeat(40), payload: { kind: 'tsl-attempt' } }
  let deployments = [attempt, success]
  const api = async (path) =>
    path.startsWith('deployments?') ? deployments : [{ state: 'success' }]
  assert.equal(await lastRelease('verification', api), null)
  // Missing/failure statuses must not make an interrupted mutation disappear.
  for (const statuses of [[], [{ state: 'in_progress' }], [{ state: 'failure' }]]) {
    assert.equal(
      await lastRelease('verification', async (path) =>
        path.startsWith('deployments?') ? deployments : statuses,
      ),
      null,
    )
  }
  deployments = [{ ...success, id: 3 }, attempt, success]
  assert.equal((await lastRelease('verification', api)).sha, success.sha)
})

test('planning and apply share a workflow lock with rollback and cannot self-deadlock [ADR-0018]', () => {
  const deploy = readFileSync(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8')
  const rollback = readFileSync(
    new URL('../.github/workflows/rollback.yml', import.meta.url),
    'utf8',
  )
  const root = deploy.slice(0, deploy.indexOf('\njobs:'))
  assert.match(
    root,
    /^concurrency:\n {2}group: deploy-\$\{\{[^\n]+\}\}\n {2}cancel-in-progress: false/m,
  )
  assert(!/^ {4}concurrency:/m.test(deploy), 'a job cannot reacquire its workflow lock')
  assert.match(rollback, /group: deploy-\$\{\{ inputs.environment \}\}/)
  assert.match(rollback, /cancel-in-progress: false/)
})

test('production proceeds without reviewer approval but requires an exact branch policy', () => {
  const protection = {
    protection_rules: [],
    deployment_branch_policy: { custom_branch_policies: true },
  }
  assertDeploymentProtection('production', protection, [{ name: 'main', type: 'branch' }])
  assert.throws(() =>
    assertDeploymentProtection('production', { ...protection, deployment_branch_policy: null }, [
      { name: 'main', type: 'branch' },
    ]),
  )
  assert.throws(() =>
    assertDeploymentProtection('production', protection, [{ name: '*', type: 'branch' }]),
  )
  assert.throws(() =>
    assertDeploymentProtection('production', protection, [{ name: 'main', type: 'tag' }]),
  )
  assert.throws(() =>
    assertDeploymentProtection('production', protection, [
      { name: 'main', type: 'branch' },
      { name: 'develop', type: 'branch' },
    ]),
  )
})

test('stale run and unverified production source fail before mutations', () => {
  assertFreshSource('verification', 'a'.repeat(40), 'a'.repeat(40), 'b'.repeat(40), null)
  assert.throws(() =>
    assertFreshSource('verification', 'a'.repeat(40), 'c'.repeat(40), 'b'.repeat(40), null),
  )
  assert.throws(() =>
    assertFreshSource('production', 'a'.repeat(40), 'a'.repeat(40), 'b'.repeat(40), null),
  )
  assertFreshSource('production', 'a'.repeat(40), 'a'.repeat(40), tree, verified)
})

test('production refuses verification records without a matching performance proof [ADR-0016] [ADR-0020]', () => {
  const production = (record) =>
    assertFreshSource('production', 'a'.repeat(40), 'a'.repeat(40), tree, record)
  const withProof = (change) => ({
    ...verified,
    performance: { ...verified.performance, ...change },
  })
  // 導入前の成功記録（smoke までの成功）は性能試験済みとみなさない。
  assert.throws(() => production({ ...verified, performance: undefined }), /no performance/)
  assert.throws(() => production(withProof({ passed: false })), /did not pass/)
  assert.throws(() => production(withProof({ cpu: { status: 'inconclusive' } })), /CPU log/)
  // ADR-0016 の SSR 計測で使っていた識別子（Deploy 42244795974）。
  assert.throws(() => production(withProof({ conditionsId: 'c274bff930912f96' })), /conditions/)
  assert.throws(() => production(withProof({ tree: 'c'.repeat(40) })), /source tree/)
  assert.throws(() => production(withProof({ webVersion: 'other' })), /Web version/)
  assert.throws(() => production(withProof({ runAttempt: '2' })), /attempt/)
  assert.throws(() => production({ ...verified, tree: 'c'.repeat(40) }), /latest successful/)
})

test('promotion compares deployable sources while keeping the proof bound to its original tree [ADR-0017]', () => {
  const candidate = { api: 'a'.repeat(64), web: 'b'.repeat(64) }
  const check = (record, sources) =>
    assertFreshSource('production', 'a'.repeat(40), 'a'.repeat(40), 'c'.repeat(40), record, sources)
  check(verified, { candidate, verified: candidate })
  assert.throws(
    () => check(verified, { candidate, verified: { ...candidate, api: 'c'.repeat(64) } }),
    /latest successful/,
  )
  assert.throws(
    () => check(verified, { candidate, verified: { ...candidate, web: 'c'.repeat(64) } }),
    /latest successful/,
  )
  assert.throws(
    () =>
      check(
        { ...verified, performance: { ...verified.performance, tree: 'c'.repeat(40) } },
        { candidate, verified: candidate },
      ),
    /source tree/,
  )
})

test('API targets its environment and Web rejects service bindings [ADR-0021]', () => {
  const target = getTarget('verification')
  const api = {
    name: target.api,
    account_id: target.account,
    workers_dev: true,
    preview_urls: false,
    d1_databases: [
      { binding: 'DB', database_name: target.database, database_id: target.databaseId },
    ],
  }
  const web = {
    name: target.web,
    migrations: [],
    workers_dev: true,
    preview_urls: false,
    observability: { enabled: true, head_sampling_rate: 1 },
  }
  api.observability = { enabled: true, head_sampling_rate: 1 }
  assertTargetConfig(target, api, web)
  assert.throws(
    () =>
      assertTargetConfig(target, api, {
        ...web,
        observability: { enabled: true, head_sampling_rate: 0.1 },
      }),
    /every invocation/,
  )
  assert.throws(
    () => assertTargetConfig(target, { ...api, observability: undefined }, web),
    /every invocation/,
  )
  assert.throws(() =>
    assertTargetConfig(target, { ...api, name: getTarget('production').api }, web),
  )
  assert.throws(() =>
    assertTargetConfig(
      target,
      {
        ...api,
        d1_databases: [{ ...api.d1_databases[0], database_id: getTarget('production').databaseId }],
      },
      web,
    ),
  )
  assert.throws(() =>
    assertTargetConfig(target, api, {
      ...web,
      services: [{ binding: 'API', service: getTarget('production').api }],
    }),
  )
  assert.throws(() => assertTargetConfig(target, api, { ...web, migrations: [{ tag: 'v1' }] }))
})

test('API keeps workers.dev and disables preview URLs in every environment [ADR-0025]', () => {
  const root = new URL('../', import.meta.url)
  const read = (path) => readFileSync(new URL(path, root), 'utf8')
  const web = {
    workers_dev: true,
    preview_urls: false,
    observability: { enabled: true, head_sampling_rate: 1 },
  }
  for (const environment of ['verification', 'production']) {
    const target = getTarget(environment)
    const source = read(target.apiConfig)
    const errors = []
    const api = target.apiConfig.endsWith('.toml') ? parseToml(source) : parseJsonc(source, errors)
    assert.deepEqual(errors, [])
    // リポジトリの実設定がデプロイ前検査を通ることを確かめる。
    assert.equal(api.workers_dev, true, environment)
    assert.equal(api.preview_urls, false, environment)
    const targetWeb = {
      ...web,
      name: target.web,
      migrations:
        environment === 'production'
          ? [
              { tag: 'v1', new_sqlite_classes: ['DOQueueHandler'] },
              { tag: 'v2', deleted_classes: ['DOQueueHandler'] },
            ]
          : [],
    }
    assertTargetConfig(target, api, targetWeb)
    for (const preview_urls of [true, undefined])
      assert.throws(
        () => assertTargetConfig(target, { ...api, preview_urls }, targetWeb),
        /API preview URLs must be disabled/,
      )
    for (const workers_dev of [false, undefined])
      assert.throws(
        () => assertTargetConfig(target, { ...api, workers_dev }, targetWeb),
        /API workers\.dev URL must stay enabled/,
      )
  }
})

test('Web keeps workers.dev and disables preview URLs in every environment [ADR-0026]', () => {
  const root = new URL('../', import.meta.url)
  const errors = []
  const source = parseJsonc(readFileSync(new URL('apps/web/wrangler.jsonc', root), 'utf8'), errors)
  assert.deepEqual(errors, [])
  const { env: environments, ...production } = source
  for (const environment of ['verification', 'production']) {
    const target = getTarget(environment)
    // Web を省略するリリースと同じく、トップレベルに対象環境の env を重ねた実設定で確かめる。
    const web = environment === 'production' ? production : { ...production, ...environments.edge }
    assert.equal(web.workers_dev, true, environment)
    assert.equal(web.preview_urls, false, environment)
    const api = {
      name: target.api,
      account_id: target.account,
      workers_dev: true,
      preview_urls: false,
      observability: { enabled: true, head_sampling_rate: 1 },
      d1_databases: [
        { binding: 'DB', database_name: target.database, database_id: target.databaseId },
      ],
    }
    assertTargetConfig(target, api, web)
    for (const preview_urls of [true, undefined])
      assert.throws(
        () => assertTargetConfig(target, api, { ...web, preview_urls }),
        /Web preview URLs must be disabled/,
      )
    for (const workers_dev of [false, undefined])
      assert.throws(
        () => assertTargetConfig(target, api, { ...web, workers_dev }),
        /Web workers\.dev URL must stay enabled/,
      )
  }
})

test('manifest detects tampered SQL, added files, and wrong environment', () => {
  const directory = mkdtempSync(join(tmpdir(), 'tsl-release-test-'))
  try {
    mkdirSync(join(directory, 'content'))
    writeFileSync(join(directory, 'content/sync.sql'), 'SELECT 1;')
    const manifest = createManifest(directory, {
      environment: 'verification',
      sha: 'a'.repeat(40),
      tree: 'b'.repeat(40),
      contentTree: 'c'.repeat(40),
      questionCount: 1,
    })
    validateManifest(directory, manifest, 'verification', 'a'.repeat(40))
    assert.throws(() => validateManifest(directory, manifest, 'production', 'a'.repeat(40)))
    writeFileSync(join(directory, 'content/sync.sql'), 'DELETE FROM users;')
    assert.throws(() => validateManifest(directory, manifest, 'verification', 'a'.repeat(40)))
    writeFileSync(join(directory, 'content/sync.sql'), 'SELECT 1;')
    writeFileSync(join(directory, 'extra.sql'), 'SELECT 2;')
    assert.throws(() => validateManifest(directory, manifest, 'verification', 'a'.repeat(40)))
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

test('release applies schema/data/API/Web in order and stops at every failed stage [ADR-0010] [ADR-0016] [ADR-0017]', async () => {
  const common = [
    'preflight',
    'migrations',
    'sync',
    'detachWebApi',
    'api',
    'apiHealth',
    'web',
    'smoke',
  ]
  assert.deepEqual(releaseStages('production'), [...common, 'record'])
  assert.deepEqual(releaseStages('verification'), [...common, 'performance', 'cpuLogs', 'record'])
  for (const environment of ['verification', 'production']) {
    const stages = releaseStages(environment)
    for (const failed of [undefined, ...stages]) {
      const calls = []
      const steps = Object.fromEntries(
        stages.map((stage) => [
          stage,
          async () => {
            calls.push(stage)
            if (stage === failed) throw new Error(`failed: ${stage}`)
          },
        ]),
      )
      if (failed) {
        await assert.rejects(runRelease(environment, steps), new RegExp(`failed: ${failed}`))
        assert.deepEqual(calls, stages.slice(0, stages.indexOf(failed) + 1))
      } else {
        await runRelease(environment, steps)
        assert.deepEqual(calls, stages)
      }
    }
  }
  // 検証環境で性能段階が欠けた実装は成功記録へ進まない。
  const missing = Object.fromEntries(
    releaseStages('production').map((stage) => [stage, async () => {}]),
  )
  await assert.rejects(runRelease('verification', missing), /performance is missing/)
})
