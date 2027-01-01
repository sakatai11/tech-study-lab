---
domain: frontend
topic: nuxt
lessonId: frontend-nuxt-02
title: Pinia での状態管理とコンポーネントのテスト・Storybook
estimatedMinutes: 40
publishedAt: "2027-01-01"
questions:
  - id: frontend-nuxt-02-q1
    type: mcq
    prompt: 契約管理のアプリで、(ア) 契約の行コンポーネントが表示する契約名、(イ) 一覧・検索ダイアログ・ヘッダーの3か所で読み書きし、「条件をクリア」などの操作も持つ絞り込み条件、の2つの置き場所を決めます。組み合わせとして最も適切なものはどれですか？
    choices:
      - どちらも Pinia のストアに置く。状態はすべてストアに集めるほど、データの流れが追いやすくなる
      - (ア) は useState、(イ) は composable の中で作る ref。composable は同じ名前で呼べば、どこからでも同じ ref を返す
      - (ア) は親から props で渡し、(イ) は Pinia のストアに置く。離れた画面で共有し、変更の処理もまとめたい状態だけをストアに入れる
      - (ア) は親から props で渡し、(イ) はモジュールのトップレベルに置いた ref にする。SSR でもリクエストごとに別の ref が作られる
    answerIndex: 2
    explanation: 状態は、必要な範囲のうちいちばん狭い場所に置くのが基本です。行が表示する契約名は親が持つデータなので props で渡せば足ります。離れた複数の画面で共有し、クリアなどの操作も一緒に持つ絞り込み条件は、状態と操作をまとめられる Pinia のストアが向いています。何でもストアに入れると、どのコンポーネントからでも書き換えられる状態が増え、かえって流れを追いにくくなります。composable の中で作る ref は呼び出すたびに新しくなるので、3か所で共有できません。モジュールのトップレベルの ref は、サーバーではすべてのリクエストで共有され、別のユーザーの状態が混ざるおそれがあります。
  - id: frontend-nuxt-02-q2
    type: mcq
    prompt: "setup store の useContractFilterStore は、keyword（ref、初期値は空文字）・hasFilter（computed、keyword が空でなければ true）・setKeyword（keyword を書き換える action）を返します。`const store = useContractFilterStore(); const { keyword, setKeyword } = store; const { hasFilter } = storeToRefs(store); setKeyword('業務')` を実行した直後の値として正しいものはどれですか？"
    choices:
      - keyword は '業務'、hasFilter.value は true。ストアは reactive なので、どの取り出し方でも最新の値を追う
      - keyword は空文字のまま、hasFilter.value は true。ストアから直接取り出した keyword は、その時点の値のコピーになっている
      - keyword は空文字のまま、hasFilter.value は false。action も分割代入するとストアとの結びつきが切れ、ストアの状態は変わらない
      - setKeyword の呼び出しでエラーになる。action は storeToRefs で取り出さないと使えない
    answerIndex: 1
    explanation: ストアは reactive で包まれたオブジェクトなので、プロパティを読むと ref が外れた値が返ります。分割代入した keyword は、取り出した時点の空文字のコピーで、その後の変更を追いません。storeToRefs は状態と getter をそれぞれ ref として取り出すので、hasFilter.value は最新の true になります。action はストアに結び付いたただの関数なので、直接分割代入して呼んでもストアの状態を書き換えます。storeToRefs は action を含まないので、action を storeToRefs から取り出そうとすると undefined になります。
  - id: frontend-nuxt-02-q3
    type: mcq
    prompt: Nuxt 4 のページの script setup で、契約の一覧を表示しようとしています。Pinia との分担を踏まえた実装として最も適切なものはどれですか？
    choices:
      - 'ストアに「$fetch で一覧を取得して状態に入れる」action を作り、script setup で `await store.load()` と書く。ストアの状態はペイロードで引き継がれるので、クライアントではリクエストは送られない'
      - ストアのファイルのトップレベルで $fetch を実行し、結果を ref に入れて export する。1回だけ実行されるので、いちばん効率がよい
      - 一覧は useFetch で取り、同じ内容を watch でストアにも写しておく。両方に同じデータを持たせると、どちらから読んでも安全になる
      - 一覧は useFetch で取り、絞り込み条件のような画面の状態をストアに置く。表示する一覧は、2つを組み合わせた computed で作る
    answerIndex: 3
    explanation: サーバーから取るデータは useFetch に任せると、ペイロードでの引き継ぎ、読み込み中やエラーの状態、key による共有まで面倒を見てくれます。ストアには、クライアント側で作られて複数の画面で共有する状態を置き、表示用の一覧は computed で組み合わせます。ストアの状態がペイロードで引き継がれるのは本当ですが、script setup はハイドレーションでもう一度実行されるので、`await store.load()` と書いただけでは中の $fetch がクライアントでも送られます。action で取得したいときは callOnce で包みます。ファイルのトップレベルに置いた ref は、サーバーですべてのリクエストに共有されてしまいます。同じデータを2か所に持つと、片方だけが更新されて食い違う原因になります。
  - id: frontend-nuxt-02-q4
    type: mcq
    prompt: 契約の登録機能で、次の3つを確かめます。(1) 絞り込み条件のストアで、clear を呼ぶとすべての条件が初期値に戻る。(2) 契約フォームで、契約名が空のまま送信するとエラーが表示され、save イベントは発行されない。(3) ログインして契約を登録し、一覧に表示されるまでの流れが、本物のサーバーとブラウザで通る。テストの種類の割り当てとして最も適切なものはどれですか？
    choices:
      - (1) は単体テスト、(2) はコンポーネントテスト、(3) は E2E テスト
      - 3つとも E2E テスト。実際の画面で確かめられるなら、単体テストやコンポーネントテストを書く意味はない
      - (1) はコンポーネントテスト、(2) は E2E テスト、(3) は単体テスト
      - 3つともコンポーネントテスト。サーバーの応答をモックすれば、(3) の本物のサーバーとのつながりも確かめられる
    answerIndex: 0
    explanation: ストアの action は画面がなくても動くロジックなので、単体テストで速く細かく確かめられます。フォームの入力に対する表示とイベントは、コンポーネントを1つ描画すれば確かめられます。複数の画面とサーバーをまたぐ流れは、本物のブラウザとサーバーを動かす E2E テストの役割です。すべてを E2E にすると、遅くなるうえ、失敗したときにどこが原因かを絞り込みにくくなります。E2E は重要な流れに絞り、細かな条件の組み合わせは下の層で確かめます。逆に、サーバーの応答をモックしたテストでは、本物のサーバーとつながるかどうかは分かりません。
  - id: frontend-nuxt-02-q5
    type: mcq
    prompt: "契約フォーム ContractForm は、契約名が空のまま送信されると error という ref にメッセージを入れ、テンプレートの `<p v-if=\"error\" role=\"alert\">` に表示します。`it('空なら表示', () => { const wrapper = mount(ContractForm); wrapper.find('form').trigger('submit'); expect(wrapper.find('[role=\"alert\"]').exists()).toBe(true) })` というテストが失敗しました。コンポーネントは正しく動いています。原因と直し方として正しいものはどれですか？"
    choices:
      - trigger はフォームの submit に対応していない。wrapper.vm の onSubmit を直接呼ぶように書き換える
      - mount は子要素を描画しないので、p 要素は見つからない。shallowMount に書き換える
      - DOM の更新は状態の変更のあとに非同期で行われるのに、それを待たずに確かめている。テストを async にして、trigger の前に await を付ける
      - Vitest では要素の有無を exists で確かめられない。wrapper.emitted('alert') で確かめる
    answerIndex: 2
    explanation: Vue は状態の変更をすぐには DOM に反映せず、まとめて次のタイミングで更新します。trigger を呼んだ直後は、error は変わっていても p 要素はまだ描画されていません。trigger と setValue は DOM の更新を待つ Promise（nextTick）を返すので、await を付ければ更新後の画面を確かめられます。trigger は submit も発火できます。wrapper.vm の関数を直接呼ぶと、フォームの送信と関数がつながっているかを確かめられなくなります。mount は子まで描画するもので、子コンポーネントをスタブに置き換えるのが shallowMount です。exists は Vue Test Utils の機能で Vitest でも使えます。emitted はコンポーネントが発行したイベントの記録なので、表示の確認には使えません。
  - id: frontend-nuxt-02-q6
    type: mcq
    prompt: "契約一覧のコンポーネント ContractList は、script setup の中で `await useFetch('/api/contracts')` を使っています。このコンポーネントが一覧を表示することを、サーバーを立てずに確かめるテストとして最も適切なものはどれですか？"
    choices:
      - Vue Test Utils の mount で描画する。Nuxt の環境でなくても、useFetch は自動インポートされるので、そのまま動く
      - Nuxt の環境で、registerEndpoint で /api/contracts の応答を用意し、await mountSuspended(ContractList) で描画して、表示された行を確かめる
      - Nuxt の環境で Vue Test Utils の mount を使い、描画の直後に行を確かめる。async な setup の完了は mount が待ってくれる
      - mockNuxtImport を各テストの it の中で呼び、テストごとに useFetch を別の実装へ差し替える。呼んだテストの中でだけ有効になる
    answerIndex: 1
    explanation: mountSuspended は、Nuxt のアプリの文脈の中でコンポーネントを描画し、async な setup が終わるまで待ちます。registerEndpoint でテスト用の応答を用意すれば、useFetch を本物のまま動かして、取得から表示までを確かめられます。自動インポートは Nuxt のビルドの仕組みなので、Nuxt の環境でない単体テストでは useFetch は定義されていません。Nuxt の環境でも、ただの mount は Suspense で包まないので、async な setup を持つコンポーネントは描画されません。mockNuxtImport は vi.mock に変換されてファイルの先頭へ移されるので、1つのファイルで同じ名前に使えるのは1回だけで、テストの中だけで有効にすることはできません。
  - id: frontend-nuxt-02-q7
    type: mcq
    prompt: "「条件をクリア」ボタンは、押すとストアの clear（keyword を空文字に戻す action）を呼びます。テストで `createTestingPinia({ createSpy: vi.fn, initialState: { contractFilter: { keyword: '業務' } } })` を使って描画し、ボタンを押しました。このあとの結果として正しいものはどれですか？（store は同じテスト内で取得した useContractFilterStore()）"
    choices:
      - store.clear は1回呼ばれたと記録され、store.keyword は空文字になる。action は監視されるだけで、中身は必ず実行される
      - store.clear の呼び出しは記録されず、store.keyword だけが空文字になる。記録するには vi.spyOn を別に呼ぶ必要がある
      - initialState を渡したストアは読み取り専用になるので、ボタンを押した時点でエラーになる
      - store.clear は1回呼ばれたと記録されるが、store.keyword は '業務' のまま。中身も実行したければ stubActions に false を指定する
    answerIndex: 3
    explanation: createTestingPinia は既定で action をスタブ（中身のない関数）に置き換え、呼び出しだけを記録します。そのため toHaveBeenCalledTimes(1) は成功しますが、clear の中身は実行されず、keyword は '業務' のままです。コンポーネントのテストでは「正しい action を呼んだか」までを確かめ、action の中身はストアの単体テストで確かめる、という分け方に向いた既定値です。画面の変化まで確かめたいときは stubActions に false を指定します。その場合も呼び出しは記録されます。initialState は状態の初期値を決めるだけで、読み取り専用にはなりません。createSpy は、Vitest で globals を有効にしていないときに、記録に使う関数を渡すための指定です。
  - id: frontend-nuxt-02-q8
    type: mcq
    prompt: "`defineModel<string>()` を使う入力コンポーネントのストーリーを、args に `modelValue: '業務委託契約'` だけを渡して作りました。入力した文字が、親の画面に反映される様子まで見せるストーリーにするには、どうするのが適切ですか？"
    choices:
      - render の中で ref を作り、テンプレートでコンポーネントに v-model でつなぐ。ストーリーが、状態を持つ親の役割を引き受ける
      - 何もしなくてよい。コンポーネントが update:modelValue を発行すると、Storybook が args の modelValue を自動で書き換える
      - args に v-model という名前のキーを作り、初期値を渡す。Storybook がこれを v-model として展開する
      - コンポーネント側を、props を受け取らずに内部の ref だけで動くように書き換える。Storybook では v-model を使うコンポーネントを表示できない
    answerIndex: 0
    explanation: v-model は、modelValue という props と update:modelValue というイベントの組み合わせで、値を書き換えるのは親の役目です。args で渡せるのは props とイベントの受け手なので、args だけのストーリーには値を書き戻す親がいません。render の中で ref を作って v-model でつなげば、ストーリーが親の役割を果たし、入力が反映される様子を見せられます。Storybook は update:modelValue を受けて args を書き換えてはくれません。v-model はテンプレートの構文なので、args のキーにしても展開されません。表示のためにコンポーネントの設計を変える必要もありません。
  - id: frontend-nuxt-02-q9
    type: mcq
    prompt: CSF 3 で書いた多数のストーリーがある Nuxt のプロジェクトで、Storybook 11 を使います。CSF 3 と CSF 4 についての説明として正しいものはどれですか？
    choices:
      - Storybook 11 では CSF 3 のストーリーは読み込まれないので、上げる前にすべて CSF 4 に書き換える必要がある
      - CSF 4 は、definePreview で作った preview から preview.meta、meta.story の順に組み立て、型が引き継がれる。CSF 3 のストーリーも引き続き動くので、少しずつ移せる
      - CSF 4 では、meta を default export し、各ストーリーに StoryObj 型を付ける。CSF 3 との違いは、ファイルの拡張子だけである
      - CSF 4 の definePreview は、どのフレームワークでも storybook/test から読み込む。Nuxt 専用の読み込み元はない
    answerIndex: 1
    explanation: CSF 4 は、definePreview、preview.meta、meta.story の順に、前の関数の戻り値から次を作る書き方です。型が順に引き継がれるので、Meta や StoryObj を自分で付けなくても args が型チェックされます。Storybook 11 でも CSF 3 のストーリーは動くので、一度に書き換える必要はなく、変換用のコマンド（csf-factories の automigrate）も用意されています。meta を default export して StoryObj を付けるのは CSF 3 の書き方です。definePreview は使っているフレームワークのパッケージから読み込み、Nuxt では @storybook-vue/nuxt です。storybook/test は expect や fn などのテスト用の道具を読み込む場所です。
---

# Pinia での状態管理とコンポーネントのテスト・Storybook

前のレッスンでは、Nuxt の `useState` で小さな状態を共有しました。アプリが大きくなると、状態だけでなく「状態をどう変えるか」もまとめたくなります。そして、コンポーネントが増えるほど、変更で何かを壊していないかを手で確かめるのは難しくなります。

このレッスンでは、状態をまとめる **Pinia**、動きを確かめる **Vitest と Vue Test Utils**、コンポーネントを1つずつ表示して確かめる **Storybook** を、契約管理の画面を例に整理します。Vue 3 の2つのレッスン（リアクティビティ、コンポーネント設計と composables）と、前のレッスン「Nuxt 4 の基本機能とデータ取得」を前提にします。

> [!NOTE]
> 内容は Nuxt 4.7、Pinia 4.1、`@pinia/nuxt` 1.0、Vitest 5.1、Vue Test Utils 2.6、`@nuxt/test-utils` 4.5、Storybook 11.1 で確かめています。既定値は版によって変わるので、手元の版が違うときは公式ドキュメントも確認してください。

## 状態の置き場所: props・composable・useState・Pinia

Pinia を学ぶ前に、「そもそもストアに入れるべき状態か」を判断できるようにします。候補は4つあります。

| 置き場所 | 共有される範囲 | 向いている状態の例 |
| --- | --- | --- |
| コンポーネントの `ref` と props | そのコンポーネントと子 | 入力中の文字、ダイアログの開閉、行に表示する契約名 |
| composable の中の `ref` | 呼び出したコンポーネントごとに別々 | 使い回したい「ロジック」。状態は共有しない |
| `useState` | アプリ全体（リクエストごと） | ログイン中のユーザー名のような、単純な値 |
| Pinia のストア | アプリ全体（リクエストごと） | 複数の画面で使う絞り込み条件のように、操作も一緒に持つ状態 |

基本は、**必要な範囲のうち、いちばん狭い場所に置く**ことです。まずコンポーネントの中に置き、兄弟で必要になったら親へ移し、離れた画面でも必要になったら `useState` や Pinia を考えます。

`useState` と Pinia は、どちらも SSR で安全にアプリ全体の状態を共有できます。違いは、まとめられるものの量です。`useState` が共有するのは値だけですが、Pinia のストアは、状態・そこから計算する値（getter）・状態を変える処理（action）を1つにまとめます。「条件をクリア」のような操作が増えてきたら、Pinia に移す頃合いです。Vue DevTools で状態を追えるのも利点です。

> [!WARNING]
> 何でもストアに入れると、どこからでも書き換えられる状態が増え、変更の原因を追いにくくなります。1つの画面でしか使わない状態は、コンポーネントに残しておきます。

## Pinia のストア: 2つの書き方と storeToRefs

ストアは `defineStore` で定義します。第1引数はストアの ID で、アプリの中で重複しない名前にします。書き方は2つあります。

### setup store

`<script setup>` と同じ感覚で書けるのが setup store です。

```ts
// app/stores/contractFilter.ts
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export const useContractFilterStore = defineStore('contractFilter', () => {
  const keyword = ref('')
  const status = ref<'all' | '審査中' | '締結済み'>('all')

  const hasFilter = computed(() => keyword.value !== '' || status.value !== 'all')

  function clear() {
    keyword.value = ''
    status.value = 'all'
  }

  return { keyword, status, hasFilter, clear }
})
```

`ref` が状態、`computed` が getter、関数が action になります。

### option store

同じストアを、オブジェクトで書くのが option store です。

```ts
export const useContractFilterStore = defineStore('contractFilter', {
  state: () => ({
    keyword: '',
    status: 'all' as 'all' | '審査中' | '締結済み',
  }),
  getters: {
    hasFilter: (state) => state.keyword !== '' || state.status !== 'all',
  },
  actions: {
    clear() {
      this.keyword = ''
      this.status = 'all'
    },
  },
})
```

| | setup store | option store |
| --- | --- | --- |
| 書き方 | Composition API と同じ | 状態・getter・action の置き場所が決まっている |
| composable や `watch` | 中で自由に使える | 使い方に制限がある |
| `$reset()` | 用意されていない。必要なら自分で書く | 状態を初期値に戻せる |

どちらを選んでも、使う側の書き方は同じです。Composition API に慣れていれば setup store が自然です。このレッスンでは setup store を使います。

> [!WARNING]
> setup store では、状態にした `ref` を**すべて return** します。返し忘れた `ref` は Pinia から状態として見えず、SSR でクライアントへ引き継がれず、DevTools にも出ません。

### storeToRefs が必要な理由

ストアは `reactive` で包まれたオブジェクトです。そのため `store.keyword` のように `.value` なしで読めます。そのかわり、分割代入すると、`reactive` のオブジェクトと同じ落とし穴があります。

```ts bad
const store = useContractFilterStore()
// keyword はこの時点の文字列のコピー。ストアが変わっても追わない
const { keyword, hasFilter } = store
```

```ts good
const store = useContractFilterStore()
// 状態と getter は、ref として取り出す
const { keyword, hasFilter } = storeToRefs(store)
// action はただの関数なので、そのまま取り出してよい
const { clear } = store
```

`storeToRefs` は、ストアの状態と getter だけを、それぞれ結びつきを保った ref にして返します。action は含まれません。取り出した `keyword` は ref なので、`<input v-model="keyword" />` のようにつなげば、ストアの状態がそのまま書き換わります。

分割代入をせず、テンプレートで `store.keyword` と書くなら `storeToRefs` は要りません。

## Nuxt と SSR での Pinia

### @pinia/nuxt が用意するもの

Nuxt では、`@pinia/nuxt` モジュールを使います。`npx nuxi@latest module add pinia` で追加すると、次のように設定されます。

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@pinia/nuxt'],
})
```

- `defineStore`・`storeToRefs`・`usePinia` などが自動インポートされます。
- **app/stores の直下**のファイルにあるストアも自動インポートされます。app/stores/contract/filter.ts のような入れ子のファイルは、既定では対象になりません。

入れ子のフォルダも対象にしたいときは、`storesDirs` を指定します。

```ts
export default defineNuxtConfig({
  modules: ['@pinia/nuxt'],
  pinia: {
    storesDirs: ['stores/**'],
  },
})
```

> [!WARNING]
> `@pinia/nuxt` 1.0.4 で確かめたところ、`storesDirs` のパスは app から解決されました。`app/stores/**` と書くと、app/app/stores を探すことになり、直下のストアも自動インポートされなくなります。公式の説明にはプロジェクトのルートからの相対パスと書かれている箇所もあるので、設定したあとに自動インポートが効いているかを確かめてください。

### ストアはリクエストごとに作られる

前のレッスンで見たように、モジュールのトップレベルに `ref` を置くと、サーバーではすべてのリクエストで共有されてしまいます。Pinia ではこの問題は起きません。`defineStore` が定義するのはストアの作り方だけで、状態の実体は **Pinia のインスタンス**が持ち、`@pinia/nuxt` がそれをリクエストごとに新しく作るからです。

1. サーバーがリクエストを受け、新しい Pinia を作る。
2. script setup で `useContractFilterStore()` を呼ぶと、その Pinia の中にストアができる。
3. 描画が終わると、ストアの状態が**ペイロード**に入り、HTML と一緒に送られる。
4. クライアントは、ペイロードの状態からストアを復元する。

> [!CAUTION]
> ストアの状態は HTML に含まれてブラウザへ送られます。秘密のトークンや、画面に出さない個人情報を、サーバーでストアに入れないでください。

`useContractFilterStore()` は、ファイルのトップレベルではなく、script setup や composable、action の中で呼びます。トップレベルで呼ぶと、どのリクエストの Pinia を使うのかが決まりません。

### useFetch との分担

「サーバーから取った一覧もストアに入れるべきか」は、よくある迷いどころです。目安は次のとおりです。

- **サーバーから取るデータ**は `useFetch` / `useAsyncData` に任せる。ペイロードでの引き継ぎ、読み込み中やエラーの状態、key による共有が最初から揃っています。
- **クライアント側で作られる状態**（絞り込み条件、選択中の行など）はストアに置く。

```vue
<!-- app/components/ContractList.vue -->
<script setup lang="ts">
type Contract = { id: number; title: string; status: string }

const filter = useContractFilterStore()
const { keyword } = storeToRefs(filter)

const { data: contracts } = await useFetch<Contract[]>('/api/contracts', {
  default: () => [],
})

// サーバーのデータと画面の状態を、computed で組み合わせる
const filtered = computed(() =>
  contracts.value.filter((c) => c.title.includes(keyword.value)),
)
</script>

<template>
  <input v-model="keyword" aria-label="契約名で絞り込む" />
  <ul>
    <li v-for="c in filtered" :key="c.id">{{ c.title }}</li>
  </ul>
</template>
```

取得したデータをストアでも持つと、同じデータが2か所にでき、片方だけが古くなります。

ストアの action で取得したい場合は、二重の取得に注意します。script setup はサーバーとクライアントの両方で動くので、action の中の `$fetch` も2回送られます。`callOnce` で包むと、サーバーで実行した処理をハイドレーションで繰り返しません。

```ts bad
// ハイドレーションでもう一度リクエストが送られる
await store.load()
```

```ts good
await callOnce('contracts', () => store.load())
```

`callOnce` は、既定では同じキーの処理を一度しか実行しません。画面を移動して戻ってきたときにも取り直したいなら、第3引数に `{ mode: 'navigation' }` を渡します。

## テストの全体像: 単体・コンポーネント・E2E

自動テストは、確かめる範囲で3つに分けられます。

| 種類 | 動かすもの | 契約管理での例 | 特徴 |
| --- | --- | --- | --- |
| 単体テスト | 関数・composable・ストア | `clear` を呼ぶと条件が初期値に戻る | 速い。失敗の原因が分かりやすい |
| コンポーネントテスト | 描画したコンポーネント | 契約名が空なら、エラーが出て保存されない | 利用者の操作に近い形で確かめられる |
| E2E テスト | 本物のブラウザとサーバー | ログインして契約を登録し、一覧に出る | 全体のつながりを確かめられるが、遅く、原因を絞りにくい |

細かな条件の組み合わせは下の2つで数多く確かめ、E2E は「これが動かないと困る」という流れに絞ります。E2E で3つの入力欄の組み合わせをすべて試すと、時間がかかるうえ、失敗しても原因がどこか分かりません。逆に、API の応答をモックしたコンポーネントテストがすべて通っていても、本物のサーバーとつながる保証はありません。役割が違うので、組み合わせて使います。E2E には Playwright などを使いますが、このレッスンでは扱いません。

### Vitest と Jest

単体テストとコンポーネントテストを動かす道具（テストランナー）には、**Vitest** を使います。React のプロジェクトでよく見る Jest と `describe`・`it`・`expect` の書き方はほぼ同じですが、次の違いがあります。

| | Jest | Vitest |
| --- | --- | --- |
| コードの変換 | Babel などを別に設定する | Vite の設定とプラグインを使う。アプリと同じ変換でテストできる |
| ES Modules | 対応は実験的 | 標準で使える |
| `describe`・`expect` など | 既定でグローバル | 既定では `vitest` から import する（`globals: true` でグローバルにできる） |
| モック | `jest.fn()`・`jest.mock()` | `vi.fn()`・`vi.mock()` |

Nuxt は既定で Vite を使うので、`.vue` ファイルの変換をそのまま活かせる Vitest が自然な選択です。

### Vitest 5 で変わった既定値

古い記事やプロジェクトを読むときは、Vitest 5 の次の変更に気を付けます。

- **`clearMocks` が既定で `true`**: モックの呼び出し履歴が、各テストの前に消えます（モックの実装は残ります）。前のテストの呼び出し回数が混ざらなくなった一方、`beforeAll` やファイルのトップレベルでの呼び出しを、あとのテストで数えることはできません。
- **`await` を忘れた非同期のアサーションは失敗**: `expect(promise).resolves.toBe(1)` に `await` を付け忘れると、テストが失敗します。以前は警告だけでした。
- **`vi.mock` はトップレベルだけ**: `vi.mock` はファイルの先頭へ移されて実行されます。`it` や `describe` の中に書くと、エラーになります。
- **インラインの `test.projects` がルートの設定を引き継ぐ**: 環境ごとにテストを分ける設定で、ルートのプラグインなどが既定で適用されます。引き継ぎたくないときは `extends: false` を指定します。

## Vue Test Utils と Vitest: 契約フォームを確かめる

Vue のコンポーネントをテストで描画する公式のライブラリが **Vue Test Utils** です。次の契約フォームを例にします。契約名が空ならエラーを表示し、入力されていれば `save` イベントを発行します。

```vue
<!-- app/components/ContractForm.vue -->
<script setup lang="ts">
import { ref } from 'vue'

const emit = defineEmits<{ save: [payload: { title: string }] }>()

const title = ref('')
const error = ref('')

function onSubmit() {
  if (title.value.trim() === '') {
    error.value = '契約名を入力してください'
    return
  }
  error.value = ''
  emit('save', { title: title.value })
}
</script>

<template>
  <form @submit.prevent="onSubmit">
    <label>契約名 <input v-model="title" name="title" /></label>
    <p v-if="error" role="alert">{{ error }}</p>
    <button type="submit">保存</button>
  </form>
</template>
```

```ts
// test/unit/ContractForm.spec.ts
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import ContractForm from '../../app/components/ContractForm.vue'

it('契約名を入力して送信すると、save を発行する', async () => {
  const wrapper = mount(ContractForm)

  await wrapper.find('input[name="title"]').setValue('業務委託契約')
  await wrapper.find('form').trigger('submit')

  expect(wrapper.emitted('save')).toEqual([[{ title: '業務委託契約' }]])
})

it('契約名が空なら、エラーを表示して save を発行しない', async () => {
  const wrapper = mount(ContractForm)

  await wrapper.find('form').trigger('submit')

  expect(wrapper.find('[role="alert"]').text()).toBe('契約名を入力してください')
  expect(wrapper.emitted('save')).toBeUndefined()
})
```

- **`mount`** は、コンポーネントを子まで含めて描画し、操作や確認に使う wrapper を返します。props は `mount(ContractRow, { props: { title: '業務委託契約' } })` のように渡します。
- **`setValue`** は入力欄に値を入れ、`v-model` が反応するイベントも発火します。**`trigger`** は `submit` や `click` などのイベントを発火します。
- **`emitted('save')`** は、発行されたイベントの記録です。「発行1回ごとの引数の配列」が並ぶので、1回だけ発行された結果は `[[{ title: '業務委託契約' }]]` と二重の配列になります。一度も発行されていなければ `undefined` です。

### await が必要な理由

Vue は、状態が変わってもすぐには DOM を書き換えず、変更をまとめて非同期で更新します。`setValue` と `trigger` は、その更新を待つための Promise を返します。

```ts bad
wrapper.find('form').trigger('submit')
// error は変わっているが、DOM はまだ更新されていないので失敗する
expect(wrapper.find('[role="alert"]').exists()).toBe(true)
```

```ts good
await wrapper.find('form').trigger('submit')
expect(wrapper.find('[role="alert"]').exists()).toBe(true)
```

`await` を付けて待てるのは、Vue の DOM の更新までです。コンポーネントの中で API を呼ぶなど、ほかの非同期処理もあるときは、Vue Test Utils の `flushPromises()` を `await` して、解決済みの Promise の処理を終わらせます。

> [!TIP]
> テストでは、`wrapper.vm` で内部の変数や関数に触るより、画面に出る文字と発行されるイベントを確かめます。内部の変数名を変えただけで壊れるテストは、リファクタリングの邪魔になります。

## Nuxt のテスト: Nuxt の環境で動かす

契約フォームは、`ref` を `vue` から import していて Nuxt の機能も使っていないので、Vue Test Utils だけで確かめられました。一方、`ContractList` は `useFetch` や自動インポートに頼っています。自動インポートは Nuxt のビルドの仕組みなので、ただの Vitest では `useContractFilterStore` も `useFetch` も定義されていません。しかも `ContractList` は async な setup を持つので、`mount` しただけではエラーも出ず、`Suspense` がないという警告とともに、何も描画されないまま終わります。

こうしたコンポーネントには、`@nuxt/test-utils` が用意する **Nuxt の環境**を使います。テストのファイルを置き場所で分け、環境を使い分けます。

```ts
// vitest.config.ts
import { defineVitestProject } from '@nuxt/test-utils/config'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      {
        plugins: [vue()],
        test: {
          name: 'unit',
          include: ['test/unit/*.spec.ts'],
          environment: 'happy-dom',
        },
      },
      await defineVitestProject({
        test: {
          name: 'nuxt',
          include: ['test/nuxt/*.spec.ts'],
          environment: 'nuxt',
        },
      }),
    ],
  },
})
```

Nuxt の環境は、テストの前に Nuxt のアプリを起動するぶん重くなります。Nuxt に頼らないものは、unit 側で確かめます。

### mountSuspended と registerEndpoint

```ts
// test/nuxt/ContractList.spec.ts
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { expect, it } from 'vitest'
import { ContractList } from '#components'

registerEndpoint('/api/contracts', () => [
  { id: 1, title: '業務委託契約', status: '締結済み' },
  { id: 2, title: '秘密保持契約', status: '審査中' },
])

it('契約名で絞り込める', async () => {
  const wrapper = await mountSuspended(ContractList)
  expect(wrapper.findAll('li')).toHaveLength(2)

  await wrapper.find('input').setValue('業務')
  expect(wrapper.findAll('li').map((li) => li.text())).toEqual(['業務委託契約'])
})
```

- **`mountSuspended`** は、`mount` を Nuxt 向けに包んだものです。Nuxt のアプリの文脈で描画し、`await useFetch` のような async な setup が終わるまで待ちます。ただの `mount` では、async な setup を持つコンポーネントは `Suspense` がないため描画されません。
- **`registerEndpoint`** は、テスト用の API の応答を用意します。`useFetch` は本物のまま動くので、URL の書き間違いや取得後の加工も含めて確かめられます。

### mockNuxtImport

自動インポートされる関数そのものを差し替えるのが `mockNuxtImport` です。ログイン中のユーザーのように、用意が面倒な前提を固定するときに使います。

```ts
import { mockNuxtImport } from '@nuxt/test-utils/runtime'

mockNuxtImport('useCurrentUser', () => () => ref('佐藤'))
```

`mockNuxtImport` は `vi.mock` に変換されてファイルの先頭へ移されるので、**1つのファイルで、同じ名前に対して1回だけ**使えます。テストごとに値を変えたいときは、`vi.hoisted` で作ったモック関数を返すようにし、各テストでその実装を変えます。

差し替える範囲は、できるだけ狭くします。`useFetch` をまるごと差し替えるより、`registerEndpoint` で応答だけを用意するほうが、本物に近いまま確かめられます。

### ストアのテストと createTestingPinia

ストアそのものは、コンポーネントなしで単体テストできます。テストごとに新しい Pinia を作り、前のテストの状態が残らないようにします。

```ts
// test/unit/contractFilter.spec.ts
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it } from 'vitest'
import { useContractFilterStore } from '../../app/stores/contractFilter'

beforeEach(() => {
  setActivePinia(createPinia())
})

it('clear で条件が初期値に戻る', () => {
  const store = useContractFilterStore()
  store.keyword = '業務'
  expect(store.hasFilter).toBe(true)

  store.clear()
  expect(store.hasFilter).toBe(false)
})
```

このテストが Nuxt の環境なしで動くのは、ストアのファイルで `defineStore` と `ref` を明示的に import しているからです。自動インポートに頼ると `defineStore is not defined` になります。

ストアを**使うコンポーネント**のテストでは、`@pinia/testing` の `createTestingPinia` が役に立ちます。次は、押すと `filter.clear()` を呼ぶ `ClearFilterButton` のテストです。

```ts
// test/nuxt/ClearFilterButton.spec.ts
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { createTestingPinia } from '@pinia/testing'
import { expect, it, vi } from 'vitest'
import { ClearFilterButton } from '#components'

it('ボタンを押すと clear を呼ぶ', async () => {
  const wrapper = await mountSuspended(ClearFilterButton, {
    global: {
      plugins: [
        createTestingPinia({
          createSpy: vi.fn,
          initialState: { contractFilter: { keyword: '業務' } },
        }),
      ],
    },
  })
  const filter = useContractFilterStore()

  await wrapper.find('button').trigger('click')

  expect(filter.clear).toHaveBeenCalledTimes(1)
  // action はスタブなので、中身は実行されていない
  expect(filter.keyword).toBe('業務')
})
```

- **既定では action がスタブになります**。呼び出しは記録されますが、中身は実行されません。コンポーネントのテストでは「正しい action を呼んだか」までを確かめ、action の中身はストアの単体テストに任せる、という分け方です。
- 中身も実行したいときは **`stubActions: false`** を指定します。この場合も呼び出しは記録されます。
- **`createSpy: vi.fn`** は、`globals: true` にしていない Vitest で必要です。渡さないとエラーになります。

> [!NOTE]
> Nuxt の環境では、もともと Nuxt のアプリが Pinia を持っているので、上のテストでは「App already provides property with key "Symbol(pinia)"」という警告が出ます。テスト用の Pinia で上書きしたという知らせで、テストは意図どおりに動きます。

> [!WARNING]
> Nuxt の環境では、1つのファイルのテストが同じ Nuxt のアプリを共有します。`createTestingPinia` を使わないと、前のテストで変えたストアの状態が次のテストに残ります。各テストの最初に `store.$patch()` などで必要な状態を決め、実行の順番に頼らないようにします。

## Storybook for Vue / Nuxt

**Storybook** は、コンポーネントをアプリから切り離して、状態ごとに表示するカタログです。「エラーが出ている契約フォーム」を見るために、毎回アプリを起動してログインし、空のまま送信する必要がなくなります。1つの表示の状態を**ストーリー**と呼び、`ContractForm.stories.ts` のようなファイルに書きます。

### Nuxt での構成

Nuxt では、2つのパッケージを使います。

- **`@storybook-vue/nuxt`**: Storybook の中で Nuxt の機能（自動インポート、プラグイン、`useRoute` など）を動かすためのフレームワーク。
- **`@nuxtjs/storybook`**: Nuxt のモジュール。`nuxt dev` の中で Storybook を動かし、既定では `/_storybook/` で開けるようにします。

```ts
// .storybook/main.ts
import { defineMain } from '@storybook-vue/nuxt/node'

export default defineMain({
  stories: ['../app/components/**/*.stories.ts'],
  addons: ['@storybook/addon-docs', '@storybook/addon-vitest'],
  framework: '@storybook-vue/nuxt',
})
```

```ts
// .storybook/preview.ts
import addonDocs from '@storybook/addon-docs'
import { definePreview } from '@storybook-vue/nuxt'

export default definePreview({
  addons: [addonDocs()],
})
```

### CSF 3 と CSF 4

ストーリーの書き方の形式を CSF（Component Story Format）と呼びます。既存のプロジェクトでよく見るのは CSF 3、Storybook 11 のドキュメントが最新の形式として説明しているのは CSF 4 です。同じストーリーを両方で書いてみます。

```ts
// CSF 3: オブジェクトを書き、型を自分で付ける
import type { Meta, StoryObj } from '@storybook-vue/nuxt'
import ContractTitleInput from './ContractTitleInput.vue'

const meta = {
  component: ContractTitleInput,
} satisfies Meta<typeof ContractTitleInput>

export default meta
type Story = StoryObj<typeof meta>

export const Filled: Story = {
  args: { label: '契約名', modelValue: '業務委託契約' },
}
```

```ts
// CSF 4: definePreview → preview.meta → meta.story の順に組み立てる
import preview from '../../.storybook/preview'
import ContractTitleInput from './ContractTitleInput.vue'

const meta = preview.meta({ component: ContractTitleInput })

export const Filled = meta.story({
  args: { label: '契約名', modelValue: '業務委託契約' },
})
```

CSF 4 では、前の関数の戻り値から次を作るので、型が自動で引き継がれます。`Meta` や `StoryObj` を付ける必要も、`meta` を default export する必要もありません。**CSF 3 のストーリーは Storybook 11 でも動く**ので、急いで全部を書き換えなくてもかまいません。まとめて移すときは `npx storybook automigrate csf-factories` が使えます。

### args と v-model

**args** は、コンポーネントに渡す props やイベントの受け手です。Storybook の画面（Controls）から値を変えて、表示の変化を試せます。

`v-model` を使うコンポーネントには注意が必要です。`v-model` は `modelValue` という props と `update:modelValue` というイベントの組み合わせで、値を書き換えるのは親の役目でした。args だけのストーリーには、その親がいません。コンポーネントが `update:modelValue` を発行しても、args の `modelValue` は変わりません。

入力が反映される様子まで見せたいときは、`render` の中で `ref` を作り、ストーリーに親の役割を持たせます。

```ts
import { ref } from 'vue'

export const WithVModel = meta.story({
  args: { label: '契約名', modelValue: '業務委託契約' },
  render: (args) => ({
    components: { ContractTitleInput },
    setup() {
      const title = ref(args.modelValue)
      return { args, title }
    },
    template: `
      <ContractTitleInput v-bind="args" v-model="title" />
      <p>入力中: {{ title }}</p>
    `,
  }),
})
```

この例の `title` は、最初に `modelValue` の値を写しただけの ref です。そのため、Controls で `modelValue` を変えても入力欄には反映されません。Controls で値を試すストーリーと、入力の動きを見せるストーリーは分けておくと分かりやすくなります。

### ストーリーをテストとして動かす

ストーリーに `play` 関数を書くと、表示したあとの操作と確認も加えられます。

```ts
// app/components/ContractForm.stories.ts
import { expect, fn } from 'storybook/test'
import preview from '../../.storybook/preview'
import ContractForm from './ContractForm.vue'

const meta = preview.meta({
  component: ContractForm,
  args: { onSave: fn() },
})

export const ShowsError = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: '保存' }))
    await expect(canvas.getByRole('alert')).toHaveTextContent('契約名を入力してください')
    await expect(args.onSave).not.toHaveBeenCalled()
  },
})
```

`@storybook/addon-vitest` は、こうしたストーリーを Vitest のテストに変換し、**本物のブラウザ**で実行します。`play` のないストーリーも、「エラーなく表示できるか」のテストになります。Vitest の設定では、`test.projects` に次の項目を加えます。

```ts
// vitest.config.ts（test.projects に加える項目）
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import { playwright } from '@vitest/browser-playwright'

const storybookProject = {
  plugins: [storybookTest({ configDir: '.storybook' })],
  test: {
    name: 'storybook',
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' as const }],
    },
  },
}
```

> [!NOTE]
> Storybook の公式ドキュメントは、addon-vitest を Vite で動くフレームワーク向けと説明していますが、Nuxt 固有の手順は見当たりません。このレッスンの構成は、冒頭の版の組み合わせで実際に動かし、ここに載せたストーリーがテストとして通ることを確かめたものです（ブラウザは、インストール済みの Chrome を使いました）。app/pages のあるプロジェクトで1つのファイルに複数のストーリーを書くと、テストは通っても `NUXT_E1001` というエラーがログに出ることがありました。版を変えるときは、手元でも確かめてください。

Vue Test Utils のテストとは、次のように使い分けます。見た目の状態を一覧で残したいものや、本物のブラウザでの操作を確かめたいものはストーリーに、入力の組み合わせを細かく数多く試したいものは Vue Test Utils に向いています。

## まとめ

- 状態は、必要な範囲のうちいちばん狭い場所に置く。離れた画面で共有し、操作もまとめたい状態を Pinia に入れる。
- setup store では `ref` が状態、`computed` が getter、関数が action になる。状態の `ref` はすべて return する。
- ストアから状態や getter を分割代入するときは `storeToRefs` を使う。action はそのまま取り出してよい。
- `@pinia/nuxt` は app/stores の直下を自動インポートし、Pinia をリクエストごとに作る。サーバーのデータは `useFetch`、画面の状態はストアに分け、`computed` で組み合わせる。
- 細かな条件は単体テストとコンポーネントテスト、重要な流れは E2E テストで確かめる。
- Vitest 5 では、モックの履歴が各テストの前に消え、`await` を忘れた非同期のアサーションは失敗する。
- `setValue` と `trigger` は `await` して、DOM の更新を待ってから確かめる。
- Nuxt の機能に頼るコンポーネントは、Nuxt の環境で `mountSuspended` と `registerEndpoint` を使う。
- `createTestingPinia` は既定で action をスタブにする。中身も実行するなら `stubActions: false` を指定する。
- Storybook はコンポーネントの状態のカタログで、CSF 4 は `preview.meta` と `meta.story` で書く。CSF 3 も引き続き動く。`v-model` は `render` の中の `ref` でつなぐ。

## 自分の Nuxt 4 プロジェクトで確かめる3点

このレッスンでも新しいアプリは作りません。前のレッスンで使った Nuxt 4 のプロジェクトで、次の3点を確かめてください。コードはこのリポジトリではなく、自分の作業用リポジトリに置きます。

1. **storeToRefs の有無**: 同じストアの状態を、そのまま分割代入した変数と `storeToRefs` で取り出した変数の両方で画面に表示します。action で状態を変えたとき、それぞれの表示がどうなるかを比べます。
2. **createTestingPinia と action**: ストアを使うコンポーネントのテストを1つ書き、ボタンを押したあとのストアの状態を、`stubActions` を指定しない場合と `false` にした場合で比べます。action が呼ばれた回数の記録が、どちらの場合も残ることも確かめます。
3. **ストーリーを Vitest で動かす**: コンポーネントのストーリーを1つ書き、`@storybook/addon-vitest` でテストとして実行します。`play` の中の期待する文字をわざと間違え、テストが失敗することも確かめます。
