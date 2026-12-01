# 0026: Web Worker のプレビュー URL を config で無効にし、デプロイ前に検査する

- 状態: Accepted
- 日付: 2026-12-01
- 関連: Issue #331、ADR-0025

## 背景

[ADR-0025](./0025-api-preview-urls-disabled.md) で API Worker のプレビュー URL を config で無効にしたが、本番 Web Worker `tech-study-lab-web` は対象外として残した。`apps/web/wrangler.jsonc` のトップレベル（本番）は `workers_dev` も `preview_urls` も指定していなかった。Wrangler は `preview_urls` の指定がなければ既存の設定を変えないため、プレビュー URL の有効・無効はダッシュボードの設定か Cloudflare の既定値（有効）で決まっていた。`workers_dev` は指定がなく `route` / `routes` もなければ Wrangler が `true` を送るため、公開 URL は deploy のたびに有効になるが、その前提は config から読み取れなかった。検証用の `env.edge`（`tech-study-lab-web-test`）だけが `workers_dev: true`・`preview_urls: false` を明示し、デプロイ前の検査も検証環境に限っていた。

プレビュー URL（`<version>-tech-study-lab-web.<subdomain>.workers.dev`）は本番の公開 hostname と別のため、Access application の対象外になり得る。Web はユーザーデータを返さず、データは Access JWT を検証する API（ADR-0021）が守るためリスクは低い。それでも Access で守る画面（`/home`・`/learn` など）の境界を迂回する入口になり、古い version も公開されたままになる。デプロイ手順はプレビュー URL を使っていない。

選択肢は ADR-0025 と同じく3つあった。

- ダッシュボードで無効にするだけ: 無効であることがリポジトリに残らず、リリース前に検査できない。Worker を作り直すと既定値に戻る。
- `workers_dev` も無効にする: 本番 Web の公開 URL は workers.dev（`https://tech-study-lab-web.<subdomain>.workers.dev`）であり、画面を配信できなくなる。
- config で明示し、デプロイ前に検査する: API と同じ方式で設定をリポジトリに残し、指定漏れや誤った変更を変更処理の前に止められる。これを採る。

## 決定

1. Web Worker の config `apps/web/wrangler.jsonc` は、本番（トップレベル）と検証（`env.edge`）の両方で `preview_urls: false` を明示する。build が生成する `dist/server/wrangler.json` も同じ値を持つ。
2. 同じ config の両環境で `workers_dev: true` を明示し、Access で保護する workers.dev の公開 URL を維持する。
3. Web の deploy コマンド（`apps/web/scripts/deploy.mjs`）は、本番・検証のどちらでも、生成 config の `preview_urls` が `false`、`workers_dev` が `true` でなければ Wrangler を起動する前に停止する。
4. GitHub Actions のリリースは、prepare と apply の設定検査で Web config に同じ検査を行い、違えば D1・Worker の変更前に停止する。決定3・4とも未指定を拒否し、Cloudflare の既定値に委ねない。

## 境界

- ダッシュボードで有効になっている設定の無効化と、残っている旧 version の確認は運用者が手動で行う。リポジトリは、config に無効化を明示して deploy のたびに同じ値を送ることと、デプロイ前に検査することだけを保証する。
- API Worker の扱いは ADR-0025 が持ち、この ADR は変えない。
- ローカルの `wrangler dev`（`start`・`preview`）は workers.dev もプレビュー URL も使わないため、この決定の影響を受けない。
- Web を custom domain へ移行して workers.dev を使わなくなった場合は、決定2を見直してこの ADR を置き換える。

## 検証

- [cloudflare-config.test.ts](../../apps/web/scripts/cloudflare-config.test.ts): `apps/web/wrangler.jsonc` のトップレベルが決定1・2を満たすことを検証する。
- [deploy.test.ts](../../apps/web/scripts/deploy.test.ts): deploy コマンドが、本番の生成 config の `preview_urls` が `true` や未指定、`workers_dev` が `false` や未指定なら Wrangler を起動せずに拒否すること（検証環境の未指定も含む）を検証する。
- [deployment.test.mjs](../../scripts/deployment.test.mjs): 両環境の実際の Web config が決定1・2を満たして設定検査を通ること、`preview_urls` が `true` や未指定、`workers_dev` が `false` や未指定なら設定検査が拒否することを検証する。
- [deployment-cli.test.mjs](../../scripts/deployment-cli.test.mjs): apply CLI が `preview_urls: true` の Web config を、検証環境・本番環境とも D1・Worker の変更前に拒否することを検証する。
- テストで直接検証しない決定: 決定1のうち生成 config への反映は、Vinext の build を伴うため単体テストにしない。`pnpm --filter @tsl/web build` 後の `apps/web/dist/server/wrangler.json` で確認し、deploy 時は決定3の検査が反映漏れを止める。
