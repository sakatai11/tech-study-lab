---
domain: frontend
topic: vue
lessonId: frontend-vue-01
title: Vue 3 のリアクティビティ（ref・reactive・computed・watch）
estimatedMinutes: 20
publishedAt: "2026-12-08"
questions:
  - id: frontend-vue-01-q1
    type: mcq
    prompt: count = ref(0) のコンポーネントで、クリックハンドラ内で count.value++ を3回実行し、その直後に console.log(count.value) を実行しました。1回クリックしたとき、console.log の出力と画面の表示はどうなりますか？
    choices:
      - console.log は 0 を出力し、画面は 1 になる
      - console.log は 3 を出力し、画面は 3 になる。ただし DOM の書き換えはハンドラの実行後にまとめて行われる
      - console.log は 3 を出力するが、画面は再レンダリングされず 0 のまま
      - console.log は 3 を出力し、DOM は count.value++ のたびに同期的に3回書き換わる
    answerIndex: 1
    explanation: Vue の ref は値を即座に書き換えるので、直後の console.log は 3 を出力し、画面も 3 になります。一方、DOM の更新は同じティックの変更をまとめて、次のティックで1回だけ行います（書き換え後の DOM を読みたいときは nextTick を待ちます）。console.log が 0 になり表示が 1 になるのは、レンダー時点のスナップショットを持つ React の setCount(count + 1) の挙動で、Vue には当てはまりません。count.value を書き換えれば Vue が変更を検知するので、再レンダリングされないという考えも誤りです。また DOM は変更のたびに同期的に書き換わるのではなく、まとめて更新されます。
  - id: frontend-vue-01-q2
    type: mcq
    prompt: Vue の `<script setup>` と React の関数コンポーネントの違いとして正しいものはどれですか？
    choices:
      - どちらも状態が変わるたびに関数全体が再実行されるので、変数の扱いは同じでよい
      - Vue の `<script setup>` は状態が変わるたびに再実行されるので、computed の代わりに普通の変数で派生値を計算すればよい
      - React の関数本体はコンポーネントごとに1回だけ実行され、Vue はレンダーのたびに実行される
      - Vue の `<script setup>` はコンポーネントのインスタンスごとに1回だけ実行され、状態が変わったときに再実行されるのはテンプレート（レンダー関数）である
    answerIndex: 3
    explanation: Vue の `<script setup>` はインスタンスの作成時に1回だけ実行され、その後は ref や reactive の変更に応じてテンプレートから作られたレンダー関数だけが再実行されます。このため、setup 内で `const fullName = first.value + last.value` のように普通の変数で計算すると、初回の値のまま更新されません。派生値には computed を使います。「どちらも毎回再実行される」「Vue は毎回再実行される」という選択肢は、React の感覚をそのまま持ち込んだ誤解です。React と Vue を逆にした選択肢も誤りで、レンダーのたびに関数本体が再実行されるのは React のほうです。
  - id: frontend-vue-01-q3
    type: mcq
    prompt: "`const count = ref(0)` について、`.value` の扱いとして正しいものはどれですか？"
    choices:
      - script 内では count.value で読み書きし、テンプレートではトップレベルの ref が自動でアンラップされるので `{{ count }}` と書ける
      - script 内でもテンプレートでも、常に count.value と書かなければならない
      - script 内では count と書けば自動でアンラップされ、テンプレートでは `{{ count.value }}` と書く必要がある
      - count.value は読み取り専用なので、更新するときは count = 1 のように変数そのものに代入する
    answerIndex: 0
    explanation: ref は値を `.value` プロパティに入れたオブジェクトで、Vue は `.value` の読み書きを追跡して変更を検知します。script 内では count.value で読み書きし、テンプレートではトップレベルの ref が自動でアンラップされるので `{{ count }}` と書けます。テンプレートでも常に `.value` が必要という選択肢と、script とテンプレートの扱いを逆にした選択肢は誤りです。ref の `.value` は書き換え可能で、更新は count.value = 1 のように行います。`const` で宣言した count そのものに代入することはできず、代入できたとしても ref との結びつきが切れて変更を検知できません。
  - id: frontend-vue-01-q4
    type: mcq
    prompt: "`const state = reactive({ count: 0 })` から `let { count } = state` と分割代入し、ボタンで count++ を実行しても画面が更新されません。原因と対処として最も適切なのはどれですか？"
    choices:
      - 'reactive はプリミティブを扱えないため、count を reactive({ value: 0 }) に包み直す'
      - DOM の更新が非同期なので、count++ の後に nextTick を呼べば画面が更新される
      - 分割代入で取り出した count はただの数値になり、Proxy との結びつきが切れている。state.count のまま使うか、toRefs(state) で ref として取り出す
      - reactive は浅いリアクティビティなので、shallowReactive に置き換える
    answerIndex: 2
    explanation: 'reactive は元のオブジェクトを Proxy で包み、プロパティへのアクセスを追跡します。分割代入すると、その時点の値（数値の 0）がローカル変数にコピーされるだけで、Proxy を経由しなくなるため変更を検知できません。state.count のまま読み書きするか、toRefs(state) で各プロパティを ref として取り出すのが対処です。reactive({ value: 0 }) に包み直しても、また分割代入すれば同じ問題が起きます。nextTick は DOM の更新を待つためのもので、検知されていない変更を反映させる仕組みではありません。reactive はネストしたオブジェクトまで深く追跡するので浅いという説明は誤りで、shallowReactive はさらに追跡範囲を狭めるものです。'
  - id: frontend-vue-01-q5
    type: mcq
    prompt: "`const todos = ref<string[]>([])` に項目を追加する書き方について、正しいものはどれですか？"
    choices:
      - todos.value.push(text) と直接変更してよい。ref に入れた配列は深くリアクティブになり、変更が検知される
      - React と同じく、todos.value = [...todos.value, text] のように必ず新しい配列を作らないと画面が更新されない
      - push で変更した後に triggerRef(todos) を呼ばないと、ref の中身の変更は検知されない
      - 配列は ref に入れられないため、reactive で持つ必要がある
    answerIndex: 0
    explanation: ref にオブジェクトや配列を入れると、中身は reactive と同じように深くリアクティブになります。そのため todos.value.push(text) のような直接の変更でも Vue が検知して画面を更新します。React では同じ参照を渡すと変更なしと判断され得るので新しい配列を作りますが、Vue では必須ではありません（新しい配列を代入する書き方も動きます）。triggerRef は、中身を追跡しない shallowRef を手動で更新通知するための関数で、通常の ref には不要です。配列は ref にも reactive にも入れられます。
  - id: frontend-vue-01-q6
    type: mcq
    prompt: 契約の一覧 contracts（ref）と検索語 keyword（ref）から、絞り込んだ一覧を表示したいとします。Vue の考え方に沿った実装はどれですか？
    choices:
      - filtered を ref にし、watch で contracts と keyword を監視して filtered.value を書き換える
      - setup 内で const filtered = contracts.value.filter(...) と一度だけ計算する
      - filtered を ref にし、computed の getter の中で filtered.value に絞り込み結果を代入する
      - const filtered = computed(() => contracts.value.filter((c) => c.title.includes(keyword.value))) と書く
    answerIndex: 3
    explanation: 既存の状態から計算できる値（派生値）は computed にするのが基本です。computed は参照した ref を依存として自動で追跡し、依存が変わったときだけ再計算して結果をキャッシュします。watch で別の ref に書き写す方法は、既定では作成直後に実行されないので最初は空のままになり、ref の配列を監視しても push のような中身の変更には反応しません（immediate や deep が要ります）。それらを付けても状態が二重になり、同期の漏れや余計な更新の原因になります。これは React で派生値を useEffect と state で作るのと同じ誤りです。setup は1回しか実行されないため、普通の変数で計算すると初回の結果のまま更新されません。computed の getter は計算だけにする場所で、別の ref への代入のような副作用を書くと、いつ実行されるかに依存した壊れやすいコードになります。
  - id: frontend-vue-01-q7
    type: mcq
    prompt: "`const state = reactive({ count: 0 })` の count が変わったときにログを送りたいとします。watch の使い方として正しいものはどれですか？"
    choices:
      - watch(state.count, cb) と書けば、count が変わるたびに cb が呼ばれる
      - watch(() => state.count, cb) とゲッター関数を渡す。cb は既定では値が変わったときに呼ばれ、作成直後にも実行したいときは immediate オプションを付ける
      - watch(() => state.count, cb) と書くと、cb は作成直後に必ず1回実行される
      - watch は ref しか監視できないので、count を ref に作り直す必要がある
    answerIndex: 1
    explanation: 'watch のソースには ref、reactive オブジェクト、ゲッター関数、それらの配列を渡せます。state.count を直接渡すと、その時点の数値（0）を渡すだけになり、監視できません。プロパティを監視するときは () => state.count のようなゲッター関数を渡します。watch は既定で遅延実行され、cb は値が変わったときに呼ばれます。作成直後にも実行したいときは { immediate: true } を指定します。作成直後に必ず実行されるのは watchEffect の性質で、watch の既定ではありません。reactive オブジェクトやゲッターも監視できるので、ref に作り直す必要はありません。'
---

# Vue 3 のリアクティビティ（ref・reactive・computed・watch）

Vue 3 の Composition API では、画面に影響する値を **リアクティブな値** として持ち、Vue がその読み書きを追跡して画面を更新します。この教材では、React の state と比べながら、ref・reactive・computed・watch の役割と、よくある落とし穴を整理します。React の考え方はフロントエンド領域の「state と再レンダリングの基本」のレッスンを前提にしています。

## React と Vue の更新モデルの違い

React と Vue は、どちらも「状態が変わったら画面を更新する」宣言的 UI ですが、変化の気づき方が違います。

| 観点 | React | Vue 3 |
| --- | --- | --- |
| 変化の検知 | setState が呼ばれたことで知る | 値の読み書きを Proxy や getter/setter で追跡して知る |
| 再実行される範囲 | 関数コンポーネント全体（レンダーのたび） | テンプレートから作られたレンダー関数。`<script setup>` は1回だけ |
| 値の書き換え | 次のレンダーで反映。実行中のハンドラの値はスナップショット | その場で書き換わる。DOM の更新は次のティックでまとめて行う |
| 配列・オブジェクト | 新しい参照を作って渡す（イミュータブル） | 直接変更しても検知される |
| 派生値 | レンダー中に計算する（重ければ useMemo） | computed |

いちばん大きな違いは、**`<script setup>` はコンポーネントごとに1回しか実行されない**ことです。React では関数本体がレンダーのたびに再実行されるので、普通の変数で派生値を計算できました。Vue で同じことをすると、初回の値のまま更新されません。

## ref は値を `.value` に入れた箱

`ref` は、値を `.value` プロパティに入れたオブジェクトを返します。Vue は `.value` の読み取りを「この値に依存している」と記録し、書き込みを「変わった」と検知します。

```vue
<script setup lang="ts">
import { ref } from 'vue'

const count = ref(0)

function increment() {
  count.value++
  count.value++
  count.value++
  console.log(count.value) // 3
}
</script>

<template>
  <!-- トップレベルの ref は自動でアンラップされる -->
  <button @click="increment">クリック数: {{ count }}</button>
</template>
```

- script の中では `count.value` で読み書きします。`count` そのものは箱なので、`count + 1` と書いても数値の計算にはなりません（TypeScript では型エラーになります）。
- テンプレートでは、トップレベルの ref が自動でアンラップされるので `{{ count }}` と書けます。
- 値はその場で書き換わるので、直後の `console.log` は 3 です。React の `setCount(count + 1)` を3回呼んで 1 になる挙動とは違います。

DOM の書き換えは、同じティックで起きた変更をまとめて次のティックで1回だけ行います。変更後の DOM を読みたいときは `await nextTick()` を待ちます。

ref にオブジェクトや配列を入れると、中身も深くリアクティブになります。そのため `todos.value.push(text)` のような直接の変更でも画面が更新されます。React のように毎回新しい配列を作る必要はありません。

## reactive はオブジェクトを Proxy で包む

`reactive` はオブジェクトを Proxy で包み、プロパティへのアクセスを追跡します。`.value` が要らないので、フォームの入力値のようにまとまった状態を扱うときに読みやすくなります。

```ts
import { reactive } from 'vue'

const form = reactive({ title: '', amount: 0 })
form.title = '業務委託契約' // .value は不要
```

ただし、reactive には次の制限があります。

- オブジェクト（配列・Map などを含む）にしか使えません。数値や文字列などのプリミティブには ref を使います。
- 変数ごと新しいオブジェクトに置き換えると、元の Proxy との結びつきが切れます。
- 分割代入すると、取り出した値はただの値になり、リアクティビティが失われます。

```ts bad
import { reactive } from 'vue'

const state = reactive({ count: 0 })
let { count } = state // count はただの数値 0

function increment() {
  count++ // state.count は変わらず、画面も更新されない
}
```

```ts good
import { reactive, toRefs } from 'vue'

const state = reactive({ count: 0 })
const { count } = toRefs(state) // 各プロパティを ref として取り出す

function increment() {
  count.value++ // state.count も更新され、画面に反映される
}
```

分割代入は Proxy を経由せずに、その時点の値をローカル変数へコピーします。`toRefs` は各プロパティを「元のオブジェクトのプロパティを読み書きする ref」に変換するので、結びつきが保たれます。

> [!TIP]
> ref と reactive で迷ったら、まず ref に統一するのが無難です。ref はプリミティブにもオブジェクトにも使え、置き換えや分割代入で結びつきが切れる心配が少なくなります。

## 派生値は computed にする

既存の状態から計算できる値は、`computed` にします。computed は計算中に読んだ ref や reactive を依存として自動で記録し、依存が変わったときだけ再計算して、結果をキャッシュします。

ここからのコード片では、`contracts` は契約の配列を持つ ref、`Contract` はその型として定義済みとし、`ref`・`computed`・`watch`・`reactive` の import は省略します。

```ts bad
const keyword = ref('')
const filtered = ref<Contract[]>([])

// 初回は空のまま。contracts.value.push(...) にも反応しない
// immediate や deep を付けても、状態が二重になり書き写しの漏れや余計な更新の原因になる
watch([contracts, keyword], () => {
  filtered.value = contracts.value.filter((c) => c.title.includes(keyword.value))
})
```

```ts good
const keyword = ref('')
const filtered = computed(() =>
  contracts.value.filter((c) => c.title.includes(keyword.value)),
)
```

watch で別の ref に書き写す書き方は、React で派生値を `useEffect` と state で作るのと同じ誤りです。また、setup は1回しか実行されないので、`const filtered = contracts.value.filter(...)` のように普通の変数で計算すると、初回の結果のまま更新されません。

computed の getter には副作用（API 呼び出しや別の状態の書き換え）を書かず、計算だけにします。

## watch と watchEffect は副作用のために使う

`watch` と `watchEffect` は、状態の変化に応じて **Vue の外側で何かをする**ためのものです。API の呼び出し、ローカルストレージへの保存、ログの送信などが当てはまります。React の `useEffect` に近い役割です。

```ts
const state = reactive({ count: 0 })

// プロパティを監視するときはゲッター関数を渡す
watch(
  () => state.count,
  (next, prev) => {
    console.log(`${prev} → ${next}`)
  },
)
```

watch のソースには、ref、reactive オブジェクト、ゲッター関数、それらの配列を渡せます。

> [!WARNING]
> `watch(state.count, cb)` のようにプロパティを直接渡すと、その時点の数値を渡すだけになり、監視できません。reactive のプロパティを監視するときは `() => state.count` のようにゲッター関数で包みます。

watch と watchEffect の違いは次のとおりです。

| | watch | watchEffect |
| --- | --- | --- |
| 依存の指定 | ソースを明示する | 実行中に読んだ値を自動で追跡する |
| 初回の実行 | しない（`{ immediate: true }` で作成直後にも実行） | 作成直後に1回実行する |
| 新旧の値 | コールバックで受け取れる | 受け取れない |

監視する対象を明確にしたいときや、前の値と比べたいときは watch、参照している値すべてに反応すればよいときは watchEffect を使います。どちらも、派生値を作るためには使いません。

## まとめ

- Vue は値の読み書きを追跡して変化を知る。`<script setup>` は1回だけ実行され、変化に応じて再実行されるのはテンプレートのレンダー関数。
- ref は script 内では `.value` で読み書きし、テンプレートではトップレベルの ref が自動でアンラップされる。値はその場で変わり、DOM の更新は次のティックでまとめて行われる。
- reactive は分割代入や置き換えで結びつきが切れる。取り出すときは `toRefs` を使う。迷ったら ref に統一する。
- 派生値は computed。watch と watchEffect は外部への副作用のために使い、プロパティの監視にはゲッター関数を渡す。

## 手を動かす課題

> [!NOTE]
> Nuxt 3 は 2026年7月31日にサポートが終了しています。この課題は、Nuxt 3 で作られた既存のプロジェクトを読み書きする練習として、あえて v3 を使います。新しく本番のアプリを作るときは、サポート中のバージョンを選びます。

このレッスンの課題は、契約管理の小さなアプリの土台を Nuxt 3 で作り、ref と computed を実際に使うことです。コードはこのリポジトリではなく、自分の作業用リポジトリに置きます。

1. Nuxt 3 の新しいプロジェクトを作ります。現在の初期化コマンドは既定で新しいメジャーバージョンを作るので、Nuxt 3 の公式ドキュメントのインストール手順に従い、v3 のテンプレートを指定します（例: `npm create nuxt@latest <プロジェクト名> -- -t v3`）。
2. 契約の型（ID、契約名、取引先、契約期間の終了日、ステータス）を TypeScript で定義し、5件ほどの静的データを用意します。
3. 契約一覧ページを作り、静的データを ref で持って表に表示します。
4. 検索語の入力欄を置き、computed で契約名の絞り込み結果を表示します。
5. ステータスで絞り込むセレクトボックスを追加し、検索語と組み合わせて同じ computed で絞り込みます。

完了の目安は次のとおりです。

- 開発サーバーで契約一覧が表示され、検索語とステータスで絞り込める。
- 絞り込んだ一覧を ref と watch ではなく computed で作っている。
- script 内の `.value` の有無と、テンプレートでの自動アンラップの違いを自分の言葉で説明できる。
