# AIコーディングエージェント連携仕様

## 1. 目的と適用範囲

この仕様書は、**tech-study-lab** で利用するAIコーディングエージェントの設定、共通資産、実行時の差分、検証方法を定義する。対象は Claude Code と Codex App / CLI である。

アプリケーションの設計契約の一次ソースは [ADR](./adr/README.md)、層と依存方向は [`design.md`](./design.md)。本書はAI開発ハーネスの仕様であり、アプリケーション要件を定義しない。

## 2. エージェント別の対応範囲

| エージェント | 主な役割 | 共通スキル | 共通サブエージェント | hooks | 固有設定 |
| --- | --- | --- | --- | --- | --- |
| Claude Code | 対話型の実装・調査・レビュー | 対応 | 対応 | 対応 | `.claude/settings.json` |
| Codex App / CLI | 対話型の実装・調査・レビュー | 対応 | 対応 | 対応 | `~/.codex/config.toml`、`.codex/agents/*.toml`、`.codex/hooks.json` |

## 3. 共通資産の配置

```text
.ai/                               # ランタイム非依存の一次ソース
├── skills/<name>/SKILL.md          # 再利用可能な開発ワークフロー
├── agents/<name>.md                # サブエージェントの役割・制約
├── hooks/                          # 共通hook処理、fixture、中立定義
└── runtime-compatibility.md        # Claude/Codexの実行差分（GitHub認証、サブエージェント、別モデルCLI）

.claude/                            # Claude Code固有の発見・配線
├── skills -> ../.ai/skills
├── agents -> ../.ai/agents
├── hooks/                          # Claudeペイロードのアダプター
└── settings.json                   # 権限と生成済みhook配線

.agents/                            # Codexのスキル発見入口
└── skills -> ../.ai/skills

.codex/                             # Codex固有の発見・配線
├── agents/<name>.toml              # カスタムエージェント登録
├── hooks/                          # Codexペイロードのアダプター
└── hooks.json                      # 生成済みhook配線
```

### 3.1 編集責務

| 変更対象 | 編集する場所 | 編集してはいけない場所 |
| --- | --- | --- |
| 共通スキル本文 | `.ai/skills/` | `.claude/skills/`、`.agents/skills/` のリンク先以外 |
| 共通エージェント指示 | `.ai/agents/` | `.claude/agents/` |
| Claude/Codex共通hook処理 | `.ai/hooks/` | 設定JSONへ処理をインライン記述すること |
| Claude/Codex入力の正規化 | `.claude/hooks/`、`.codex/hooks/` | 共通処理へ製品固有ペイロードを持ち込むこと |

`.claude/skills/`、`.agents/skills/`、`.claude/agents/` は発見用のシンボリックリンクである。リンクを通常ファイルに置換したり、リンク経由で本文を複製・直接編集したりしない。

## 4. Skills

共通スキルは `.ai/skills/<name>/SKILL.md` を一次ソースとする。Claude Codeは `.claude/skills/` のリンクから、Codexは実行環境で提供されたスキル発見機構を通じて同じ本文を利用する。CLIの発見入口は `.agents/skills/` である。

スキル本文は特定製品のツール名に依存しない。進捗管理、ユーザー確認、バックグラウンド実行、ブラウザ確認は、各ランタイムに備わる同等機能で実施する（`.ai/runtime-compatibility.md` の「ランタイム差分の原則」）。スキルは同ファイルを全文読まず、必要な節だけを参照する。

### 4.1 スキル利用ログ

ログはローカル専用の `.ai/logs/skill-usage.jsonl` にJSON Lines形式で記録する。このディレクトリはGit管理しない。

| status | 意味 | Claude Code | Codex App / CLI |
| --- | --- | --- | --- |
| `requested` | ユーザーが明示指定した | 記録対象外 | `UserPromptSubmit` hookで検出可能な場合に記録 |
| `started` | スキル実行を開始した | `Skill`事前hookが自動記録 | 各`SKILL.md`の開始時手順が記録 |
| `completed` | スキル実行を完了した | `Skill`事後hookが自動記録 | 各`SKILL.md`の完了時手順が記録 |

Codexにはスキル起動そのものを通知するhookイベントがない。そのため、Codexの `requested` は明示指定を検出できた場合だけ、`started` / `completed` はスキル本文が実行する共通ログコマンドで記録する。監査時は `completed` があるものを実行確認済み、`requested` のみを未確認として扱う。

## 5. サブエージェント

サブエージェントの責務・制約の一次ソースは `.ai/agents/<name>.md` である。

### 5.1 Claude Code

Claude Codeは `.claude/agents/<name>.md` のシンボリックリンクを介して、共通Markdown定義をサブエージェントとして利用する。Claude固有のモデルやツール指定をCodexに転記しない。

### 5.2 Codex App / CLI

Codexは `.codex/agents/<name>.toml` でカスタムエージェントを登録する。TOMLには少なくとも `name`、`description`、`developer_instructions` を定義し、`developer_instructions` から対応する `.ai/agents/<name>.md` を読む。

役割ごとのモデルは各TOMLを一次ソースとし、昇格の条件は `.ai/runtime-compatibility.md` に従う。

サブエージェントは、実装したコンテキストから独立させる価値がある役割だけに絞る。現在は `reviewer`（独立レビュー）と `content-author`（教材執筆）の2つである。調査・実装・品質修正は、オーケストレーターが1つのコンテキストで行う。

Codex環境でカスタム種別を指定できない場合は、通常のサブエージェントに `.ai/agents/<name>.md` を全文読むよう指示して代替する。

## 6. Hooks

hookは「共通の処理本体」と「製品固有の入力アダプター」に分ける。Claude/Codex間でイベント名、matcher、入力JSONを直接共有しない。

| 意図 | 共通処理 | Claude Code | Codex App / CLI |
| --- | --- | --- | --- |
| 先送りコメントの阻止 | `.ai/hooks/block-deferred-markers.sh` | `Edit` / `Write` の事前hook | `apply_patch` の事前hook |
| 編集後の整形 | `.ai/hooks/format-changed-file.sh` | `Edit` / `Write` の事後hook | `apply_patch` の事後hook |
| スキルログ | `.ai/hooks/log-skill-usage.sh` | `Skill` の開始・完了hook | 明示指定検出 + スキル本文の開始・完了記録 |

`block-deferred-markers.sh` はコメント中の TODO / FIXME / HACK / XXX を検出して編集を失敗させる。パッチの追加行を示す `+` も検出対象に含む。

hookの生成物（`.claude/settings.json` の `hooks`、`.codex/hooks.json`）は相互にsymlinkせず、`pnpm sync:agents` で生成する。

Codexのプロジェクトローカルhooksは、プロジェクトが信頼済みの場合にだけ有効となる。信頼確認を迂回する実行オプションは通常使用しない。

## 7. 生成・検証仕様

`.ai/hooks/hooks-source.json` はhookの意図と必須処理を定義する中立ファイルである。`scripts/sync-agent-config.mjs` はこれを検証し、次の生成物を同期する。

| 生成物 | 生成内容 | 温存する内容 |
| --- | --- | --- |
| `.claude/settings.json` | `hooks` キー | Claudeの `permissions` などhooks以外のキー |
| `.codex/hooks.json` | hook設定全体 | なし |

同期スクリプトは一時ファイルへ生成してから置換する。`--check` はファイルを書き換えず、生成物が古い場合に失敗する。

```bash
pnpm sync:agents          # 生成物を更新
pnpm sync:agents --check  # 生成物の同期漏れを検出
pnpm test:hooks           # hook fixture、共通ログ、同期、両ランタイムの構成整合を検証
```

`pnpm test:hooks`（`scripts/test-hooks.sh`）は次を検査する。

1. **hookの動作検証**: Claude/Codexの代表入力fixtureを使い、TODO検出、Codexの明示スキル指定、Claude/Codexのライフサイクルログ、Codexの編集後整形アダプター、`pnpm sync:agents --check` による生成物の同期を確認する。別モデル CLI レビューで最新の Sol を選ぶスクリプト（`.ai/scripts/latest-codex-model.mjs`）の選択ロジックも検証する。
2. **両ランタイムの構成整合**: `.ai/skills/*`・`.ai/agents/*.md` ごとに `.claude/` と `.agents/` の発見用リンクがあり `.ai/` を指すこと、取り残しのリンクがないこと、`.ai/agents/<name>.md` と `.codex/agents/<name>.toml` が1対1で `name` が一致すること、廃止したパス別ルール（`.ai/rules/`・`.claude/rules/`）が再作成されていないこと、`AGENTS.md` からテスト方針（`docs/testing.md`）へ辿れること、権限・Sandboxの迂回フラグがハーネスに含まれないことを確認する。
3. **weekly-retro レンダラーの出力検証**と、**`docs/design.md` の章参照の解決検査**（`scripts/test-design-chapter-refs.mjs`）、**ADR の書式・検証テストとの対応・`ADR-NNNN` 参照の解決検査**（`scripts/test-adr-refs.mjs`）。

契約文書の**文言**は検査しない。文言が存在してもモデルがそれに従う保証にはならず、改善のたびに期待値の更新を強いるためである。文書の内容はレビューで確認する。

このゲートは `.github/workflows/ci.yml` のPR CI（`jq` を含む依存の存在確認つき）で実行され、失敗するとジョブが落ちる。実行時間は約1秒である。実際のCodex App / CLIが外部サービスへ接続してhookを発火する統合テストは、信頼済み環境で別途実施する。

### 7.1 外部レビュー用Claude CLIの認証設定

外部レビュー用の Claude CLI は、1Password の専用保管庫に保存した Claude サブスクリプションの OAuth トークンを使う。実行時の Touch ID 承認を不要にするため、1Password のサービスアカウントで取得する。以下は初回設定と保守の手順であり、AI が実行時に従う規則は [実行互換ルール](../.ai/runtime-compatibility.md#claude-cli-の認証情報) にある。

1. 1Password CLI（`op`）をインストールする。保管庫やサービスアカウントの初回作成にアプリ連携を使う場合は、1Password アプリの「設定 → 開発者」で CLI 連携を有効にする。
2. 外部レビュー専用の保管庫を作り、Claude の OAuth トークンだけを保存する。組み込みの Personal / Private 保管庫はサービスアカウントに許可できない。新規発行が必要なら、自身のターミナルで `claude setup-token` を実行する。API キーに置き換えず、トークンをチャットや共有ファイルへ貼らない。
3. 専用保管庫に対する `read_items` 権限だけを持つサービスアカウントを作る。書き込み・共有・保管庫作成の権限は付けない。有効期間は `--expires-in 89d` とし、期限前に新しいサービスアカウントへ更新する。CLI で期限を指定する場合は90日未満にする必要がある。
4. サービスアカウント用トークンを macOS Keychain に、サービス名 `AI_CLAUDE_REVIEW_1PASSWORD_SERVICE_ACCOUNT_TOKEN`、アカウント名 `tech-study-lab` で保存する。`/usr/bin/security` の読み取りを許可し、すべてのアプリを許可する設定は使わない。トークンをコマンド引数・ログ・平文ファイルへ出さずに登録する。
5. Claude のトークンを保存したフィールドのシークレット参照（`op://保管庫/項目/フィールド`）をコピーし、リポジトリのルートで次の設定を行う。

```sh
git config --local ai.claudeOAuthTokenRef 'op://保管庫/項目/フィールド'
.ai/scripts/run-claude-review.sh auth status
```

Git 設定に保存するのは参照先だけで、トークン本体は保存しない。環境変数 `AI_CLAUDE_CODE_OAUTH_TOKEN_REF` を指定した場合は、Git 設定より優先される。個人の参照先は共有コードに埋め込まない。

wrapper は `.ai/scripts/load-secrets.sh` を読み込み、Keychain から取得したサービスアカウント用トークンを `op read` のプロセスにだけ渡す。Claude CLI へ渡すのは取得した `CLAUDE_CODE_OAUTH_TOKEN` であり、サービスアカウント用トークンは引き継がない。アプリ連携や継承した別のサービスアカウント・Connect の資格情報には切り替えない。

Claude 用 wrapper は、継承した API キー・認証用 Bearer トークン・別プロバイダー指定を除き、Node.js を使って CLI の認証方式を起動前に確認する。呼び出し時の `--settings`・`--setting-sources` と実行モードも確認に反映する。設定ファイルなどから別の認証が選ばれる場合や、認証方式を確認できない場合はレビューを開始しない。CLI の権限・hook 設定は保持する。この確認は認証方式の選択を検証するもので、トークンの有効性や通信成功の検証ではない。

実行にはログイン用 Keychain がロック解除されている必要がある。Keychain へのアクセスやサービスアカウント認証が失敗した場合は停止し、Touch ID の対話認証へ戻らない。トークンの失効時は更新が必要になる。設定後に `pnpm test:secrets` でローダーのテストを実行できる。

## 8. 恒久ルールと権限

- 共通の開発規約、コマンド、検証手順は `AGENTS.md` に置く。
- 領域ごとの規約は、ADR・`docs/design.md`・`docs/testing.md`・各規約文書を一次ソースとし、`AGENTS.md` の「作業前に読む文書」から辿る。パス別ルール（`.ai/rules/`・`.claude/rules/`）は Issue #283 で廃止した。ランタイムが自動で読み込む規約の複製を作らない。
- Claudeの `settings.json` にあるallow / denyはCodexの権限を変更しない。
- Codex App / CLIはセッションのsandbox・approval設定と `AGENTS.md` に従う。`gh auth status` が成功した場合は認証済みの `gh` CLI を使える。失敗時はCodex Appの接続済みGitHubコネクタを使い、利用できなければ `auth-required` または `error` として明示的に扱う。

## 9. 変更時の完了条件

| 変更内容 | 必須確認 |
| --- | --- |
| `.ai/skills/` または `.ai/agents/` | Claude/Codexのリンク切れ、対応するCodex agent TOML、`pnpm test:hooks` |
| `.ai/hooks/`、`.claude/hooks/`、`.codex/hooks/` | `pnpm sync:agents --check` と `pnpm test:hooks` |
| エージェント契約文書（`.ai/skills/`、`.ai/agents/`、`.ai/*.md`、`.ai/automations/`、`.ai/scripts/`、`.codex/agents/`、`.github/ISSUE_TEMPLATE/`、本書 `docs/ai-coding-agents.md`） | `pnpm test:hooks` |
| `.claude/settings.json` のhook配線 | 手編集ではなく `pnpm sync:agents` 後の差分 |
| `.codex/hooks.json` | 手編集ではなく `pnpm sync:agents` 後の差分、信頼済みCodex環境での必要時スモークテスト |

リンク・TOML・廃止したパス別ルールの不在・迂回フラグなど、機械的に判定できる構成は `pnpm test:hooks` が CI で検査する。`skill-audit` は、その結果に加えて、参照の実在・絶対パス・権限の衝突・記述と実態の乖離など判断が必要な監査と、ローカルスキルログによる棚卸しを行う。AIハーネスを大きく変更した後や、定期的な棚卸しのときに実行する。
