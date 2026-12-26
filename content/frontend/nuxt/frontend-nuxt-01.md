---
domain: frontend
topic: nuxt
lessonId: frontend-nuxt-01
title: Nuxt 4 の基本機能とデータ取得
estimatedMinutes: 35
publishedAt: "2026-12-26"
questions:
  - id: frontend-nuxt-01-q1
    type: mcq
    prompt: Nuxt 4 の既定のディレクトリ構成で、契約の一覧ページ、契約の検索条件をまとめた composable、契約の一覧を返すモック API の3つのファイルを置く場所の組み合わせとして正しいものはどれですか？
    choices:
      - ページは pages/contracts/index.vue、composable は composables/useContractFilter.ts、API は server/api/contracts.get.ts。Nuxt 4 でもプロジェクトのルート直下に並べるのが既定
      - ページは app/pages/contracts/index.vue、composable は app/composables/useContractFilter.ts、API は server/api/contracts.get.ts（server はプロジェクトのルート直下）
      - ページは app/pages/contracts/index.vue、composable は app/composables/useContractFilter.ts、API は app/server/api/contracts.get.ts。Nuxt 4 ではすべてを app の中に入れる
      - ページは app/pages/contracts/index.vue、API は server/api/contracts.get.ts。composable はどこに置いても自動インポートされないので、置き場所を決めずに各ページで import 文を書く
    answerIndex: 1
    explanation: Nuxt 4 では既定のソースディレクトリ（srcDir）が app になり、pages・components・composables・utils・layouts・middleware・plugins は app の下に置きます。一方で server・public・layers・modules はプロジェクトのルート直下から解決されるので、モック API は server/api/contracts.get.ts に置きます。ルート直下に pages や composables を並べるのは Nuxt 3 の既定の構成です。server を app の中に入れるのは誤りで、app はブラウザでも動くアプリ側のコード、server はサーバーだけで動くコードと分かれています。app/composables のファイルは自動インポートされるので、各ページで import 文を書く必要はありません。
  - id: frontend-nuxt-01-q2
    type: mcq
    prompt: 契約の詳細ページを /contracts/123 のような URL で表示し、一覧の各行から詳細へ移動させたいと考えています。Nuxt のファイルベースルーティングに沿った作り方として正しいものはどれですか？
    choices:
      - app/pages/contracts/id.vue を作り、nuxt.config の routes に /contracts/:id を登録する。一覧からは `<a href>` で移動する
      - app/router.ts に vue-router のルート定義を書き、`router.push` だけで画面を移動する。Nuxt ではページのファイルからルートは作られない
      - app/pages/contracts/[id].vue を作り、ページの中で useRoute() の params.id から契約 ID を読む。一覧からは NuxtLink で移動する
      - app/pages/contracts/[id].vue を作り、契約 ID はページの props として受け取る。NuxtLink はプリフェッチ専用で画面は移動しないので、移動には `<a href>` を使う
    answerIndex: 2
    explanation: Nuxt では app/pages の Vue ファイルがそのままルートになり、角括弧で囲んだファイル名 [id].vue が動的なパラメータ :id になります。パラメータは useRoute() の params.id で読みます。画面の移動には NuxtLink を使います。NuxtLink は a 要素として描画され、ハイドレーション後は JavaScript で画面を切り替え、表示範囲に入ったリンク先を先読みします。ファイル名を id.vue にすると /contracts/id という固定の URL になり、ルートを手で登録する仕組みも不要です。Nuxt のルーティングは vue-router を土台にしていますが、ルート定義はページのファイルから自動で作られます。パラメータが props で自動的に渡されることはなく、`<a href>` で移動するとページ全体が読み込み直されます。
  - id: frontend-nuxt-01-q3
    type: mcq
    prompt: ログイン中のユーザー名を、ヘッダーとマイページの両方で同じ値として使いたいと考えています。SSR で動く Nuxt アプリの状態の持ち方として適切なものはどれですか？
    choices:
      - composables/useCurrentUser.ts の関数の外（モジュールのトップレベル）に `const name = ref('')` を置き、関数はその ref を返す。どのコンポーネントからも同じ ref が返るので最も簡単
      - ヘッダーとマイページのそれぞれで `const name = ref('')` を作る。Nuxt の自動インポートで同じ名前の ref は1つにまとめられる
      - 'composable の中で `useState(''current-user-name'', () => '''')` を返す。同じキーの状態はアプリの中で共有され、サーバーで設定した値はクライアントへ引き継がれる'
      - useState にユーザーを表すクラスのインスタンス（メソッドを持つオブジェクト）をそのまま入れる。useState は ref の代わりなので、どんな値でも入れられる
    answerIndex: 2
    explanation: useState は SSR に対応した ref の代わりで、同じキーで呼んだ箇所が同じ状態を共有します。サーバーで設定した値は HTML と一緒に送られ、クライアントのハイドレーションで引き継がれます。モジュールのトップレベルに ref を置くと、サーバーではその状態がすべてのリクエストで共有され、別のユーザーのデータが混ざったりメモリリークの原因になったりします。公式ドキュメントも、script setup や setup の外で ref を定義しないよう注意しています。コンポーネントごとに ref を作ると別々の状態になり、自動インポートが同じ名前の ref をまとめることもありません。useState の値はクライアントへ送るためにシリアライズされるので、クラスや関数、シンボルのようにシリアライズできない値は入れません。
  - id: frontend-nuxt-01-q4
    type: mcq
    prompt: 'SSR で動く Nuxt 4 のページの script setup に `const contracts = await $fetch(''/api/contracts'')` と書き、取得した契約をテンプレートで表示しています。このページを URL を直接開いて表示したとき、何が起きますか？'
    choices:
      - サーバーで HTML を作るときに一度取得し、クライアントのハイドレーションでもう一度同じリクエストを送る
      - $fetch はブラウザでしか動かないので、サーバーでの描画ではエラーになる
      - $fetch の結果は Nuxt が自動でペイロードに入れるので、サーバーで一度取得するだけで済む。useFetch との違いは書き方だけ
      - script setup の await はサーバーでだけ実行されるので、クライアントでは contracts が空になり、画面から一覧が消える
    answerIndex: 0
    explanation: script setup のコードはサーバーでの描画とクライアントのハイドレーションの両方で実行されます。$fetch はただのリクエストで、結果をペイロードに入れる仕組みを持たないため、サーバーで取得したあとクライアントでも同じリクエストが送られます。二重の取得は無駄なだけでなく、ハイドレーションの不一致や操作できるまでの遅れの原因にもなります。useFetch（や useAsyncData）はサーバーで取得した結果を useNuxtApp().payload に入れてクライアントへ送るので、ハイドレーションで取得し直しません。$fetch はサーバーでもクライアントでも動きます。script setup の await はクライアントでも実行され、一覧が消えるわけではありません。$fetch は、ボタンを押したときの保存のように、ユーザーの操作をきっかけにクライアントで送るリクエストに使います。
  - id: frontend-nuxt-01-q5
    type: mcq
    prompt: ページのテンプレートで、ブラウザの localStorage に保存した「最後に開いた契約」の名前を表示しようとしたところ、SSR で開いたときに警告やエラーが出ました。原因と対処として最も適切なものはどれですか？
    choices:
      - localStorage は useState に入れれば SSR でも読めるので、`useState('last', () => localStorage.getItem('last'))` と書き換える
      - サーバーには localStorage がなく、HTML とクライアントの描画も食い違う。onMounted の中で読むか、ClientOnly で囲む
      - ハイドレーションの不一致は開発時だけの警告で本番では起きないので、気にせずそのままにしておく
      - nuxt.config で ssr を true にすると、サーバーでもブラウザの API が使えるようになる
    answerIndex: 1
    explanation: サーバーにはブラウザの API（window や localStorage）がないので、サーバーでの描画中に読むとエラーになります。仮にクライアントだけで値を読めても、サーバーが作った HTML とクライアントの最初の描画結果が食い違い、ハイドレーションの不一致になります。ブラウザでしか分からない値は、ハイドレーションのあとに動く onMounted の中で読んで ref に入れるか、ClientOnly コンポーネントで囲んでクライアントだけで描画します。useState の初期化関数もサーバーで実行されるので、localStorage を読むとサーバーでエラーになります。不一致は本番でも起き、画面のちらつきや表示のずれにつながります。ssr を true にするのは SSR の既定の設定で、サーバーにブラウザの API を用意するものではありません。
  - id: frontend-nuxt-01-q6
    type: mcq
    prompt: '外部の契約 API を呼ぶための秘密のトークンと、画面に表示しても問題ない API のベース URL を、nuxt.config で `runtimeConfig: { apiToken: '''', public: { apiBase: '''' } }` と定義しました。トークンを使って外部 API を呼ぶコードの置き場所と読み方として適切なものはどれですか？'
    choices:
      - ページの script setup で useRuntimeConfig().apiToken を読み、$fetch のヘッダーに付けて外部 API を直接呼ぶ。runtimeConfig の値はサーバーでしか読めないので安全
      - トークンも public に移し、どのページからでも useRuntimeConfig().public.apiToken で読めるようにする。public の値は暗号化されてクライアントに送られる
      - トークンを useState に入れてクライアントへ渡し、ページから外部 API を呼ぶ。useState の値は HTML に含まれない
      - server route で useRuntimeConfig(event).apiToken を読んで外部 API を呼び、ページは useFetch でその server route を呼ぶ
    answerIndex: 3
    explanation: runtimeConfig のトップレベルのキーはサーバーだけで読める秘密の値、public の中のキーはクライアントにも送られる公開の値です。秘密のトークンは server route のようにサーバーだけで動くコードで読み、ページはその server route を呼ぶようにすれば、トークンがブラウザに渡りません。server route では useRuntimeConfig(event) と event を渡すと、実行時の環境変数の値が反映されます。値は nuxt.config に書かず、NUXT_ で始まる環境変数（apiToken なら NUXT_API_TOKEN）で渡します。ページの script setup はクライアントでも動き、クライアントの useRuntimeConfig() からは public（と app）のキーしか読めないので、トークンは undefined になります。public の値はページのペイロードに平文で入り、誰でも読めます。useState の値もクライアントへ送られるため、公式ドキュメントは秘密の値を useState に渡さないよう注意しています。
  - id: frontend-nuxt-01-q7
    type: mcq
    prompt: ログインしていないユーザーが契約の管理画面を開いたら、ログインページへ移動させたいと考えています。route middleware を使う実装として正しいものはどれですか？
    choices:
      - 'app/middleware/auth.ts で未ログインなら `navigateTo(''/login'')` を返し、管理画面のページで `definePageMeta({ middleware: ''auth'' })` と指定する'
      - app/plugins/auth.ts に defineNuxtPlugin を書き、その中で未ログインかどうかを確かめて location.href でログインページへ移動させる。plugin はページを移動するたびに実行される
      - app/middleware/auth.ts の中で useRoute() を呼んで移動先を調べ、未ログインなら false を返す。false を返すと、Nuxt がログインページへ自動でリダイレクトする
      - route middleware はクライアントでの画面の移動でだけ実行されるので、URL を直接開いたときのために、同じ判定を各ページの onMounted にも書いておく
    answerIndex: 0
    explanation: 名前付きの route middleware は app/middleware に置き、defineNuxtRouteMiddleware で定義します。何も返さなければ移動はそのまま続き、navigateTo を返すとそのパスへリダイレクトし、abortNavigation を返すと移動を止めます。ページ側では definePageMeta の middleware に名前を指定します。移動先や移動元は useRoute() ではなく、引数の to と from で読みます。false は Nuxt が案内している戻り値ではなく、返してもログインページへは移動しません。移動を止めるなら abortNavigation、リダイレクトするなら navigateTo を返します。SSR では、最初に開いたページの middleware がサーバーでの描画時とクライアントの両方で実行されるので、onMounted に同じ判定を重ねて書く必要はありません。plugin は Vue アプリを作るときに実行され（SSR ではリクエストごとにサーバーで1回、ブラウザで1回）、ページの移動ごとには実行されないので、移動を見張る用途には向きません。
  - id: frontend-nuxt-01-q8
    type: mcq
    prompt: 'Nuxt 4 のページで `const { data } = await useFetch(''/api/contracts/1'')` と書き、ボタンを押したら `data.value.status = ''審査中''` と書き換えるようにしました。画面のステータス表示はどうなりますか？（useFetch のオプションは既定のままとします）'
    choices:
      - すぐに「審査中」に変わる。data は ref なので、ネストしたプロパティを書き換えても Vue が変化を検知して画面を更新する
      - 書き換えた瞬間に useFetch が値の変化を検知して API を呼び直し、サーバーの値で上書きされる
      - data は読み取り専用の ref として返されるので、代入した時点でエラーになる
      - 表示は変わらない。Nuxt 4 の data は既定で shallowRef なので、ネストしたプロパティをその場で書き換えても検知されない
    answerIndex: 3
    explanation: Nuxt 4 では、useFetch と useAsyncData の data が既定で shallowRef になりました（deep オプションの既定値が false）。shallowRef は .value の置き換えだけを検知するので、data.value.status のようにネストしたプロパティをその場で書き換えても画面は更新されません。スプレッド構文で作った新しいオブジェクトを data.value に代入して値ごと置き換えるか、深く追跡する必要があるときだけ deep オプションに true を指定します。Nuxt 3 では data が深いリアクティブだったため、同じコードで表示が変わっていました。プロパティの書き換えで API が呼び直されることはなく、呼び直すには refresh を使います。data は読み取り専用ではないので、代入でエラーにはなりません。
  - id: frontend-nuxt-01-q9
    type: mcq
    prompt: Nuxt 3 で書かれたプロジェクトを Nuxt 4 に上げます。次のうち、書き換えないと意図と違う動きになるおそれがあるコードはどれですか？
    choices:
      - 契約の詳細ページ [id].vue で、useRoute().params.id から契約 ID を読んでいるコード
      - 'useFetch の結果に対して `v-if="data !== null"` で「読み込み済み」を判定し、契約の詳細を表示しているコード'
      - 'composable の中で `useState(''current-user-name'', () => '''')` を返しているコード'
      - 一覧の各行から NuxtLink で詳細ページへ移動しているコード
    answerIndex: 1
    explanation: Nuxt 4 では、useFetch と useAsyncData の data と error の既定値が null から undefined に変わりました。そのため、取得が終わっていないとき（lazy を true にした場合や、server を false にした場合）や取得に失敗したとき、data は undefined のままで、`data !== null` は true になり、値のない詳細を表示しようとしてしまいます。`data.value === null` のように null と比べている箇所は見直し、status を見て判定するのが確実です。ファイル名の動的ルートと useRoute().params、useState、NuxtLink の基本的な使い方は Nuxt 4 でも変わりません。ほかにも、同じキーのデータ取得が状態を共有するようになったこと、data が shallowRef になったこと、pending が status と揃ったことなど、データ取得まわりに変更が集まっています。
---

# Nuxt 4 の基本機能とデータ取得

Nuxt は、Vue 3 の上にルーティング、サーバーサイドレンダリング（SSR）、データ取得、サーバー側の API などをまとめて載せたフレームワークです。React に対する Next.js に近い立場にあります。このレッスンでは、Vue 3 のリアクティビティとコンポーネント設計（フロントエンド領域の Vue 3 のレッスン）を前提に、Nuxt に固有の機能を一通り整理します。

扱うのは現在の安定版の Nuxt 4 です。Nuxt 3 は 2026年7月31日にサポートが終了しましたが、Nuxt 3 で書かれたプロジェクトを読む場面はまだ多くあります。そのため、各章で Nuxt 3 と違う箇所には注記を入れ、最後の章で変更点をまとめます。

> [!NOTE]
> Vue 3 の最初のレッスンの課題では、既存のプロジェクトを読み書きする練習として、あえて Nuxt 3 でプロジェクトを作りました。このレッスンの内容は Nuxt 4 を前提にしているので、手元のプロジェクトと違う箇所は「Nuxt 3 から 4 への変更点」の章で確かめてください。

## Nuxt が用意するもの: 自動インポートとディレクトリ規約

Nuxt は、決まったディレクトリにファイルを置くだけで機能が有効になる「規約」で動きます。Nuxt 4 の既定の構成は次のとおりです。

```text
my-app/
├── app/                 # アプリ側（ブラウザでも動く）のコード
│   ├── app.vue
│   ├── pages/           # ファイルがそのままルートになる
│   ├── components/      # コンポーネント（自動インポート）
│   ├── composables/     # composable（自動インポート）
│   ├── utils/           # ヘルパー関数（自動インポート）
│   ├── layouts/
│   ├── middleware/      # route middleware
│   └── plugins/         # plugin
├── server/              # サーバーだけで動くコード
│   ├── api/             # server routes（/api/...）
│   └── utils/           # サーバー用のヘルパー（server の中で自動インポート）
├── public/              # そのまま配信する静的ファイル
└── nuxt.config.ts
```

大きな分かれ目は、**app はアプリ側、server はサーバー側**ということです。app のコードは SSR ではサーバーでも動きますが、最終的にはブラウザに送られます。server のコードはサーバーだけで動き、ブラウザには送られません。

app/components・app/composables・app/utils に置いたものは**自動インポート**されます。Vue の `ref`・`computed`・ライフサイクルフックや、Nuxt の `useFetch`・`useState` なども同じく自動インポートされるので、import 文を書かずに使えます。

```vue
<script setup lang="ts">
// import 文がなくても ref・computed・useFetch・自作の useContractFilter が使える
// default で取得前や失敗時も空の配列にしておくと、Contract[] を受け取る composable に渡せる
const { data: contracts } = await useFetch<Contract[]>('/api/contracts', { default: () => [] })
const { keyword, filtered } = useContractFilter(contracts)
</script>
```

import を明示したいときは `#imports` から読み込めます。

Nuxt の composable（`useFetch` や `useState` など）は、Nuxt のアプリの文脈が必要です。そのため、script setup・plugin・route middleware の中で呼びます。イベントハンドラやタイマーの中など、それ以外の場所で呼ぶと「Nuxt instance is unavailable」というエラーになることがあります。

> [!NOTE]
> Nuxt 3 ではプロジェクトのルート直下に pages・components・composables を並べるのが既定でした。Nuxt 4 では既定のソースディレクトリ（srcDir）が app になり、server や public はルート直下に残ります。詳しくは最後の章で扱います。

## ファイルベースルーティング

app/pages の中の Vue ファイルが、そのまま URL（ルート）になります。ルートの定義を手で書く必要はありません。土台には vue-router が使われています。

| ファイル | URL |
| --- | --- |
| `app/pages/index.vue` | `/` |
| `app/pages/contracts/index.vue` | `/contracts` |
| `app/pages/contracts/[id].vue` | `/contracts/:id`（例 `/contracts/123`） |

角括弧で囲んだファイル名は動的なパラメータになります。パラメータは `useRoute()` で読みます。

```vue
<!-- app/pages/contracts/[id].vue -->
<script setup lang="ts">
const route = useRoute()
// /contracts/123 を開くと route.params.id は '123'
const { data: contract } = await useFetch(() => `/api/contracts/${route.params.id}`)
</script>

<template>
  <h1>{{ contract?.title }}</h1>
  <NuxtLink to="/contracts">一覧へ戻る</NuxtLink>
</template>
```

ページ間の移動には `NuxtLink` を使います。NuxtLink は a 要素として描画され、ハイドレーションのあとは JavaScript で画面を切り替えます。表示範囲に入ったリンク先は先読み（プリフェッチ）されます。`<a href>` で移動すると、アプリ全体を読み込み直すことになります。

ページの設定は `definePageMeta` に書きます。`validate` で false を返すと 404 になるので、パラメータの形式を確かめるのに使えます。

```ts
definePageMeta({
  validate: (route) => /^\d+$/.test(String(route.params.id)),
})
```

> [!NOTE]
> Nuxt 4 では、`definePageMeta` で指定した `name` や `path` は `route.meta` には入らず、ルートオブジェクト（`route.name` など）にだけ載ります。Nuxt 3 のコードで `route.meta.name` を読んでいる箇所は見直しが必要です。詳しくは最後の章で扱います。

## useState でアプリ全体の状態を共有する

Vue 3 のコンポーネント設計のレッスンでは、composable は呼び出すたびに新しい ref を作るので、コンポーネントごとに状態が別々になることを確かめました。また、関数の外（モジュールのトップレベル）に ref を置けば共有できるものの、SSR では問題になると触れました。

SSR では、サーバーのプロセスが多くのリクエストをまとめて処理します。モジュールのトップレベルの ref は、サーバーではすべてのリクエストで1つのものが共有されるので、あるユーザーの状態が別のユーザーのページに混ざったり、メモリリークになったりします。

```ts bad
// app/composables/useCurrentUser.ts
// サーバーではすべてのリクエストでこの ref が共有される
const name = ref('')

export const useCurrentUser = () => name
```

Nuxt では、この用途に `useState` を使います。useState は SSR に対応した ref の代わりで、同じキーで呼んだ箇所が同じ状態を共有します。状態はリクエストごとに作られ、サーバーで設定した値は HTML と一緒に送られて、クライアントのハイドレーションで引き継がれます。

```ts good
// app/composables/useCurrentUser.ts
export const useCurrentUser = () => useState<string>('current-user-name', () => '')
```

- 第1引数のキーで状態を識別します。同じキーなら、どのコンポーネントから呼んでも同じ状態です。
- 第2引数は初期値を返す関数です。共有の定数を返さず、呼ばれるたびに新しい値を返します。
- 値はクライアントへ送るためにシリアライズされます。クラス、関数、シンボルのようにシリアライズできない値は入れません。
- useState は composable で包んで使うと、キーの書き間違いを防げて型も付けやすくなります。

> [!WARNING]
> script setup や setup の外で `const state = ref()` を定義しないでください。Nuxt の公式ドキュメントも、サーバーでリクエストをまたいで状態が共有され、メモリリークの原因になると注意しています。

useState は、ログイン中のユーザー名や画面のテーマのような、小さく単純な共有の状態に向いています。状態を変える処理（アクション）が増えたり、状態の数が多くなったりしたら、Vue の公式の推奨である Pinia のような状態管理ライブラリを使います。Pinia の詳細は後続のレッスンで扱います。

## データ取得: useFetch・useAsyncData と $fetch

Nuxt のデータ取得には3つの道具があります。

| 道具 | 役割 | 主な使いどころ |
| --- | --- | --- |
| `$fetch` | ただの HTTP リクエスト（ofetch） | ボタンを押したときの保存など、ユーザーの操作をきっかけにした通信 |
| `useFetch` | URL を渡して取得する。SSR に対応 | ページの表示に必要なデータを script setup で取る |
| `useAsyncData` | 任意の非同期処理を包む。SSR に対応 | 複数の API をまとめて呼ぶ、独自のクライアントを使うなど |

`useFetch(url)` は、おおむね `useAsyncData(key, () => $fetch(url))` と同じです。どちらも次のような値を返します。

```vue
<script setup lang="ts">
const keyword = ref('')

const { data, status, error, refresh } = await useFetch('/api/contracts', {
  query: { keyword }, // リアクティブな値を渡すと、変わるたびに取得し直す
})
</script>

<template>
  <p v-if="status === 'pending'">読み込み中…</p>
  <p v-else-if="error">取得に失敗しました</p>
  <ul v-else>
    <li v-for="c in data" :key="c.id">{{ c.title }}</li>
  </ul>
  <button @click="refresh()">再読み込み</button>
</template>
```

- **data**: 取得した結果。取得前は `undefined`（default オプションを指定していればその値）です。既定では `shallowRef` なので、値ごと置き換えたときだけ変化が検知されます。
- **status**: `'idle'`・`'pending'`・`'success'`・`'error'` のいずれか。`pending` は status が `'pending'` のときだけ true になる値です。
- **error**: 失敗したときのエラー。成功していれば `undefined` です。
- **refresh**（別名 execute）: 取得し直します。

主なオプションは次のとおりです。

- `lazy: true`: 取得の完了を待たずにページへ移動します（既定では、クライアントでの画面の移動は取得の完了を待ちます）。
- `server: false`: サーバーでは取得せず、クライアントでだけ取得します。
- `immediate: false`: すぐには取得せず、execute を呼んだときに取得します。
- `pick` / `transform`: 結果の一部だけを残したり加工したりして、クライアントへ送る量を減らします。

### key でデータを識別する

useFetch と useAsyncData は、**key** でデータを識別します。useFetch の key は、URL・オプション・ソースコード上の呼び出し位置から自動で作られます。useAsyncData で第1引数に処理を渡すと、呼び出し位置から key が作られます。自動の key には呼び出し位置が入るので、別のコンポーネントで同じ URL を取っても、そのままでは別のデータとして扱われます。複数の箇所で同じデータを使いたいときや、composable の中で使うときは、key を明示します。

同じ key で呼んだ useAsyncData / useFetch は、`data`・`error`・`status` を共有します。別のコンポーネントで同じ key を使えば、同じデータを1回の取得で使い回せます。そのかわり、同じ key では `handler`・`deep`・`transform`・`pick`・`getCachedData`・`default` を揃える必要があり、食い違うと開発時に警告が出ます。

> [!NOTE]
> 同じ key のデータ取得が状態を共有する仕組み、`data`・`error` の既定値が `undefined` であること、`data` が `shallowRef` であること、`pending` が `status` と揃っていることは、いずれも Nuxt 4 での変更です。Nuxt 3 では既定値が `null` で、`data` は深いリアクティブでした。最後の章で詳しく扱います。

## SSR と CSR: ハイドレーションと二重の取得

SSR で動く Nuxt アプリでは、URL を直接開いたとき次の順に処理が進みます。

1. **サーバー**で script setup を実行し、データを取得して HTML を作ります。
2. ブラウザは HTML をすぐに表示します。
3. **クライアント**で同じコンポーネントの script setup をもう一度実行し、HTML に Vue の動きを結び付けます（**ハイドレーション**）。
4. その後の画面の移動は、クライアントだけで行います（CSR）。

script setup が2回動くことが、Nuxt のデータ取得を理解する鍵です。

```ts bad
// サーバーで取得し、ハイドレーションでもう一度取得する
const contracts = await $fetch('/api/contracts')
```

```ts good
// サーバーで取得した結果がペイロードでクライアントへ渡り、ハイドレーションでは取得し直さない
const { data: contracts } = await useFetch('/api/contracts')
```

`$fetch` はただのリクエストなので、2回の実行で2回送られます。二重の取得は無駄なだけでなく、2回の結果が違えばサーバーの HTML とクライアントの描画が食い違い（ハイドレーションの不一致）、操作できるようになるまでの時間も延びます。useFetch と useAsyncData は、サーバーで取得した結果を `useNuxtApp().payload` に入れて HTML と一緒に送り、ハイドレーションではそれを使います。

### サーバーとクライアントで動きを分ける

サーバーにはブラウザの API（`window`・`localStorage` など）がありません。また、ハイドレーションではサーバーの HTML とクライアントの最初の描画が一致している必要があります。ブラウザでしか分からない値は、次のいずれかで扱います。

- **onMounted** の中で読む: onMounted はハイドレーションのあとにクライアントだけで実行されます。
- **ClientOnly** で囲む: `<ClientOnly>` の中身はクライアントだけで描画されます。
- **ファイル名の接尾辞**: `Chart.client.vue` のようにするとクライアントだけで描画するコンポーネントになります。plugin の `.client` / `.server` も同じ考え方です。
- **import.meta.client / import.meta.server**: コードの中で、いま実行しているのがクライアントかサーバーかを判定します。
- **useFetch の server: false**: サーバーでは取得せず、クライアントでだけ取得します。

```vue bad
<script setup lang="ts">
// サーバーでの描画中に実行されると、localStorage がないのでエラーになる
const last = localStorage.getItem('last')
</script>

<template>
  <p>最後に開いた契約: {{ last }}</p>
</template>
```

```vue good
<script setup lang="ts">
const last = ref<string | null>(null)
onMounted(() => {
  last.value = localStorage.getItem('last')
})
</script>

<template>
  <p v-if="last">最後に開いた契約: {{ last }}</p>
</template>
```

## server routes と runtimeConfig

### server routes でモック API を作る

server/api に置いたファイルは、`/api/...` の API になります。ファイル名に `.get` や `.post` を付けると、その HTTP メソッドだけを受け付けます。

```ts
// server/api/contracts.get.ts → GET /api/contracts
export default defineEventHandler(() => {
  return [
    { id: 1, title: '業務委託契約', status: '締結済み' },
    { id: 2, title: '秘密保持契約', status: '審査中' },
  ]
})
```

```ts
// server/api/contracts/[id].get.ts → GET /api/contracts/:id
export default defineEventHandler((event) => {
  const id = getRouterParam(event, 'id')
  return { id: Number(id), title: '業務委託契約', status: '締結済み' }
})
```

ページからは `useFetch('/api/contracts')` で呼べます。バックエンドの API ができる前に画面を作るときの、モック API として使えます。server のコードはブラウザに送られないので、秘密の値を使う処理を置く場所にもなります。

### runtimeConfig で公開値と秘密値を分ける

API の URL やトークンのように環境ごとに変わる値は、nuxt.config の `runtimeConfig` に定義します。

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  runtimeConfig: {
    apiToken: '', // トップレベル: サーバーだけで読める秘密の値
    public: {
      apiBase: '', // public の中: クライアントにも送られる公開の値
    },
  },
})
```

- トップレベルのキーは**サーバーだけ**で読めます。クライアントの `useRuntimeConfig()` からは `public`（と `app`）のキーしか読めません。
- `public` の中のキーは、ページごとのペイロードに入ってクライアントへ送られます。誰でも読めるので、秘密の値は入れません。
- 値は環境変数で上書きします。`NUXT_` で始め、キーの区切りを `_` にした大文字の名前を使います（`apiToken` は `NUXT_API_TOKEN`、`public.apiBase` は `NUXT_PUBLIC_API_BASE`）。上書きできるのは nuxt.config に定義したキーだけです。
- server route の中では `useRuntimeConfig(event)` と event を渡すと、実行時の環境変数の値が反映されます。

```vue bad
<script setup lang="ts">
// script setup はクライアントでも動く。クライアントでは apiToken は読めず、
// 読めたとしてもトークンがブラウザに渡ってしまう
const config = useRuntimeConfig()
const contracts = await $fetch(`${config.public.apiBase}/contracts`, {
  headers: { Authorization: `Bearer ${config.apiToken}` },
})
</script>
```

```ts good
// server/api/external-contracts.get.ts
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  // トークンはサーバーの中だけで使い、ブラウザには結果だけを返す
  return await $fetch(`${config.public.apiBase}/contracts`, {
    headers: { Authorization: `Bearer ${config.apiToken}` },
  })
})
```

> [!CAUTION]
> nuxt.config に書いた値（`process.env` から読んだ値を含む）は、サーバーのビルド結果に書き込まれます。秘密の値は nuxt.config では空にしておき、環境変数で渡します。また、秘密の値をテンプレートに描画したり useState に入れたりすると、クライアントへ送られてしまいます。

## route middleware と plugins

### route middleware で画面の移動に割り込む

route middleware は、ページへ移動する前に実行される処理です。ログインしていないユーザーをログインページへ移動させる「認証ガード」が代表的な使い方です。

```ts
// app/middleware/auth.ts
export default defineNuxtRouteMiddleware((to) => {
  const user = useCurrentUser()
  if (!user.value && to.path !== '/login') {
    return navigateTo('/login')
  }
})
```

```vue
<!-- app/pages/contracts/index.vue -->
<script setup lang="ts">
definePageMeta({ middleware: 'auth' })
</script>
```

- 何も返さなければ移動はそのまま続きます。`navigateTo` を返すとそのパスへリダイレクトし、`abortNavigation()` を返すと移動を止めます。
- 移動先と移動元は、`useRoute()` ではなく引数の `to` と `from` で読みます。
- 種類は3つです。ページの definePageMeta に直接書く**無名の middleware**、app/middleware に置いて名前で指定する**名前付きの middleware**、ファイル名に `.global` を付けてすべての移動で実行する**グローバルな middleware**です。グローバルなものが先に、ページで指定したものが後に実行されます。
- SSR では、最初に開いたページの middleware がサーバーでの描画時と、クライアントでもう一度実行されます。

> [!NOTE]
> Nuxt 4 では、app/middleware の子フォルダにある index ファイルも middleware として登録されます。たとえば `middleware/auth/index.ts` は `auth` という名前になります。詳しくは最後の章で扱います。

### plugins でアプリの起動時に処理を足す

plugin は、Vue アプリを作るときに実行される処理です（SSR ではリクエストごとにサーバーで1回、ブラウザで1回）。app/plugins の直下に置いたファイルが自動で登録されます。ファイル名に `.client` / `.server` を付けると、クライアントだけ・サーバーだけで読み込まれます。

```ts
// app/plugins/format.ts
export default defineNuxtPlugin(() => {
  return {
    provide: {
      yen: (value: number) => `${value.toLocaleString('ja-JP')}円`,
    },
  }
})
```

`provide` で返した値は、`$` を付けた名前で使えます。

```vue
<script setup lang="ts">
const { $yen } = useNuxtApp()
</script>

<template>
  <p>{{ $yen(120000) }}</p>
</template>
```

plugin は、外部ライブラリの初期化や Vue のプラグインの登録、アプリ全体のエラーの扱いなどに向いています。plugin はページの移動ごとには実行されないので、移動を見張る処理は route middleware に書きます。また、公式ドキュメントは、ヘルパーを provide で配るより composable にすることを強く勧めています。上の例の `$yen` も、app/utils に関数を置けば自動インポートで使えます。

## Nuxt 3 から 4 への変更点

Nuxt 3 で書かれたプロジェクトを読むときに気づくべき主な違いを、公式のアップグレードガイドに沿ってまとめます。アップグレードの手順そのものは扱いません。

### ディレクトリ構成

既定のソースディレクトリ（srcDir）が、プロジェクトのルートから app に変わりました。pages・components・composables などは app の下に置きます。server・public・layers・modules はルート直下から解決されます。

```text
Nuxt 3（既定）           Nuxt 4（既定）
pages/                   app/pages/
components/              app/components/
composables/             app/composables/
app.vue                  app/app.vue
server/                  server/
public/                  public/
```

### データ取得

変更が最も集まっているのがデータ取得です。

| 変更点 | Nuxt 3 | Nuxt 4 |
| --- | --- | --- |
| 同じ key の取得 | 呼び出しどうしの共有は保証されない | `data`・`error`・`status` を共有する。`getCachedData` は取得のたびに呼ばれる |
| `data`・`error` の既定値 | `null` | `undefined` |
| `data` のリアクティビティ | 深いリアクティブ | `shallowRef`（`deep` の既定値が `false`） |
| `pending` | 独立した値 | `status` が `'pending'` のときだけ true。`immediate: false` では最初の取得まで false |
| `refresh({ dedupe })` | `true` / `false` | `'cancel'` / `'defer'`（既定は `'cancel'`） |

特に気を付けたいのは次の2つです。

**null との比較が効かなくなる**: 取得前の data は `undefined` になったので、`data.value === null` や `data !== null` で読み込み済みかを判定しているコードは、意図と違う動きになります。読み込み状態は `status` で判定するのが確実です。

**ネストしたプロパティの書き換えが反映されない**: data が shallowRef になったので、取得した値の中身をその場で書き換えても画面は更新されません。

```ts bad
const { data } = await useFetch('/api/contracts/1')
// Nuxt 4 では data は shallowRef なので、画面は更新されない
data.value.status = '審査中'
```

```ts good
const { data } = await useFetch('/api/contracts/1')
// 値ごと置き換えれば shallowRef でも検知される
data.value = { ...data.value, status: '審査中' }
```

中身を直接書き換える必要がある場合だけ、`useFetch(url, { deep: true })` のように deep を指定します。

### ルートのメタ情報

`definePageMeta` で指定した `name` や `path` などは、`route.meta` には入らず、ルートオブジェクトにだけ載るようになりました。`route.meta.name` を読んでいるコードは `route.name` に直します。

### middleware の index ファイル

app/middleware の子フォルダにある index ファイルが、middleware として登録されるようになりました。`middleware/auth/index.ts` は `auth` という名前になります。Nuxt 3 のプロジェクトで middleware のフォルダに index ファイルを置いている場合は、意図せず middleware として動き出さないか確かめます。

### 変わらないもの

ファイルベースルーティング（`[id].vue` と `useRoute().params`）、`NuxtLink`、`useState`、server routes、runtimeConfig の公開範囲、route middleware と plugins の基本的な書き方は、Nuxt 3 と同じです。Nuxt 3 のプロジェクトを読むときは、ディレクトリの場所とデータ取得まわりの違いを意識すれば、ほとんどのコードをそのまま理解できます。

## まとめ

- Nuxt 4 は app（アプリ側）と server（サーバー側）に分かれる。app/components・composables・utils は自動インポートされ、Nuxt の composable は script setup・plugin・middleware の中で呼ぶ。
- app/pages のファイルがルートになる。動的なパラメータは `[id].vue` と `useRoute().params`、移動は NuxtLink。
- アプリ全体の状態は useState で共有する。モジュールのトップレベルに ref を置くと、サーバーでリクエストをまたいで共有されてしまう。
- ページの表示に必要なデータは useFetch / useAsyncData で取る。script setup はサーバーとクライアントで2回動くので、$fetch を直接書くと二重に取得する。同じ key の取得は状態を共有する。
- ブラウザでしか分からない値は onMounted や ClientOnly で扱い、ハイドレーションの不一致を避ける。
- 秘密の値は runtimeConfig のトップレベルに定義して server のコードだけで読み、環境変数で渡す。public の値はクライアントに送られる。
- 認証ガードのような移動の制御は route middleware、起動時の初期化は plugin に書く。
- Nuxt 3 からの主な違いは、app ディレクトリと、データ取得（key の共有、`undefined` の既定値、shallowRef の data、status と揃った pending）。

## 自分の Nuxt 4 プロジェクトで確かめる3点

このレッスンでは新しいアプリは作りません。Nuxt 4 のプロジェクトを1つ用意し（手元になければ公式ドキュメントのインストール手順で作ります）、次の3点を確かめてください。コードはこのリポジトリではなく、自分の作業用リポジトリに置きます。

1. **useState と ref の違い**: 同じキーの useState を2つのコンポーネントで使ったときと、コンポーネントごとに ref を作ったときで、片方を書き換えたときにもう片方がどうなるかを比べます。
2. **useFetch の key と共有**: 同じ URL を useFetch で取る2つのコンポーネントを同じページに置き、key を指定しない場合と、両方に `key: 'contracts'` を指定した場合を比べます。別のページから NuxtLink でそのページへ移動したときと、片方の refresh を押したときに、開発者ツールのネットワークタブでリクエストが何回送られるかと、もう片方の表示がどうなるかを確かめます。
3. **runtimeConfig の公開範囲**: トップレベルと public にそれぞれ値を定義し、ページの script setup と server route の両方で `useRuntimeConfig()` を読んで、どちらの値がどこで読めるかと、ページのソースにどちらの値が含まれるかを確かめます。
