---
domain: frontend
topic: vue
lessonId: frontend-vue-02
title: Vue 3 のコンポーネント設計（props・emits・v-model・slots・provide/inject）と composables
estimatedMinutes: 25
publishedAt: "2026-12-14"
questions:
  - id: frontend-vue-02-q1
    type: mcq
    prompt: 契約の一覧で、子コンポーネント ContractRow が props の status（契約ステータス）を受け取っています。行の「審査に回す」ボタンで status を変えたいとき、Vue の考え方に沿った実装はどれですか？
    choices:
      - 子で props.status = '審査中' と代入する。props はリアクティブなので、親の状態も一緒に書き換わる
      - props は ref として渡されるので、子で props.status.value = '審査中' と書き換える
      - 子は defineEmits で宣言したイベント（例 requestReview）を発行し、親がそのイベントを受け取って自分の状態を書き換える。新しい status は props として子に戻ってくる
      - 子で const status = ref(props.status) と写し、その ref を書き換える。写した ref は親の状態と同期し続ける
    answerIndex: 2
    explanation: Vue の props は親から子への一方向のデータの流れです。子が値を変えたいときは、イベントを発行して親に頼み、親が自分の状態を書き換えます。新しい値は props として子に戻ってきます。props は子から書き換えるものではなく、子で props.status に代入しても親の状態は変わりません（開発時は読み取り専用として警告が出ます）。props は ref ではないので .value もありません。ref(props.status) はその時点の値で新しい ref を作るだけなので、書き換えても親には伝わらず、親が値を変えても追従しません（初期値として使いたい場合にだけ使う書き方です）。
  - id: frontend-vue-02-q2
    type: mcq
    prompt: 親が `<ContractTitleInput v-model="title" />` と書き、子の ContractTitleInput が `const model = defineModel<string>()` を使っています。この仕組みの説明として正しいものはどれですか？
    choices:
      - コンポーネントの v-model は、modelValue という props と update:modelValue というイベントの組み合わせの省略形。子で model.value に代入すると update:modelValue が発行され、親の title が書き換わる
      - 親の title の ref そのものが子に渡されるので、子は親と同じ ref オブジェクトを直接書き換えている
      - v-model は input や select などのフォーム要素にしか使えず、自作のコンポーネントには使えない
      - defineModel は子の中だけで使う独立した ref を作るので、子で値を変えても親の title には反映されない
    answerIndex: 0
    explanation: コンポーネントに付けた v-model は、:modelValue="title" と @update:modelValue="(v) => (title = v)" の組み合わせに展開されます。defineModel（Vue 3.4 以降）はこの props とイベントの宣言をまとめたマクロで、返す ref の .value に代入すると update:modelValue が発行され、親が自分の title を書き換えます。つまり書き換えるのはあくまで親で、一方向のデータの流れは保たれています。親の ref オブジェクトが子に渡されるわけではありません。v-model は自作のコンポーネントにも使えます。defineModel の ref は親の v-model と同期するので、子での変更は親に反映されます。
  - id: frontend-vue-02-q3
    type: mcq
    prompt: 汎用の表コンポーネント ContractTable が契約の配列を受け取り、行ごとに描画しています。使う側で、ステータス列の表示だけを行の契約データを使って差し替えたいとき、適切な方法はどれですか？
    choices:
      - 名前付きスロット `<slot name="status" />` を置くだけでよい。親のテンプレートからは子の v-for の変数 contract をそのまま参照できる
      - Vue ではテンプレートを差し替える仕組みがないので、描画関数を props で渡す（React の render props と同じ書き方をする）
      - 各行で provide('contract', contract) し、親のテンプレートで inject して表示を作る
      - '子で `<slot name="status" :contract="contract" />` とスロットに値を渡し、親で `<template #status="{ contract }">` と受け取って表示を書く（スコープ付きスロット）'
    answerIndex: 3
    explanation: 子が持つデータを使って親に表示を決めてもらうには、スコープ付きスロットを使います。子はスロットに props のように値を渡し、親は `#status="{ contract }"` のようにその値を受け取ります。親のテンプレートは親のスコープでコンパイルされるので、子の v-for の変数を直接参照することはできません。Vue ではスロットが React の children や render props の役割を担うので、描画関数を props で渡す必要はありません。provide / inject は祖先から子孫へ値を届ける仕組みで、親（使う側）が子の中の値を受け取る用途には使えません。
  - id: frontend-vue-02-q4
    type: mcq
    prompt: 祖先コンポーネントで `const currentUser = ref('佐藤')` を持ち、`provide('currentUser', currentUser.value)` と書きました。子孫で inject して表示しているのに、祖先で currentUser を書き換えても表示が変わりません。原因と対処として正しいものはどれですか？
    choices:
      - inject は直接の子でしか使えないので、間にあるコンポーネントで props として受け渡す
      - .value を付けたため、その時点の文字列を provide している。ref そのもの（必要なら readonly で包んだもの）を provide すれば、子孫の表示も更新される
      - inject は onMounted の中で呼ばないと値を受け取れないので、呼び出す場所を onMounted に移す
      - provide した値は子孫で自動的に .value が外されるので、祖先で currentUser.value を書き換えても伝わらない。reactive に置き換える
    answerIndex: 1
    explanation: provide に currentUser.value を渡すと、その時点の文字列 '佐藤' を渡すだけになり、変更を追跡できません。ref そのものを provide すれば、子孫は同じ ref を受け取るので変更が反映されます。子孫に書き換えさせたくないときは readonly(currentUser) で包み、更新は祖先が用意した関数を通すようにします。inject は直接の子だけでなく、どの深さの子孫でも使えます。inject は onMounted の中ではなく、setup の中で同期的に呼びます。script の中で inject した ref は自動ではアンラップされないので、.value が外れて伝わらないという説明も誤りです。
  - id: frontend-vue-02-q5
    type: mcq
    prompt: 次の composable を、契約一覧ページと検索ダイアログの2つのコンポーネントで呼び出しました。`export function useContractFilter() { const keyword = ref(''); return { keyword } }` 一方のコンポーネントで keyword を書き換えたとき、もう一方はどうなりますか？
    choices:
      - 変わらない。composable は呼び出すたびに関数の中の ref を新しく作るので、2つのコンポーネントは別々の keyword を持つ
      - 同じ関数なので keyword は1つにまとめられ、もう一方の keyword も書き換わる
      - 同じ composable を2つのコンポーネントで呼ぶとエラーになる
      - Vue が composable の戻り値を関数名ごとにキャッシュするので、2回目の呼び出しは1回目と同じ keyword を返す
    answerIndex: 0
    explanation: composable はただの関数で、呼び出すたびに中の ref を新しく作ります。そのため、呼び出したコンポーネントごとに独立した状態を持ちます。Vue が関数名でキャッシュしたり、同じ関数の呼び出しで状態をまとめたりすることはありません。複数のコンポーネントで呼んでもエラーにはなりません。状態を共有したいときは、ref を関数の外（モジュールのトップレベル）に置くか、状態管理のライブラリを使います。ただし SSR ではモジュールのトップレベルの状態がリクエストをまたいで共有されてしまうので、Nuxt では専用の仕組みを使います。
  - id: frontend-vue-02-q6
    type: mcq
    prompt: 絞り込みの composable を `useFilteredContracts(contracts.value, keyword.value)` と呼び出しました。中では引数の配列と文字列で computed を作っています。検索語を入力しても一覧が絞り込まれないとき、原因と対処として正しいものはどれですか？
    choices:
      - composable の中の computed は初回しか計算しないので、検索語が変わるたびに watch の中で composable を呼び直す
      - composable の戻り値を reactive で包めば、引数の変更も追跡されるようになる
      - .value を付けて渡したため、その時点の値しか渡っていない。ref やゲッター関数をそのまま渡し、composable の中では computed の中で toValue() を使って読む
      - 入力のたびに nextTick を呼べば、computed が再計算される
    answerIndex: 2
    explanation: 引数に .value を付けると、文字列の keyword.value は呼び出した時点の値のコピーになるので、composable の中からは検索語の変更を追跡できません（配列の contracts.value も ref との結びつきが切れ、配列ごと置き換えたときに追従できなくなります）。ref やゲッター関数（() => keyword.value など）をそのまま渡し、composable の中では computed や watchEffect の中で toValue() を使って読むと、依存として追跡され、変更のたびに再計算されます。computed は依存が変われば再計算されるので、watch の中で composable を呼び直す必要はありません。呼び直すと、そのたびに新しい状態や監視が作られてしまいます。戻り値を reactive で包んでも、引数が値として渡っている問題は直りません。nextTick は DOM の更新を待つもので、追跡されていない値を再計算させる仕組みではありません。
  - id: frontend-vue-02-q7
    type: mcq
    prompt: composable の戻り値の形として、Vue の公式ドキュメントが勧めているものはどれですか？
    choices:
      - "`return reactive({ keyword, filtered })` のように reactive にまとめて返す。呼び出し側は `const { keyword, filtered } = useContractFilter()` と分割代入しても反応し続ける"
      - 戻り値は ref の .value を取り出したただの値にする。呼び出し側で .value を書かずに済む
      - composable は値を返さず、必要な状態を provide し、使う側が inject で受け取る
      - "`return { keyword, filtered }` のように ref（computed を含む）を並べたただのオブジェクトで返す。呼び出し側で分割代入しても、それぞれの ref との結びつきが保たれる"
    answerIndex: 3
    explanation: 公式ドキュメントは、composable から ref を並べたただのオブジェクト（リアクティブではないオブジェクト）を返すことを勧めています。呼び出し側で分割代入しても、取り出したものはそれぞれ ref なので、結びつきが保たれます。reactive にまとめて返すと、分割代入した時点でその時の値がコピーされ、リアクティビティが失われます（前のレッスンの reactive の分割代入と同じ落とし穴です）。.value を取り出した値を返すと、呼び出した時点の値しか渡らず、変更を追跡できません。provide / inject は祖先から子孫へ値を届ける仕組みで、composable の戻り値の代わりにするものではありません。
---

# Vue 3 のコンポーネント設計（props・emits・v-model・slots・provide/inject）と composables

画面が大きくなると、1つのコンポーネントに全部を書くのは難しくなります。Vue 3 では、画面を **コンポーネント** に分けて props とイベントでつなぎ、画面をまたいで使い回したいロジックは **composable** という関数に切り出します。この教材では、React のコンポーネント設計と比べながら、それぞれの役割と落とし穴を整理します。リアクティビティ（ref・reactive・computed・watch）は前のレッスン「Vue 3 のリアクティビティ」を前提にしています。

## React と Vue の対応表

役割はほぼ同じで、書き方と仕組みが違います。

| 役割 | React | Vue 3 |
| --- | --- | --- |
| 親から子へ値を渡す | props | props（`defineProps`） |
| 子から親へ知らせる | コールバックの props（`onSelect` など） | イベント（`defineEmits` と `emit`） |
| 入力欄の値を親と同期する | 制御コンポーネント（`value` と `onChange`） | `v-model`（`defineModel`） |
| 子の中に親の表示を差し込む | `children`、render props | スロット、スコープ付きスロット |
| 深い子孫へ値を届ける | Context | `provide` / `inject` |
| 状態を持つロジックの再利用 | カスタムフック | composable |

## props とイベントで一方向にデータを流す

`<script setup>` では、`defineProps` で受け取る props を、`defineEmits` で発行するイベントを宣言します。どちらもコンパイラが処理するマクロなので、import は要りません。

```vue
<!-- ContractRow.vue -->
<script setup lang="ts">
const props = defineProps<{
  id: string
  title: string
  status: string
}>()

const emit = defineEmits<{
  requestReview: [id: string]
}>()
</script>

<template>
  <tr>
    <td>{{ title }}</td>
    <td>{{ status }}</td>
    <td><button @click="emit('requestReview', props.id)">審査に回す</button></td>
  </tr>
</template>
```

```vue
<!-- 親: 状態を持ち、イベントを受けて自分で書き換える -->
<ContractRow
  v-for="c in contracts"
  :key="c.id"
  :id="c.id"
  :title="c.title"
  :status="c.status"
  @request-review="moveToReview"
/>
```

データは **親から子へは props、子から親へはイベント** の一方向に流れます。子が値を変えたいときは、自分で書き換えずにイベントで親に頼みます。親が状態を書き換えると、新しい値が props として子に戻ってきます。

```ts bad
// 子で props に代入しても親の状態は変わらない（開発時は警告が出る）
props.status = '審査中'
```

```ts good
// 親に頼み、親が自分の状態を書き換える
emit('requestReview', props.id)
```

> [!WARNING]
> props にオブジェクトや配列を渡すと、子から `props.contract.title = ...` のように中身を書き換えることができてしまいます。Vue はこれを止められませんが、親の状態が見えないところで変わり、不具合の原因になります。中身の変更もイベントで親に頼みます。

props の値を初期値として使い、その後は子の中だけで変えたいときは、`const draft = ref(props.title)` のように写します。このときの `draft` は親と同期しない別の状態です。親の変更にも追従させたいなら、写さずに computed で派生させます。

> [!NOTE]
> Vue 3.5 以降の `<script setup>` では、`const { title } = defineProps<...>()` と分割代入しても、コンパイラが `props.title` に書き換えるのでリアクティビティが保たれます。ただし、分割代入した値を watch や composable に渡すときは `() => title` のようにゲッター関数で包みます。watch にそのまま渡すとコンパイルエラーになり、composable にそのまま渡すとその時点の値しか渡りません。

## v-model は props とイベントの省略形

React では、入力欄の値を親で持つときに `value` と `onChange` を両方渡します（制御コンポーネント）。Vue のコンポーネントに付ける `v-model` は、この組み合わせを1つにまとめた省略形です。

```vue
<!-- 親 -->
<ContractTitleInput v-model="title" />

<!-- 上の1行は、次のように展開される -->
<ContractTitleInput :modelValue="title" @update:modelValue="(v) => (title = v)" />
```

子の側では、Vue 3.4 以降の `defineModel` を使うと、この props とイベントの宣言をまとめて書けます。

```vue
<!-- ContractTitleInput.vue -->
<script setup lang="ts">
const model = defineModel<string>({ required: true })
</script>

<template>
  <input v-model="model" placeholder="契約名" />
</template>
```

`defineModel` が返す ref の `.value` に代入すると、`update:modelValue` が発行され、親が自分の `title` を書き換えます。親の ref オブジェクトそのものが渡されるのではなく、書き換えるのはあくまで親なので、一方向のデータの流れは保たれています。

1つのコンポーネントに複数の値を同期したいときは、`v-model:title="title"` と `v-model:amount="amount"` のように名前を付け、子では `defineModel('title')`、`defineModel('amount')` と受け取ります。

## スロットで表示を差し込む

スロットは、子コンポーネントの中に親が書いた表示を差し込む仕組みです。React の `children` にあたります。名前を付けると、複数の場所に差し込めます。

```vue
<!-- ContractCard.vue -->
<template>
  <section class="card">
    <header><slot name="header" /></header>
    <slot />
  </section>
</template>
```

```vue
<!-- 親 -->
<ContractCard>
  <template #header>業務委託契約</template>
  <p>契約期間: 2027年4月1日〜2028年3月31日</p>
</ContractCard>
```

親のテンプレートは親のスコープでコンパイルされるので、子の中にある変数（たとえば子の `v-for` の変数）を直接は参照できません。子が持つデータを使って親に表示を決めてもらうときは、**スコープ付きスロット** でスロットに値を渡します。React の render props にあたる使い方です。

```vue
<!-- ContractTable.vue（contracts は props で受け取る。script は省略） -->
<template>
  <table>
    <tbody>
      <tr v-for="contract in contracts" :key="contract.id">
        <td>{{ contract.title }}</td>
        <td>
          <!-- スロットに contract を渡す。差し込まれなければ既定の表示を使う -->
          <slot name="status" :contract="contract">{{ contract.status }}</slot>
        </td>
      </tr>
    </tbody>
  </table>
</template>
```

```vue
<!-- 親: スロットに渡された値を受け取って表示を決める -->
<ContractTable :contracts="contracts">
  <template #status="{ contract }">
    <StatusBadge :status="contract.status" />
  </template>
</ContractTable>
```

`<slot>` の中に書いた内容は、親が何も差し込まなかったときの既定の表示になります。

## provide / inject で深い子孫へ値を届ける

ログイン中のユーザーやテーマのように、多くの子孫が使う値を props で何階層も受け渡すのは手間です（props のバケツリレー）。`provide` と `inject` を使うと、祖先から子孫へ、間のコンポーネントを通さずに値を届けられます。React の Context にあたります。

```ts
// keys.ts: 型付きのキーを1か所で定義する
import type { InjectionKey, Ref } from 'vue'

export const currentUserKey = Symbol() as InjectionKey<Readonly<Ref<string>>>
```

ここからのコード片では、`ref`・`provide`・`inject`・`readonly` と `currentUserKey` の import は省略します。

```ts
// 祖先の <script setup>
const currentUser = ref('佐藤')
provide(currentUserKey, readonly(currentUser))
```

```ts
// 子孫の <script setup>（深さは問わない）
const currentUser = inject(currentUserKey)
```

- 変更を子孫に伝えたいときは、`.value` を付けずに ref そのものを provide します。`currentUser.value` を渡すと、その時点の文字列を渡すだけになります。
- 子孫に書き換えさせたくないときは `readonly` で包みます。更新が必要なら、祖先で更新用の関数を用意して一緒に provide し、状態の変更は祖先に集めます。
- `inject` は setup の中で同期的に呼びます。script の中で inject した ref は自動でアンラップされないので、`.value` で読みます。
- 祖先が provide していない場合に備えて、`inject` の戻り値の型は `undefined` を含みます。第2引数で既定値を渡すか、見つからなければ例外にして、`undefined` のまま使わないようにします。

> [!TIP]
> provide / inject はどこからでも値を受け取れて便利ですが、使いすぎると「この値はどこから来たのか」がコードから読み取りにくくなります。直接の親子なら props とイベントで済ませ、広い範囲で共有する少数の値に絞って使います。

## composable で状態を持つロジックを切り出す

composable は、Composition API（ref・computed・watch など）を使って、状態を持つロジックをまとめた関数です。React のカスタムフックにあたり、名前は `use` で始めるのが慣習です。

```ts
// composables/useContractFilter.ts（Contract は契約の型として定義済みとする）
import { computed, ref, toValue, type MaybeRefOrGetter } from 'vue'

export function useContractFilter(contracts: MaybeRefOrGetter<Contract[]>) {
  const keyword = ref('')
  const status = ref<string | null>(null)

  const filtered = computed(() =>
    toValue(contracts).filter(
      (c) =>
        c.title.includes(keyword.value) &&
        (status.value === null || c.status === status.value),
    ),
  )

  // ref を並べたただのオブジェクトで返す
  return { keyword, status, filtered }
}
```

```ts
// 使う側の <script setup>
const { keyword, status, filtered } = useContractFilter(contracts)
```

書くときは、次の4点を押さえます。

- **呼び出すたびに状態は別々になります。** 関数の中で作った ref は呼び出しごとに新しく作られるので、2つのコンポーネントで呼べば、それぞれ独立した `keyword` を持ちます。共有したいときは、状態管理のライブラリなど、共有のための仕組みを使います。
- **引数は ref やゲッター関数のまま受け取ります。** 呼び出し側が `keyword.value` のような文字列や数値を渡すと、その時点の値のコピーになり、変更を追跡できません。`contracts.value` のような配列を渡すと ref との結びつきが切れ、`contracts.value = 新しい配列` と置き換えたとき（API から取り直したときなど）に追従できません。引数の型を `MaybeRefOrGetter` にし、computed や watchEffect の中で `toValue()` で読むと、ref・ゲッター関数・ただの値のどれを渡されても動き、ref やゲッター関数なら変更も追跡されます。
- **戻り値は ref を並べたただのオブジェクトにします。** 呼び出し側で分割代入しても、取り出したものはそれぞれ ref なので結びつきが保たれます。`reactive` にまとめて返すと、分割代入した時点でリアクティビティが失われます。
- **setup の中で同期的に呼びます。** composable の中で `onMounted` などのライフサイクルフックや `inject` を使うと、呼び出した時点のコンポーネントに結びつきます。イベントハンドラや `setTimeout` の中で呼ぶと、結びつく先がなく正しく動きません。

```ts bad
// .value を付けると ref との結びつきが切れ、配列を置き換えたときに追従できない
const { filtered } = useContractFilter(contracts.value)
```

```ts good
// ref（またはゲッター関数）のまま渡す
const { filtered } = useContractFilter(contracts)
const { filtered: activeOnly } = useContractFilter(() =>
  contracts.value.filter((c) => c.status !== '終了'),
)
```

React のカスタムフックはレンダーのたびに呼ばれるので、条件分岐の中で呼ばないといった呼び出し順の決まりがあります。Vue の composable は setup の中で1回だけ呼ばれるので、そうした決まりはありません。そのかわり、引数と戻り値で ref を受け渡し、リアクティビティを途切れさせないことが大切です。

> [!NOTE]
> 関数の外（モジュールのトップレベル）に ref を置くと、すべての呼び出しで同じ状態を共有できます。ただし、サーバーサイドレンダリング（SSR）ではモジュールのトップレベルの状態がリクエストをまたいで共有され、別のユーザーのデータが混ざる原因になります。Nuxt でページをまたいで状態を共有するときは、Nuxt が用意している仕組みや状態管理のライブラリを使います（後続のレッスンで扱います）。

## まとめ

- データは親から子へ props、子から親へイベントの一方向に流す。子は props を書き換えず、イベントで親に頼む。
- コンポーネントの `v-model` は `modelValue` と `update:modelValue` の省略形。子では `defineModel` で受け取る。
- スロットは親の表示を子に差し込む仕組み。子のデータを使って表示を決めてもらうときはスコープ付きスロットにする。
- provide / inject は深い子孫へ値を届ける。ref そのものを provide し、変更は祖先に集める。使いすぎない。
- composable は状態を持つロジックの再利用。呼び出しごとに状態は別々で、引数は ref やゲッター関数のまま受け取り、戻り値は ref を並べたただのオブジェクトにする。

## 手を動かす課題

前のレッスンの課題で作った契約管理アプリの一覧画面を、コンポーネントと composable に分けます。コードはこのリポジトリではなく、自分の作業用リポジトリに置きます。

1. 一覧の表を `ContractTable` コンポーネントに切り出します。契約の配列を props で受け取り、行をクリックしたら契約の ID をイベントで親に知らせます。ステータス列は、スコープ付きスロットで親から表示を差し替えられるようにします。
2. 選んだ契約を表示する `ContractDetail` コンポーネントを作り、契約を props で受け取って表示します。
3. 契約を追加・編集する `ContractForm` コンポーネントを作り、契約名や取引先の入力欄を `defineModel` で親と同期します。保存ボタンではイベントを発行し、配列への追加や更新は親で行います。
4. 検索語とステータスの絞り込みを `useContractFilter` という composable に切り出し、一覧ページから呼び出します。
5. 任意：時間があれば、次のレッスンで扱う Nuxt のデータ取得に先に進み、静的データを server routes のモック API に置き換えて `useFetch` で取得してみます。

完了の目安は次のとおりです。

- 一覧・詳細・フォームが別々のコンポーネントになり、子が props を直接書き換えていない。
- 絞り込みのロジックが composable にまとまり、ページのコンポーネントは呼び出して結果を表示するだけになっている。
- composable の引数に `.value` を付けずに ref を渡している理由と、戻り値を ref のまま返す理由を自分の言葉で説明できる。
