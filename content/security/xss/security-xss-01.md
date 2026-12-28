---
domain: security
topic: xss
lessonId: security-xss-01
title: XSSを防ぐ安全な画面表示
estimatedMinutes: 18
publishedAt: "2026-07-13"
questions:
  - id: security-xss-01-q1
    type: mcq
    prompt: ユーザーが入力した文字列によって XSS が成立しやすいのは、どのような場合ですか？
    choices:
      - 入力値がブラウザでスクリプト実行につながる文脈として解釈される場合
      - 入力値をデータベースに暗号化して保存する場合
      - 入力値をサーバーのログに記録する場合
      - 入力値をURLエンコードしてネットワーク送信する場合
    answerIndex: 0
    explanation: XSS は、信頼できない入力値がスクリプトやイベントハンドラなど、実行可能な文脈としてブラウザに解釈されることで起こります。HTMLタグの解釈を許可するコンテキスト（innerHTML など）にサニタイズされていない入力値を直接渡すと、攻撃者が任意のスクリプトを埋め込めるため危険です。暗号化保存やログ記録、URLエンコード送信はそれ自体では実行の条件を作らないため、XSS の成立条件ではありません。ただし、ログや保存した値も後で危険な HTML 挿入をすれば XSS の原因になり得ます。
  - id: security-xss-01-q2
    type: mcq
    prompt: ユーザー名をページ上に文字として表示したいとき、XSS を避けるために優先する DOM API はどれですか？
    choices:
      - innerHTML にユーザー名を連結して代入する
      - document.write にユーザー名を渡す
      - textContent にユーザー名を代入する
      - eval でユーザー名を評価してから表示する
    answerIndex: 2
    explanation: textContent は値をテキストとして扱うため、含まれる <script> や HTML タグを実行・要素化しません。innerHTML と document.write は文字列を HTML として解析し得るので、信頼できない値を直接渡すと危険です。eval は文字列を JavaScript として実行する API であり、表示用途では使うべきではありません。
  - id: security-xss-01-q3
    type: mcq
    prompt: Content Security Policy（CSP）の位置付けとして最も適切なのはどれですか？
    choices:
      - 安全な出力処理が不要になるため、CSPだけを設定すればよい
      - XSS の原因になる入力値を自動的に安全なHTMLへ書き換える仕組みである
      - XSS の被害を抑える助けになるが、安全な出力処理と併用する多層防御である
      - HTTPS を有効にするための通信暗号化の設定である
    answerIndex: 2
    explanation: CSP は読み込み・実行できるスクリプトなどを制限し、XSS が混入した場合の被害を小さくする助けになります。しかし危険な HTML 挿入そのものを安全にするものではないため、textContent などの安全な出力処理が第一です。CSPだけで十分という考え方、入力を自動変換するという説明、HTTPS の設定という説明はいずれも誤りです。
  - id: security-xss-01-q4
    type: mcq
    prompt: 投稿時に文字数と必須項目を検証し、プレースホルダを使ったSQLでDBに保存したコメントがあります。これを一覧画面に文字として表示するとき、適切な考え方はどれですか？
    choices:
      - 投稿時の検証を通過しているので、innerHTML に渡しても安全である
      - DB から読み出した値でも信頼せず、textContent などで文字として出力する
      - プレースホルダで保存した値は無害化されているので、innerHTML に渡しても安全である
      - 投稿者本人の画面でだけ textContent を使えば、他の利用者の画面は対策しなくてよい
    answerIndex: 1
    explanation: 保存された攻撃用の文字列が、後で閲覧者のブラウザで実行されるのが格納型 XSS です。DB を経由しても値の出どころはユーザーのままなので、表示する時点で文字として出力します。文字数や必須項目の検証は、HTML として解釈される文字列を排除しません。プレースホルダが防ぐのは値が SQL の構文として解釈されることで、値は元の文字列のまま保存されます。格納型 XSS では投稿者以外の閲覧者も被害を受けるため、投稿者本人の画面だけの対策では不十分です。
  - id: security-xss-01-q5
    type: mcq
    prompt: コメントで太字とリンクの HTML だけを許可するため、正規表現で script タグを取り除いてから innerHTML に渡しています。この実装の評価と改善として最も適切なのはどれですか？
    choices:
      - script 要素がなければスクリプトは動かないので、このままで問題ない
      - 大文字の SCRIPT タグも取り除くよう正規表現を直せば、対策として十分になる
      - 除去する対象に img タグを加えれば、イベントハンドラによる実行も防ぎ切れる
      - イベントハンドラ属性などが残るので、保守されたサニタイザで必要な要素と属性だけを許可する
    answerIndex: 3
    explanation: スクリプトの実行経路は script タグだけではありません。img の onerror のようなイベントハンドラ属性や javascript スキームのリンクも経路になるため、危険なものを列挙して消すのではなく、保守されたサニタイザの許可リストで必要なものだけを残します。script 要素がなければ安全という考えは、これらの経路を見落としています。大文字への対応は script タグの検出漏れを減らすだけです。img を除去対象に加えても、video の onerror など他の要素のイベントハンドラが残ります。
  - id: security-xss-01-q6
    type: mcq
    prompt: プロフィールに登録された外部サイトの URL を、リンクの href に設定します。javascript:alert(1) のような値への対策として最も適切なのはどれですか？
    choices:
      - URL として解析し、スキームが http か https の場合だけ href に設定する
      - 値の < や > や引用符を HTML エスケープしてから href に設定する
      - リンクの表示名を textContent で設定し、URL はそのまま href に設定する
      - 値に含まれる javascript という文字列を一度だけ置換で消し、href に設定する
    answerIndex: 0
    explanation: href は値を URL として解釈する文脈なので、解析した結果のスキームを許可リストで確認します。HTML エスケープは値が属性の外へ抜け出すのを防ぎますが、javascript:alert(1) にはエスケープ対象の文字がなく、そのまま有効な URL として残ります。textContent が安全にするのは表示名だけで、href の値には影響しません。文字列の置換は、大文字を混ぜた表記や、消した後に危険な文字列が組み上がる入力ですり抜けられます。
  - id: security-xss-01-q7
    type: mcq
    prompt: インラインスクリプトを CSP の nonce で許可します。nonce の扱いとして適切なのはどれですか？
    choices:
      - ビルド時に一度だけ生成し、すべてのレスポンスで同じ値を使う
      - レスポンスごとに推測困難な値を生成し、開発者が用意した script にだけ付ける
      - ユーザー ID から計算した値を使い、同じユーザーには毎回同じ値を返す
      - 完成した HTML に含まれるすべての script タグへ、サーバーで一括して付ける
    answerIndex: 1
    explanation: nonce は、開発者が意図した script と注入された script を見分ける印です。攻撃者が値を事前に知れないよう、レスポンスごとに推測困難な値を生成し、意図した script にだけ付けます。ビルド時の固定値は、一度ページを見れば分かるため、注入する script に同じ値を付けられます。ユーザー ID から計算した値も、使い回される点と推測の手掛かりがある点で不適切です。完成した HTML の script へ一括で付けると、混入した攻撃者の script まで許可してしまいます。
---

# XSSを防ぐ安全な画面表示

XSS（Cross-Site Scripting）は、Webページに表示したデータをブラウザが HTML や JavaScript として解釈し、意図しない処理を実行してしまう脆弱性です。攻撃者が投稿欄やプロフィール名などにスクリプトを含む文字列を登録し、それを他の利用者のブラウザで実行させることがあります。

重要なのは、**信頼できないデータを画面へ出すこと自体**が問題なのではない、という点です。そのデータを「文字」として表示するのか、「HTML」として解釈させるのかで安全性が変わります。

## 文字列を HTML として入れる危険

次の例では、表示したい名前を `innerHTML` に渡しています。

```js bad
const name = '<img src=x onerror="alert(1)">'
profile.innerHTML = `ようこそ、${name}さん`
```

`innerHTML` は渡された文字列を HTML として解析します。そのため、`name` に含まれた `img` 要素やイベントハンドラまで要素として扱われ、予期しないスクリプトが動く可能性があります。データベースに保存された値であっても、ユーザー由来なら信頼してはいけません。

攻撃用の文字列がデータベースなどに保存され、後でページを開いた利用者のブラウザで実行されるものを**格納型 XSS** と呼びます。保存した時点では何も起きず、表示するときに初めて実行されるため、投稿者以外の閲覧者も被害を受けます。文字数などの入力検証や、SQL のプレースホルダは、値を HTML として安全にするものではありません。プレースホルダは値が SQL の構文として解釈されるのを防ぐ仕組みで、`<img ...>` という文字列はそのまま保存されます。だからこそ、保存前の処理に頼らず、**表示する時点で**出力先に合った処理を行います。

## 文字として表示する

HTMLを組み立てる必要がなく、文字列をそのまま見せたいだけなら `textContent` を使います。

```js good
const name = '<img src=x onerror="alert(1)">'
profile.textContent = `ようこそ、${name}さん`
```

この場合、ブラウザは `<img ...>` をタグとして解釈せず、そのまま画面上の文字として表示します。`textContent` は「この値はテキストである」という意図を DOM API に伝えるため、安全な既定の選択になります。

> [!NOTE]
> どうしてもユーザー由来の HTML を許可する機能では、用途に合わせて厳格な許可リストでサニタイズする設計が必要です。自作の文字列置換ではなく、DOMPurify のように継続的に保守されているサニタイザを使います。ただし、まずは HTML を受け付けない設計と `textContent` のような安全な API を選ぶことが基本です。

## script タグだけを取り除いても防げない

「`<script>` さえ消せば安全」と考えて、正規表現で取り除く実装は不十分です。

```js bad
const cleaned = comment.replace(/<script[\s\S]*?<\/script>/gi, '')
commentBody.innerHTML = cleaned
```

実は、`innerHTML` で挿入された `script` 要素は、HTML の仕様により実行されません。一方、`<img src=x onerror="...">` は画像の読み込みに失敗した時点で `onerror` が実行されます。`<video src=x onerror="...">` のように、他の要素のイベントハンドラ属性も実行の入り口になります。

危険なタグや属性を列挙して消す方法では、列挙から漏れたものがすべて穴になります。HTML を許可するなら、保守されたサニタイザに「太字とリンクだけ」のような許可リストを渡し、**必要な要素と属性だけを残す**方針にします。リンクを許可する場合は、次の節のように URL のスキームも制限します。

## リンクの URL はスキームも確認する

安全な処理は、値の出力先によって変わります。`href` は値を文字や HTML ではなく **URL** として解釈するため、`javascript:` で始まる値を設定すると、リンクをクリックしたときにスクリプトが実行され得ます。

```js bad
link.textContent = displayName
link.href = websiteUrl // 'javascript:alert(1)' もそのまま設定される
```

`textContent` が守るのは表示名だけです。HTML エスケープも、値が属性の外へ抜け出すのを防ぐ処理なので、`<` や引用符を含まない `javascript:alert(1)` には効きません。文字列の置換で `javascript` を消す方法も、大文字を混ぜた表記や、`javasjavascriptcript:` のように消した後に組み上がる入力ですり抜けられます。

そこで、URL として解析し、許可したスキームのときだけ設定します。

```js good
function parseHttpUrl(value) {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null
  } catch {
    return null // URL として解析できない値は使わない
  }
}

link.textContent = displayName
const safeUrl = parseHttpUrl(websiteUrl)
if (safeUrl) link.href = safeUrl
```

`new URL()` はブラウザと同じ規則でスキームを正規化するため、大文字小文字などの表記の揺れに左右されずに判定できます。

## CSPは最後の防波堤の一つ

Content Security Policy（CSP）は、ブラウザに「どのスクリプトを読み込み・実行してよいか」を指示する HTTP レスポンスヘッダーです。適切な CSP は、万一 XSS が混入したときに実行できるスクリプトを制限し、被害を抑える助けになります。`unsafe-inline` や `*` のような広すぎる許可は避け、レスポンスごとに生成する nonce や、内容が固定のスクリプトには hash を使って許可するのが安全です。

たとえば、インラインスクリプトを必要最小限にするなら、次のように nonce を使えます。

```http
Content-Security-Policy: script-src 'self' 'nonce-<response-specific-value>'; object-src 'none'; base-uri 'self'
```

HTML 側では、レスポンス生成時に発行した同じ nonce 値を `script` タグの `nonce` 属性に指定します。この値と一致しないインラインスクリプトはブラウザに実行を拒否されます。

```html
<script nonce="<response-specific-value>">
  console.log('この nonce を持つインラインスクリプトのみ実行が許可されます');
</script>
```

nonce が役立つのは、攻撃者が値を事前に知れないからです。ビルド時に決めた固定値や、ユーザー ID から計算した値を使い回すと、攻撃者が注入する `script` に同じ値を付けられるおそれがあります。レスポンスごとに、暗号論的に安全な乱数で生成してください。また、nonce は開発者が用意した `script` にだけ付けます。完成した HTML 中のすべての `script` タグへ機械的に付けると、混入した攻撃者のスクリプトまで許可してしまいます。

> [!WARNING]
> ただし CSP は、危険な `innerHTML` の利用を安全に変えるものではありません。安全な出力処理を第一にし、そのうえで CSP を追加するのが多層防御です。ひとつの対策だけに頼らず、入力の扱い、出力先に合った API、CSP を組み合わせて XSS のリスクを下げましょう。
