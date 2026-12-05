# 共通モーション（lib/motion）

のこす・おくの両方に**同じもの**が入っています。どちらかを直したら、もう片方にも同じ変更を入れてください。

- 新しいライブラリは使っていません（CSS と小さなフックだけ）
- 動かすのは `transform` と `opacity` だけ（スマホでも軽い）。フォームの開閉だけは高さも動きます
- 端末の「視差効果を減らす」がオンの人には、全部止まります（CSS と JS の両方で対応済み）
- JS が動かない時は何も隠れません。JS の起動が 1 秒以上かかった時も、隠したものは自動で出ます（以前は 3 秒でした）

すでに `app/layout.tsx` で次の 2 つを入れてあります。**追加でやることはありません。**

```tsx
import { MotionBoot } from "@/lib/motion/motion-boot";
import "@/lib/motion/motion.css";
// <html … suppressHydrationWarning>（html に motion-js クラスを足すため）
// <body> の先頭に <MotionBoot />
```

読み込みはぜんぶ `@/lib/motion` からできます。

```tsx
import { Reveal, Stagger, Collapse, useCollapse, usePop, SharedElement, vtName } from "@/lib/motion";
```

---

## 1. 共通の値（トークン）

| 名前 | TS | CSS 変数 | 値 |
|---|---|---|---|
| 短い | `MOTION_DURATION.short` | `--motion-dur-short` | 150ms（タップの反応） |
| ふつう | `MOTION_DURATION.base` | `--motion-dur-base` | 250ms（開閉・クロスフェード） |
| 長い | `MOTION_DURATION.long` | `--motion-dur-long` | 400ms（登場・ポン） |
| 標準カーブ | `MOTION_EASING.out` | `--motion-ease-out` | すっと出てやわらかく止まる |
| 行って戻る | `MOTION_EASING.inOut` | `--motion-ease-in-out` | 開閉など |
| 強調 | `MOTION_EASING.emphasized` | `--motion-ease-emphasized` | 画面のつながり |
| ばね | `MOTION_EASING.spring` | `--motion-ease-spring` | 少し行き過ぎて戻る（★・♡） |
| 時間差の間隔 | `MOTION_STAGGER.step` | `--motion-stagger-step` | 45ms（最初の 10 件まで） |
| 動く距離 | `MOTION_DISTANCE` | `--motion-distance` | 14px |
| 押した時の大きさ | `MOTION_SCALE.press` | `--motion-press-scale` | 0.98 |

その他の CSS 変数：`--motion-scale-from`（0.96）、`--motion-pop-scale`（1.28）、`--motion-lift-shadow`、
要素ごとの `--motion-delay`（追加の遅れ）・`--motion-i`（時間差の順番）。

自分で CSS を書く時も、数字ではなくこの変数を使ってください。そうすれば「視差効果を減らす」の時に自動で 0 になります。

```tsx
<div className="transition-opacity duration-[var(--motion-dur-base)] ease-[var(--motion-ease-out)]">…</div>
```

---

## 2. 画面に入ったらふわっと出す：`<Reveal>`

```tsx
<Reveal variant="fade-up">
  <h1>気になった車を、消える前に残す。</h1>
</Reveal>

<Reveal variant="fade-up" delay={120} as="section" className="mt-8">…</Reveal>
```

| props | 意味 |
|---|---|
| `variant` | `"fade"` / `"fade-up"`（標準・下から） / `"slide-left"`（左から） / `"slide-right"`（右から） / `"scale-in"`（少し小さい所から） / `"sheet-up"`（共有シートのように、自分の高さぶん下からにゅっと出る） |
| `delay` | 追加の遅れ（ミリ秒） |
| `index` | 時間差の順番（0, 1, 2…。10 で頭打ち） |
| `as` | タグ（標準 `"div"`。`"section"` `"li"` など） |
| `once` | 標準 `true`（一度出たら出たまま） |
| `step` | 時間差の間隔（ミリ秒）。中の子に引きつがれます |
| `immediate` / `when="mount"` | 画面に入るのを待たず、開いた瞬間から動き出します（最初の HTML から `data-revealed` が付きます）。ヒーロー向け |
| `skip` | `true` なら動きを付けず、最初から普通に見えます（一覧の先頭など、表示を速くしたい時） |
| その他 | `onClick`・`data-*`・`aria-*`・`id`・`ref` など、`as` のタグが受け取れるものは全部そのまま渡ります。`style` は時間差用の CSS 変数とまとめて渡します |

- 画面を開いた時にすでに見えている所（ヒーローなど）は、開いた直後に出てきます
- 画面の下にある所は、スクロールで画面の少し手前まで来たら出てきます
- **`<Reveal>` の中は普通のサーバーコンポーネントのままで大丈夫です**

### 下からにゅっと出るシート：`variant="sheet-up"`

スマホの共有シートや LINE の転送画面のように、**要素自身の高さぶん（100%）下から**すっと上がって止まります。
時間は `--motion-dur-sheet`（480ms）、カーブは `--motion-ease-emphasized`。動かすのは transform と opacity だけです。

```tsx
// スマホの枠（overflow-hidden）の中のシート部分を包むだけ。下にはみ出た所は枠で隠れます
<Reveal variant="sheet-up" className="relative mx-1.5 mb-1.5 rounded-[22px] …">…シートの中身…</Reveal>
```

- 親に `overflow-hidden` がある所で使ってください（ないと、出る前のシートが枠の下に見えます）
- 動く距離を短くしたい時は `style={{ "--motion-sheet-distance": "64px" } as React.CSSProperties}`
- 「視差効果を減らす」がオンの時と JS が動かない時は、最初から最後の位置に見えます（動きません）

```tsx
// クリックや data-* もそのまま渡ります
<Reveal as="li" index={i} onClick={() => open(item.id)} data-id={item.id} aria-label={item.title}>…</Reveal>

// as に Link などの部品を渡すと、その props（href など）も型どおりに使えます。
// ※ これは "use client" のファイルの中だけ。サーバーコンポーネントからは部品を as に渡せないので、
//    <Reveal><Link …>…</Link></Reveal> のように中に入れてください（onClick も同じく "use client" の中だけ）
<Reveal as={Link} href={`/listings/${item.id}`} className="block">…</Reveal>
```

### 開いた瞬間から動かす（ヒーロー）

画面に入る待ち（IntersectionObserver や hydration）をせず、最初の描画から動き出します。
もなかさんが仮で書いていた `data-reveal="fade-up" data-revealed=""` の正式な書き方です。

```tsx
<Reveal variant="fade-up" immediate>
  <Image src="/gtr-hero-3.jpg" alt="…" priority />
</Reveal>
{/* when="mount" でも同じです */}
<Reveal variant="fade-up" when="mount" delay={45}>見出し</Reveal>
```

※ 動き自体は付くので、いちばん大きい写真の表示を速くしたい時は、次の `skip` を使ってください。

### 動きを付けない（表示を速くする）

```tsx
<Reveal skip>先頭のカード（LCP 用。最初から普通に見える）</Reveal>
```

## 3. 順番に少しずつ出す：`<Stagger>`

**直接の子**が上から順に 45ms ずつずれて出ます（最初の 10 件まで）。

```tsx
<Stagger as="ul" className="grid gap-3">
  {items.map((item) => (
    <li key={item.id}>…</li>
  ))}
</Stagger>
```

先頭の何件かを動きなしですぐ出す（一覧の 1 枚目の写真を速く出したい時）には `skip` を付けます。残りの件は 0 番から数え直してずれます。

```tsx
<Stagger as="ul" className="grid gap-3" skip={1}>
  {items.map((item) => (
    <li key={item.id}>…</li>   {/* 1 枚目は動きなし、2 枚目からふわっと出る */}
  ))}
</Stagger>
{/* skipFirst は skip={1} と同じ */}
<Stagger skipFirst>…</Stagger>
```

`<Stagger>` も `<Reveal>` と同じく、`onClick`・`data-*`・`aria-*`・`ref`、それに `immediate` / `when="mount"` も使えます。

### 吹き出しなどを、ゆっくり順番に出す

`step` で間隔を広げます（標準は 45ms）。

```tsx
<Stagger className="flex flex-col gap-2.5" variant="fade-up" step={500} delay={150}>
  <div>URLの吹き出し</div>                 {/* ← 直接の子が 0.5 秒ずつ順番に出る */}
  <div>「保存しました」の吹き出し</div>
</Stagger>
```

※ `<Stagger>` の直接の子は全部同じ `variant`（親の値）で出ます。子ごとに向きを変えたい時は、
`<Reveal variant="slide-right" step={500} index={0}>` / `<Reveal variant="slide-left" step={500} index={1}>` のように
`index` と `step` を自分で付けてください。

子が直接の子でない時や、自分で順番を決めたい時は、`<Reveal index={i}>` か `staggerStyle(i)` を使います。

```tsx
{items.map((item, i) => (
  <Reveal key={item.id} index={i} variant="fade-up">…</Reveal>
))}

// タグを増やしたくない時
<li data-reveal="fade-up" style={staggerStyle(i)}>…</li>  // ※ 画面に入った判定は親の <Stagger> か useReveal で
```

## 4. 自分の要素に付けたい時：`useReveal` / `useInView`

```tsx
"use client";
const reveal = useReveal<HTMLDivElement>("fade-up");
return <div {...reveal} className="card">…</div>;

// 見えたかどうかだけ欲しい時（LINE フローのステップを順に光らせる、など）
const [ref, inView] = useInView<HTMLOListElement>();
return <ol ref={ref} data-active={inView ? "" : undefined}>…</ol>;
```

監視役（IntersectionObserver）はページ全体で 1 つだけ共有しているので、カードが何枚あっても軽いです。
判定は「15% 見えたら」「画面の下端より 10% 手前から」です（`threshold` と `rootMargin` で変えられます）。

## 5. 押した時・ホバーの反応（クラスを付けるだけ）

| クラス | 動き |
|---|---|
| `motion-press` | 押している間 0.98 倍に沈む（スマホのタップ・PC のクリック） |
| `motion-lift` | PC でマウスを乗せた時だけ 2px 浮いて影が付く（スマホでは何もしない） |
| `motion-pop` | 付いた瞬間に 1 回ポンと弾む |
| `motion-crossfade` | 表示された瞬間にフェードイン（`key` を変えると毎回動く） |
| `motion-pop-once` | 表示された時に 1 回だけ小さい所からポンと出る（急ぎのバッジ向け。点滅・繰り返しなし） |
| `motion-highlight` | 1 回だけ淡く光って消える（通知から開いたカードの目印。繰り返しなし） |
| `motion-price-up` | 価格が上がったときに 1 回、少し上へ＋薄い暖色 |
| `motion-price-down` | 価格が下がったときに 1 回、少し下へ＋薄い緑 |
| `motion-flash` / `motion-flash-success` | 状態が変わったときに 1 回、短く淡く光る（highlight より短い手応え） |
| `motion-skeleton` | 読み込み中の仮カード。opacity だけでふわっとする |
| `motion-draw-line` | SVG の線を左から描く（`pathLength="1"` と `data-drawn="true"`） |
| `motion-check-draw` | チェックの線が描かれて軽く弾む（`<CheckMark>` に付きます） |

```tsx
<Link href={`/listings/${item.id}`} className="motion-press motion-lift block rounded-xl">…</Link>
```

### ★・♡ のポン：`usePop`

押すたびに確実に弾ませたい時はこちら（React がクラスを書き換えても止まりません）。

```tsx
"use client";
const [popRef, pop] = usePop<HTMLButtonElement>();
<button ref={popRef} onClick={() => { toggleFavorite(); pop(); }}>♡</button>
```

### 急ぎのバッジ：`.motion-pop-once`

「あと1時間で終了」のように、**条件を満たした時だけ出すバッジ**に付けます。出た時に 1 回だけ弾んで止まります（点滅・繰り返しはしません）。

```tsx
{endsSoon && <span className="motion-pop-once rounded-full bg-red-600 px-2 text-xs text-white">あと1時間で終了</span>}
```

- インライン要素でも動くように `display: inline-block` が付きます（`inline-flex` などのクラスがあればそちらが勝ちます）
- 遅らせたい時は `style={{ "--motion-delay": "200ms" } as React.CSSProperties}`

### 通知から開いたカードの目印：`.motion-highlight`

LINE の通知などから開いた時、該当のカードに付けると **1 回だけ淡く光って消えます**。色の層（`::after`）の opacity だけが動くので、中身はずれません。

```tsx
<article className={cn("rounded-xl bg-white", item.id === fromNotice && "motion-highlight")}>…</article>
```

- 色は `--motion-highlight-color`（標準はサイトの色＝のこすはオレンジ・おくは黄をうすくしたもの）。時間は `--motion-dur-highlight`（1.6 秒）
- `position: relative` が付きます（`absolute` などのクラスがあればそちらが勝ちます）。`::after` を自分で使っている箱には付けないでください
- もう一度光らせたい時は、クラスを外して付け直すか `key` を変えます

### ページ分けの中身の入れ替え

```tsx
<div key={page} className="motion-crossfade">
  {pageItems.map(…)}
</div>
```

### 保存中のくるくる：`.motion-spin` / `<Spinner>`

CSS だけなので軽いです。「視差効果を減らす」の人には止まります（円だけ見えます）。保存が終わったら、アイコンをチェックに差し替えて `motion-pop` を付ける使い方がおすすめです。

```tsx
<button disabled={saving || saved}>
  {saving ? (
    <>
      <Spinner label="保存しています" />
      保存中…
    </>
  ) : saved ? (
    <>
      <Check className="motion-pop size-4" strokeWidth={3} aria-hidden />
      のこす
    </>
  ) : (
    "のこす"
  )}
</button>

{/* すでに lucide などのアイコンがあるときは、クラスを付けるだけでも回ります */}
<LoaderCircle className="motion-spin size-4" aria-hidden />
```

## 6. フォームの開閉：`<Collapse>` / `useCollapse`

```tsx
"use client";
const sort = useCollapse();          // 最初から開くなら useCollapse(true)

<button {...sort.buttonProps}>並べ替え</button>
<Collapse {...sort.collapseProps}>
  <div className="pt-3">…並べ替えの中身…</div>
</Collapse>

// 自分で open を持っている時
<Collapse open={isOpen}>…</Collapse>
```

- **中身は小さめに保ってください。** 高さのアニメだけは transform にできないので、中身が大きいとスマホでカクつきます
- 余白（padding）は `<Collapse>` 自身ではなく、**中身の子要素**に付けてください（閉じた時に余白だけ残るのを防ぐため）
- 閉じている時も中身は残っています（`inert` なのでタップ・フォーカスはできません）。開いた時だけ作りたい重い中身は、今まで通り `{open && …}` を中に書いてください

## 6.5 消える時の動き：`<Presence>` / `usePresence`

`{open && …}` だと消える時は一瞬で消えますが、`<Presence>` で包むと**消える動きが終わってから**外れます。
動かすのは transform と opacity だけ。「視差効果を減らす」の人にはすぐ消えます。
消える動きが何かで止まっても、最長 0.4 秒（`timeout`）で必ず外れます。

```tsx
<Presence show={sheetOpen} variant="fade-down" className="rounded-xl bg-white p-4" onClick={…}>
  共有シートの中身
</Presence>

// 最初の表示でも「出る」動きをしたい時
<Presence show={toast} variant="fade-up" appear>保存しました</Presence>
```

| `variant` | 消える時 | 出る時 |
|---|---|---|
| `"fade"`（標準） | その場で透明に | その場でふわっと |
| `"fade-up"` | 上へ少し動いて消える | 上から降りてくる |
| `"fade-down"` | 下へ少し動いて消える | 下から上がってくる |
| `"scale-out"` | 少し縮んで消える | 少し小さい所から |

その他の props：`as`（タグ）、`appear`、`timeout`（ミリ秒）、`onClick`・`data-*`・`aria-*`・`ref` などはそのまま渡ります。

自分の要素で使いたい時はフック版：

```tsx
"use client";
const p = usePresence<HTMLDivElement>(open);
{p.mounted && (
  <div ref={p.ref} data-presence="scale-out" data-presence-state={p.state}>…</div>
)}
```

- 高さが変わる開閉は `<Collapse>`、出たり消えたりする小さな箱（トースト・シート・バッジ）は `<Presence>` が向いています
- `<Presence>` で消える要素は、消えている間タップできません（`pointer-events: none`）

## 6.6 ステップの丸：`<StepDots>` / `.motion-step-dot`

画面に入ると、丸が 1 つずつ中から色で埋まります（`::before` を拡大するだけなので軽い）。
色は `--motion-step-color`（**おく＝黄 `var(--yahoo)`、のこす＝オレンジ `var(--orange)`** が最初から入っています）。
JS が動かない時や「視差効果を減らす」の人には、最初から埋まって見えます。

### 丸だけを並べる（進み具合の表示）

```tsx
<StepDots count={3} />                                   // 小さな丸 3 つ。見えたら順に埋まる
<StepDots count={4} filled={2} />                        // 2 つ目まで埋まる（進み具合）
<StepDots count={3} labels dotClassName="size-6 text-xs font-bold" />   // 中に 1, 2, 3
<StepDots count={3} color="#06C755" step={300} />        // 色と間隔を変える
```

### ステップのカードの中に番号の丸を置く（きなこさんの使い方）

`<Reveal>` や `<Stagger>` の中に `.motion-step-dot` を置くだけです。親が出たあと、少し遅れて（`--motion-step-lag` 150ms）埋まります。
順番は親の `index`（または `<Stagger>` の並び順）にそろいます。

```tsx
<ol className="grid gap-4">
  {steps.map((step, i) => (
    <Reveal as="li" index={i} key={step.title}>
      <span className="motion-step-dot size-6 border border-[#E5C200] text-xs font-extrabold">{i + 1}</span>
      {step.title}
    </Reveal>
  ))}
</ol>
```

- まだ埋めたくない丸には `data-pending` を付けます：`<span className="motion-step-dot" data-pending={done ? undefined : ""}>`
- 色を変える：親か丸の `style={{ "--motion-step-color": "#06C755" } as React.CSSProperties}`

---

## きなこさんへ：`.oku-step-dot` からの乗りかえ

1. `components/landing-line-flow.tsx` の `className="oku-step-dot …"` を `className="motion-step-dot …"` に変える（ほかのクラスはそのまま）
2. `app/globals.css` の `.oku-step-dot` と `.oku-step-dot::before`、`html.motion-js.motion-ready … .oku-step-dot::before` の 3 つのブロックを消す
3. 色は `var(--yahoo)` のまま変わりません。`grid place-items-center rounded-full` などの Tailwind クラスは付けたままで大丈夫です（`motion-step-dot` の形の初期値より Tailwind のクラスが優先されます）

`.oku-card-press`（中のリンクを押した時だけ沈む）と `.oku-dots`（つないでいます…の点）は、おくだけで使っているのでそのままで大丈夫です。

## もなかさんへ

仮の書き方からの乗りかえです（今の使い方はそのまま動きます）。

- ヒーローの `data-reveal="fade-up" data-revealed=""` → `<Reveal variant="fade-up" immediate>`（`when="mount"` でも同じ）
- 一覧の先頭カードを動きなしにする → `<Stagger skip={1}>` または `<Reveal skip>`
- 保存中の `motion-safe:animate-spin` → `className="motion-spin"` または `<Spinner label="保存しています" />`。終わったら今どおり `<Check className="motion-pop" />`
- 番号の丸は `.motion-step-dot`（色は自動でオレンジ）、吹き出しは `<Stagger step={500}>` か `<Reveal index step>`
- 共有シートやトーストの「消える動き」は `<Presence>`
- `data-*` / `onClick` は `<Reveal>` にそのまま渡せます

## 7. 画面のつながり（View Transitions）

Next.js 16.3 からは**設定なしで**使えます（`experimental.viewTransition` はもう不要＝入れないでください）。
対応していないブラウザでは、普通に画面が切り替わるだけです。

### 一覧のサムネ → 詳細の写真

両方の画面で、同じ名前の `<SharedElement>` で写真を包みます。名前には必ず id を入れてください（同じ画面に同じ名前が 2 つあると動きません）。

```tsx
// 一覧のカード
<Link href={`/listings/${item.id}`} transitionTypes={[NAV_FORWARD]}>
  <SharedElement name={vtName("photo", item.id)}>
    <img src={item.photo} alt="" />
  </SharedElement>
</Link>

// 詳細の一番上の写真
<SharedElement name={vtName("photo", item.id)}>
  <img src={item.photo} alt="" />
</SharedElement>
```

- `<SharedElement>` は中の要素 1 つ（`img` や写真の箱）をそのまま包みます。余計なタグは増えません
- 詳細ページのデータを待つ間にローディング表示が出ると、つながりは出ずに普通に切り替わります（先読み済みなら動きます）

### コードでページ移動する時

```tsx
"use client";
import { useRouter } from "next/navigation";
const router = useRouter();
navigateWithTransition(router, `/listings/${id}`);              // 進む
navigateWithTransition(router, "/", { direction: "back" });      // 戻る
```

`<Link>` なら `transitionTypes={[NAV_FORWARD]}` / `transitionTypes={[NAV_BACK]}` を付けるだけです。
（左右にスライドする動きを付けたい時は、Next.js のガイド `node_modules/next/dist/docs/01-app/02-guides/view-transitions.md` の Step 3 を見て、ページ側に `<ViewTransition enter={…}>` を書きます。共通の CSS はまだ入れていません。）

### ページ移動以外の書き換え

```tsx
startViewTransition(() => setTab("compare"));
```

対応していないブラウザや「視差効果を減らす」の人には、ただ中身を実行します。**ページ移動には使わないでください。**

## 8. 「視差効果を減らす」

- CSS：自動です（時間の変数が 0 になり、隠す処理も行いません）。`motion-pop-once` と `motion-highlight`、価格の上下、フラッシュ、チェック、スケルトン、線の描画も動きません（最初から普通に見えます）
- スマホ幅（639px 以下）では、`slide-left` / `slide-right` も下から出る動きになります（横スクロールが出ないように）。PC 幅では今までどおり横から入ります
- JS の起動が遅れても、隠れた要素は **1 秒**で自動的に出ます（保険）
- JS で分岐したい時：

```tsx
const reduced = useReducedMotion();      // React の中
if (prefersReducedMotion()) { … }        // React の外
```

---


## 9. 並べ替え・絞り込みのカード移動：`useFlipList`

カードの順番や一覧が変わったとき、**位置だけ**を `transform: translate3d` で滑らかに移動します（FLIP）。幅や高さは動かしません。

```tsx
"use client";
const ref = useRef<HTMLUListElement>(null);
useFlipList(ref, items.map((item) => item.id));

<ul ref={ref} className="grid gap-3">
  {items.map((item) => (
    <li key={item.id} data-flip-id={item.id}>
      <ListingCard item={item} />
    </li>
  ))}
</ul>
```

- 2 つ目の引数は、並び順のキー配列か、それを文字列にしたものです
- 動くのは `data-flip-id` のある子だけ。差分が 0.5px 未満・画面外・今回初めて出た要素は飛ばしません
- 「視差効果を減らす」では何もしません（いきなり新しい並びになります）

## 10. 価格の変化：`useCountUp` / `<AnimatedPrice>`

値が変わったときだけ、数字をカウントします（標準 320ms、ease-out）。初回はそのまま出ます。

```tsx
"use client";
// 数字だけ欲しいとき
const n = useCountUp(item.price);
<span className="tabular-nums">{Math.round(n).toLocaleString("ja-JP")}円</span>

// 値下げ・値上がりの向きつき
<AnimatedPrice
  value={item.price}
  format={(n) => `${Math.round(n).toLocaleString("ja-JP")}円`}
/>
```

- 値下げは `.motion-price-down`（少し下へ＋薄い緑）、値上がりは `.motion-price-up`（少し上へ＋薄い暖色）。どちらも 1 回だけです
- 向きを固定したいときは `direction="down"` または `"up"`（標準は `"auto"`）
- クラスだけ付けることもできます：`<span className="motion-price-down tabular-nums">81,000円</span>`
- 「視差効果を減らす」では、数字も向きの動きも省略して最終値だけ出します

## 11. 価格推移グラフの線：`.motion-draw-line` / `useLineDraw`

SVG の線を左から右へ描きます。`stroke-dashoffset` だけを動かします。

**CSS だけ（`pathLength="1"` を付ける）：**

```tsx
<path
  className="motion-draw-line"
  pathLength="1"
  data-drawn={inView ? "true" : undefined}
  d="…"
  fill="none"
  stroke="currentColor"
/>
```

**実長を測るフック：**

```tsx
"use client";
const [ref, inView] = useInView<SVGPathElement>();
useLineDraw(ref, { inView });
<path ref={ref} d="…" fill="none" stroke="currentColor" />
```

- JS が動く前や「視差効果を減らす」では、最初から描ききった線が見えます
- 時間の標準は 700ms（`--motion-dur-draw` / `MOTION_DURATION.draw`）

## 12. 操作の手応え：`<CheckMark>` / `.motion-flash` / `.motion-skeleton`

### 保存成功のチェック：`<CheckMark>`

線がすっと描かれて、軽く弾みます。保存ボタンのくるくるのあとに差し替える用途です。

```tsx
{saving ? <Spinner label="保存しています" /> : saved ? <CheckMark size={16} label="保存しました" /> : null}
```

クラス `.motion-check-draw` を自分の SVG に付けても同じ動きになります（中の `path` に `pathLength="1"`）。

### ステータス変更のフラッシュ：`.motion-flash` / `.motion-flash-success`

カードを 1 回だけ、ごく小さく弾ませて淡く光らせます。色の層（`::after`）の opacity と `transform` だけなので、配置はずれません。

```tsx
<article className={cn("rounded-xl bg-white", justChanged && "motion-flash-success")}>…</article>
```

- `.motion-flash` はサイトの色（のこすはオレンジ、おくは黄）の薄い光
- `.motion-flash-success` は薄い緑（保存できた・状態が良くなったとき）
- **`.motion-highlight` との違い**：`.motion-highlight` は「通知から開いたこのカード」を 1.6 秒かけて示す目印。`.motion-flash` は、いま操作した・状態が変わったことの短い手応え（約 400ms）です。どちらも `::after` を使うので、同じ箱には重ねないでください
- もう一度動かしたいときは、クラスを外して付け直すか `key` を変えます

### 読み込み中の仮カード：`.motion-skeleton`

opacity だけが 0.45↔0.85 でふわっと呼吸します。大きさは変わりません。

```tsx
<div className="motion-skeleton h-24 rounded-xl bg-black/10" aria-hidden />
```

「視差効果を減らす」では、途中の明るさで止まったままです。

## 注意（スマホで滑らかに動かすために）

1. 動かすのは `transform` と `opacity` だけ。`top` `left` `width` `height` `margin` `box-shadow` を動かさない（`motion-lift` の影は PC だけ）
2. 一度にたくさん動かさない。時間差は 10 件まで（それ以降は同時に出ます）
3. 長いリストの全部に `<Reveal>` を付けない。最初の 1 画面ぶんだけ、または `<Stagger>` 1 つで
4. `filter: blur()` や `backdrop-filter` のアニメはしない（スマホで重い）
5. `<Reveal>` の箱に、自分で `animation` を付けない（出る動きとぶつかります）。押す・浮くのクラスは同じ箱でも大丈夫です

## ファイル一覧

| ファイル | 中身 |
|---|---|
| `tokens.ts` | 時間・カーブ・距離などの値 |
| `motion.css` | CSS 変数とクラス（layout で 1 回だけ読み込み） |
| `shared.ts` | `vtName`・`staggerStyle`・`NAV_FORWARD` / `NAV_BACK`（サーバーでも使える） |
| `use-in-view.ts` | `useInView`・`useReveal`・`observeInView`（共有の監視役） |
| `reveal.tsx` | `<Reveal>`・`<Stagger>` |
| `presence.tsx` | `<Presence>`・`usePresence`（消える動き） |
| `step-dots.tsx` | `<StepDots>`（ステップの丸） |
| `merge-refs.ts` | `useMergedRef`（ref を 2 つにまとめる） |
| `spinner.tsx` | `<Spinner>`（保存中のくるくる） |
| `collapse.tsx` | `<Collapse>`・`useCollapse` |
| `pop.ts` | `usePop` |
| `flip.ts` | `useFlipList`（並べ替えの移動） |
| `price.tsx` | `useCountUp`・`<AnimatedPrice>` |
| `line-draw.ts` | `useLineDraw` |
| `feedback.tsx` | `<CheckMark>` |
| `view-transition.tsx` | `<SharedElement>`・`navigateWithTransition`・`startViewTransition`・`supportsViewTransitions` |
| `reduced-motion.ts` | `useReducedMotion`・`prefersReducedMotion` |
| `motion-boot.tsx` / `motion-ready.tsx` | `<MotionBoot>`（layout に入れ済み） |
| `index.ts` | まとめて読み込む入口 |

## 第3弾（おく）

- `<NavProgress />`：ページ移動中だけ上に出る細いバー（layout に 1 回、Suspense の中）。
- `<ToastHost />` + `showToast("コピーしました")`：下からスッと出るお知らせ。
- `<PageTransition>`：`transitionTypes={[NAV_FORWARD]}` で右から、`NAV_BACK` で左から中身が入れ替わる。
- `.motion-tab-indicator`：タブの下地を `translateX` ですべらせる。
- `.motion-photo-hover` + `.motion-photo-zoom`：PC はホバーで少しズーム、スマホは押すと少し縮む。
- `.motion-slide-track`：写真を横一列に並べて transform で送る（`data-dragging` 中は追従）。
- `.motion-chart-tip`：グラフの点のツールチップ。
- どれも transform と opacity だけ。「視差効果を減らす」では止まります。

---

## 13. 第3弾・共通部品（あられ）

> **似た名前の CSS クラスについて**（2組あります。混ぜて使わないでください）
>
> | 用途 | きなこ版（おくの画面で使用中） | あられ版（hook とセット） |
> |---|---|---|
> | タブの下線 | `.motion-tab-indicator` | `.motion-tabs-indicator`（`<SlideTabs>`） |
> | 写真のトラック | `.motion-slide-track` | `.motion-gallery-track`（`useSwipeGallery`） |
> | グラフの吹き出し | `.motion-chart-tip` | `.motion-chart-tooltip`（`useChartTooltip`） |
>
> おくはきなこ版のまま使います。のこすはあられ版を、対応する hook と組み合わせて使います。

きなこさんの第3弾（`NavProgress` / `ToastHost` + `showToast` / `PageTransition` / `.motion-photo-hover` など、上の「第3弾（おく）」）に**足す**部品です。同じものは作っていません。
すべて `transform` と `opacity` だけで動き、「視差効果を減らす」では動かず即切り替わります。どれもまだ画面には組み込んでいません（使う人が組み込みます）。

### 13.1 コードでページ移動：`useViewTransition()`

```tsx
"use client";
const vt = useViewTransition();
vt.navigate(`/listings/${id}`);                 // 進む（一覧 → 詳細）
vt.navigate("/", { direction: "back" });         // 戻る
vt.start(() => setTab("compare"));               // ページ移動ではない書き換えをつなげる
```

- `navigateWithTransition(router, href)` と同じ動きです。非対応ブラウザと「視差効果を減らす」では、つながりの印を付けずに普通に移動します
- 素の CSS で名前を付けたい要素は `style={vtStyle("photo", item.id)}`（`<SharedElement>` が使えない時用。1 画面に同じ名前を 2 つ置かない）
- ページ全体（root）の入れ替えは 180ms（`--motion-dur-vt`）の短いクロスフェードです

### 13.2 写真のスワイプ：`useSwipeGallery`

指に合わせて横に付いてきて、離すとスナップします。縦スクロールは邪魔しません。端では引っぱっても少ししか動きません。

```tsx
const g = useSwipeGallery({ count: photos.length, onChange: (i) => {} });
<div className="motion-gallery-viewport" {...g.viewportProps}>
  <div className="motion-gallery-track" ref={g.trackRef}>
    {photos.map((p) => (
      <div className="motion-gallery-slide" key={p.url}><img src={p.url} alt={p.alt} /></div>
    ))}
  </div>
</div>
<button disabled={!g.canPrev} onClick={g.prev}>前へ</button>
```

- `g.index` / `g.setIndex(i)` / `g.next()` / `g.prev()`。枠にフォーカスがあれば ← → キーも使えます
- 50px 以上動かすか、速くはじくと次へ（`threshold` で変更可）。ドラッグ直後のクリックは無視されます
- きなこさんの `.motion-slide-track` を使っている画面はそのままで大丈夫です（こちらは別クラス）

### 13.3 タブ：`<SlideTabs>`

```tsx
const tabs = [{ id: "all", label: "すべて" }, { id: "live", label: "出品中" }];
<SlideTabs ariaLabel="表示の切り替え" value={tab} onChange={setTab} tabs={tabs} idPrefix="lib" tabClassName="px-4 py-2" />

// 中身もスライドさせたい時
const dir = useTabDirection(tabs.map((t) => t.id), tab);
<div key={tab} role="tabpanel" id={`lib-panel-${tab}`} className="motion-tab-panel" data-dir={dir}>…</div>
```

- `role=tablist / tab`、`aria-selected`、← → Home End キーに対応。選ばれたタブの下に細い線が `translateX` + `scaleX` ですべります
- 線の色は `color`（currentColor）か `--motion-tabs-indicator-color`、太さは `--motion-tabs-indicator-height`

### 13.4 グラフの点に触れる：`useChartTooltip`

純粋 SVG の折れ線グラフ用です。SVG は幅 100%・高さ auto（viewBox と同じ縦横比）にしてください。

```tsx
const t = useChartTooltip(points, { viewBoxWidth: 320, labels });   // points = [{ x, y }]（viewBox の座標）
<div className="relative">
  <svg viewBox="0 0 320 120" {...t.svgProps}>
    …
    {t.active !== null && <circle cx={points[t.active].x} cy={points[t.active].y} r="4" />}
  </svg>
  <div className="motion-chart-tooltip" data-active={t.active !== null} data-align={t.position?.align} style={t.tooltipStyle}>
    <div className="motion-chart-tooltip-body">{t.active !== null && `${dates[t.active]}　${yen(prices[t.active])}`}</div>
  </div>
</div>
```

- 横位置がいちばん近い点を選びます。タッチは離しても残り、外をタップするか Esc で消えます
- 点を `tabIndex` で選ばせたい時は `<circle {...t.getPointProps(i)} />`。吹き出しは opacity で出入りします

### 13.5 数字のカウントアップ（統計）

新しい部品はありません。`useCountUp`（10 章）をそのまま使ってください。最初の表示はそのまま、値が変わった時だけ数えます。

```tsx
const shown = useCountUp(savedCount);              // 値が変わった時だけ
const first = useCountUp(watchingCount, { animateInitial: true });   // 開いた時にも 0 から数えたい時
<span className="tabular-nums">{Math.round(shown)}</span>
```

### 13.6 カード写真・スケルトンの切り替え

- カード写真のホバー拡大・タップの沈みは、きなこさんの `.motion-photo-hover` + `.motion-photo-zoom`
- スケルトン → 本物は、`.motion-skeleton`（12 章）と `.motion-crossfade`（5 章。本物の側に付ける）

### ファイル（第3弾・共通部品）

| ファイル | 中身 |
|---|---|
| `gallery.ts` | `useSwipeGallery`・`resolveSwipe`・`dampEdge`・`clampIndex` |
| `tabs.tsx` | `<SlideTabs>`・`useTabDirection`・`tabDirection` |
| `chart-tooltip.ts` | `useChartTooltip`・`nearestPointIndex` |
| `view-transition.tsx` | `useViewTransition` を追加 |
| `shared.ts` | `vtStyle` を追加 |

## 14. 第4弾・共通部品（あられ）

第4弾の部品です。**ページへの組み込みは、各サイトの担当（おく＝きなこさん、のこす＝もなかさん）が行います。** 使わないページでは何も実行されません（CSS が置かれているだけ）。守りごとは今までどおり：動かすのは `transform` と `opacity` だけ、「視差効果を減らす」では全部止まる（状態は即座に切り替わる）、動きは控えめ。すべて `@/lib/motion` から import できます。

### 14.1 スクロールで段階的に出る：`<SectionReveal>` と、背景の色味：`<ScrollTint>`

```tsx
import { SectionReveal, ScrollTint } from "@/lib/motion";

<SectionReveal className="grid gap-4">          {/* 画面に入るたび、直接の子が上から順に出る */}
  <h2>最近の保存</h2>                            {/* 1 番目＝見出し */}
  <p>説明</p>
  <ul>…</ul>
</SectionReveal>

<ScrollTint from="#fde68a" to="#bae6fd" max={0.06} />   {/* app/layout.tsx の <body> に 1 つ */}
```

- `<SectionReveal>` は既存の `<Stagger>` の「入るたびに出る」版（`once={false}`、`step={70}` が標準、タグは `section`）。**一度だけでよい所は `once`、先頭の見えている部分は `skip` / `immediate` を付けて**ください。ずらすのは最初の 10 件まで
- `<ScrollTint>` は画面いっぱいの色の層（`aria-hidden`、タップは通ります）。**`background-color` は動かさず、層の `opacity` だけ**が、CSS の `animation-timeline: scroll()` で変わります（スクロールを監視する JS はありません）。非対応のブラウザ・「視差効果を減らす」では、動かず `from` の色味がうすく付いたままです
- 層は標準で内容の**後ろ**（`z-index: -1`）。`<body>` や `<html>` に背景色があって隠れる時は `layer="front"`（`max` が小さいので文字は読めます）
- 置き場所は絞ってください：`<ScrollTint>` は 1 サイト 1 つ、`<SectionReveal>` はトップや大きな説明ページの主なセクションだけ。一覧のカード（`<Stagger>`）には使いません

### 14.2 ヒーロー：`<KenBurns>` と `<HeroHeading>`

```tsx
import { KenBurns, HeroHeading, heroStyle } from "@/lib/motion";

<KenBurns className="relative aspect-[4/3]" seconds={22}>        {/* direction: "in"(標準) "out" "pan-left" "pan-right" */}
  <Image src={hero} alt="" fill priority className="object-cover" />
</KenBurns>

<HeroHeading className="text-3xl font-bold">{"大切な1台を、\nのこしておく。"}</HeroHeading>   {/* by="line"(標準) "word" "char" */}
<p className="motion-hero-in" style={heroStyle(2)}>サブコピー</p>   {/* 見出しの後に続けて出す */}
```

- `<KenBurns>` は中の写真を **1 回だけ**ゆっくり拡大（`scale 1 → 1.1`、22 秒、くり返さない）。枠からはみ出た所は隠れます。LCP の写真に付けても問題ありません（transform だけ）
- `<HeroHeading>` は行（または単語・1 文字）が下から順にふわっと（`translateY` + `opacity`、560ms、70ms ずつ）。最初の HTML から CSS だけで動くので JS の待ちはありません。時間差は最初の 8 個まで。読み上げ・検索には 1 つの見出しとして伝わります。**`by="char"` は短いキャッチコピー（20 字ほど）まで**
- 見出しが LCP になるページでは、`by="line"`（2〜3 行）にして長くしないでください（出るまでの遅れ ≒ 560ms + 70ms × 行数）

### 14.3 保存ボタン：`<SaveButton>` / `useSaveButton`

```tsx
import { SaveButton } from "@/lib/motion";

<SaveButton onClick={() => saveListing(id)} className="rounded-xl bg-orange px-5 py-3 text-white">のこす</SaveButton>
// labels={{ saving: "保存中", done: "のこしました", error: "失敗しました" }}、onSuccess / onError も使えます
```

- 押す → くるくる「保存中」→ チェックが描かれて「保存しました」→ 約 1.4 秒で元の文言へ。`onClick` は async OK（reject / throw で失敗表示 → 約 1.8 秒で戻る）
- 4 つの文言を同じ場所に重ねるので、状態が変わってもボタンの幅は変わりません（CLS なし）。保存中・チェック中の二重押しは無視。`aria-busy` と `aria-live="polite"` で読み上げます（`disabled` にしないのでフォーカスは残ります）
- 見た目（色・角丸・余白）は `className` で。自分でボタンを作る時は `const s = useSaveButton(); onClick={() => s.run(() => save())}` と `s.state`（`idle | saving | done | error`）が使えます。保存が一瞬で終わっても「保存中」は最低 350ms 見せます（「視差効果を減らす」では 0）

### 14.4 カードの浮き上がり：`.motion-card-lift`

```tsx
<li className="motion-card-lift rounded-2xl bg-white …">…</li>
```

- **PC（`@media (hover:hover) and (pointer:fine)`）**：ホバーで 4px 浮き、影がふわっと出る。影は `::before` の `opacity` で出し入れするので `box-shadow` は動きません
- **スマホ（`hover:none`）**：押している間 `scale(0.972)` ではっきり沈み、影の層も少し濃くなる。離すと戻ります
- 既存の `.motion-lift`（`box-shadow` を動かす古い版）とは**同時に使わない**でください。`::before` を自分で使っているカードや、`.motion-highlight` / `.motion-flash` を付けるカード（`::after` を使う）はそのまま併用できますが、`::before` を使うカードには付けません。`.motion-photo-hover`（写真のズーム）とは併用 OK
- 一覧が長い時は、カードの数だけ付いても重くなりません（ホバー・タップの時だけ動きます）

### 14.5 分布バー：`<DistributionBar>`

```tsx
import { DistributionBar } from "@/lib/motion";

<DistributionBar
  min={minPrice} max={maxPrice}
  range={[p25, p75]}          // 色をつける帯（省略すると全体）
  median={median}             // 細い目印（省略可）
  value={myPrice}             // 自分の車のマーカー（省略可）
  label="同じ車種の相場は 80万〜240万円。この車は 130万円"   // 必須（読み上げ用）
/>
```

- 画面に入る（30% 見える）と、棒が左から `scaleX` で伸び、約 0.4 秒おくれてマーカーが `translateX` ですべり、ばねで少し行き過ぎて止まります（一度だけ）
- 棒の高さは CSS で決まっているので CLS はありません。JS なし・「視差効果を減らす」では、最初から完成した形で出ます。色・高さは `--motion-dist-fill` / `--motion-dist-marker` / `--motion-dist-track` / `--motion-dist-height`
- 左右に 12px の余白が付き、はみ出た分は切られます（マーカーの箱が右へずれても横スクロールが出ないように）。`min` と `max` が同じ・数字が壊れている時は、マーカーを中央に置いて落ちません

### 14.6 フローティングラベルと震え：`<FloatingField>` / `useShake`

```tsx
import { FloatingField, useShake } from "@/lib/motion";

<FloatingField label="お名前" name="name" autoComplete="name" required
  error={errors.name} className="rounded-xl border px-3" />
<FloatingField as="textarea" rows={4} label="お問い合わせ内容" name="body" hint="500 文字まで" />

const sh = useShake();   // 好きな要素に：<form {...sh.props} onSubmit={…{ sh.shake(); }}>
```

- ラベルは欄の中にあり、フォーカス・入力済みで `translateY` + `scale(0.76)` で上に浮きます（`:placeholder-shown` を使うので、`value` でも `defaultValue` でも動きます。`className` は input 本体に付きます）
- `error` が付く（または `shake` の数字を増やす）と、欄が小さく震え（`translateX` ±5px、360ms）、`aria-invalid` と `role="alert"` が付きます。続けて押しても毎回震えます
- エラー文の行は最初から高さを確保してあるので、エラーが出ても画面はずれません

### 14.7 消す動き：`useExit`（`useFlipList` と組み合わせる）

高さは動かしません。**消すカードを透明に・少し小さくして（opacity + transform）→ 終わったら本当に外す → 残りを `useFlipList` が transform で寄せる**、の 3 段階です。

```tsx
const ref = useRef<HTMLUListElement>(null);
useFlipList(ref, items.map((i) => i.id));                               // 既存（9 章）
const exit = useExit<string>({ onDone: (id) => setItems((xs) => xs.filter((x) => x.id !== id)) });

<ul ref={ref}>
  {items.map((item) => (
    <li key={item.id} data-flip-id={item.id} {...exit.itemProps(item.id)}>
      <button onClick={() => exit.remove(item.id)}>削除</button>
    </li>
  ))}
</ul>
```

- `exit.remove(id)` で 220ms の退場 → `onDone(id)` が呼ばれる（ここで state から外す／API を呼ぶ）。同じカードを 2 回押しても 1 回だけ。画面を離れたらタイマーは止まります
- 退場中は `data-exit` と `aria-hidden` が付き、タップを受けません。「視差効果を減らす」ではその場で `onDone` を呼びます
- 費用：退場も寄せ（FLIP）も transform だけで、高さや `grid-template-rows` は動かしません。寄せはカード 1 枚ごとに 1 回 `getBoundingClientRect` を測るので、**一度に出ているカードが数十枚までの一覧**で使ってください
- 今回 `useFlipList` を直しました：前回の位置を「画面」ではなく「ページ全体」の座標で覚えるようにしたので、並べ替え・削除の前にスクロールしても、カードが遠くから飛んでくることはありません（既存の使い方は変わりません）

### 14.8 トップへ戻る：`<BackToTop>`

```tsx
<BackToTop />     {/* app/layout.tsx の <body> に 1 つ。threshold={480} label="ページの一番上へ戻る" */}
```

- 480px 以上スクロールすると下からふわっと現れ（`opacity` + `translateY`）、押すとなめらかに一番上へ。「視差効果を減らす」では一瞬で戻ります
- スクロールの値を読むだけでレイアウトは測りません。出る・消えるが切り替わる時にしか描き直しません。隠れている間は押せず、フォーカスも来ません（`inert`）
- 画面右下に固定（44px、押しやすい大きさ）。トーストなど下に出る物とぶつかる時は `--motion-totop-bottom`（標準 16px）で上げ、色は `className` か `--motion-totop-bg` / `--motion-totop-fg` で

### 14.9 比較・相場カードの写真の共有要素遷移（新しい部品はありません）

7 章の `vtStyle()` をそのまま使います。一覧のサムネと、移動先の写真に**同じ名前**を付けるだけです。

```tsx
import { vtStyle, useViewTransition } from "@/lib/motion";

const vt = useViewTransition();
// 比較カード
<img src={car.photo} alt="" style={{ ...vtStyle("cmp-photo", car.id), viewTransitionClass: "motion-morph" }} />
// 相場カード
<img src={car.photo} alt="" style={{ ...vtStyle("mkt-photo", car.id), viewTransitionClass: "motion-morph" }} />
// 移動：<Link href={`/listings/${car.id}`} transitionTypes={["nav-forward"]}> か vt.navigate(`/listings/${car.id}`)
// 詳細の一番上の写真にも、同じ vtStyle("cmp-photo", car.id)（相場から来る時は "mkt-photo"）
```

- **同じ画面に同じ名前が 2 つあると動きません。** 名前に id を入れ、同じ車が比較と相場の両方に出るなら、`cmp-photo` と `mkt-photo` のように接頭語を分けてください
- 詳細ページの名前は、**どこから来たかで合わせる**必要があります。名前が合わないだけなら普通に切り替わるだけで、壊れません
- `viewTransitionClass: "motion-morph"` を付けると、`<SharedElement>` と同じ長さ・カーブ（400ms、emphasized）になります（付けなくても動きます）。非対応のブラウザ・「視差効果を減らす」では、ただ画面が切り替わります
- カードが何十枚もある一覧では、**タップされたカードだけ**に名前を付ける（`onClick` で state に入れて、その 1 枚だけ `vtStyle`）と軽くなります

### CSS クラスと CSS 変数（第4弾）

| 追加したもの | 用途 |
|---|---|
| `.motion-scroll-tint` | `<ScrollTint>`（`--motion-tint-from` / `-to` / `-max`） |
| `.motion-kenburns`（`data-kenburns`） | `<KenBurns>`（`--motion-dur-kenburns`） |
| `.motion-hero-heading` / `.motion-hero-piece` / `.motion-hero-in` | `<HeroHeading>`、見出しの後に続けて出す要素（`--motion-hero-step`、`--motion-dur-hero`） |
| `.motion-save-btn` / `.motion-save-layer` / `.motion-save-check` | `<SaveButton>`（`data-state`） |
| `.motion-card-lift` | カードの浮き上がり（`--motion-card-shadow`） |
| `.motion-dist` / `-track` / `-band` / `-fill` / `-median` / `-slider` / `-marker` | `<DistributionBar>`（`--motion-dur-dist`） |
| `.motion-field-wrap` / `.motion-field` / `-control` / `-label` / `-msg`、`[data-shake]` | `<FloatingField>`、`useShake`（`--motion-dur-shake`、`--motion-field-accent` / `-error`） |
| `[data-exit]` | `useExit` の退場（`--motion-dur-exit`） |
| `.motion-totop` | `<BackToTop>` |
| `.motion-visually-hidden` | 読み上げ専用の文字（`aria-live` 用） |

### ファイル（第4弾）

| ファイル | 中身 |
|---|---|
| `section-reveal.tsx` | `<SectionReveal>` |
| `scroll-tint.tsx` | `<ScrollTint>`（サーバーでも使える） |
| `hero.tsx` | `<KenBurns>`・`<HeroHeading>`・`splitHeading`・`heroStyle`（サーバーでも使える） |
| `save-button.tsx` / `save-state.ts` | `<SaveButton>`・`useSaveButton` / 状態の流れ（`saveReducer`） |
| `distribution.tsx` | `<DistributionBar>`・`distPosition`・`distBand` |
| `field.tsx` | `<FloatingField>`・`useShake` |
| `exit.ts` | `useExit`・`exitDelay` |
| `back-to-top.tsx` | `<BackToTop>`・`shouldShowTop` |
| `flip.ts` | `useFlipList` がページ全体の座標で位置を覚えるように修正 |
