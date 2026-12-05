// サーバーでもそのまま使える部品（"use client" なし）。動きは CSS だけで、最初の表示から始まります。
import { Fragment, type ComponentPropsWithoutRef, type CSSProperties, type ElementType, type ReactNode } from "react";

export type KenBurnsDirection = "in" | "out" | "pan-left" | "pan-right";

export type KenBurnsProps = ComponentPropsWithoutRef<"div"> & {
  /** "in" ゆっくり寄る（標準） / "out" ゆっくり引く / "pan-left" "pan-right" ゆっくり横へ */
  direction?: KenBurnsDirection;
  /** 動きの時間（秒。標準 22） */
  seconds?: number;
  children?: ReactNode;
};

/**
 * ヒーロー写真のゆっくりしたズーム（Ken Burns 風）。中の写真（<img> / next/image）を transform で動かします。
 * 1 回だけゆっくり動いて止まります（くり返しません）。枠からはみ出た所は隠れます。
 * 「視差効果を減らす」の人には動きません。
 *
 * <KenBurns className="relative aspect-[4/3]"><Image src={…} alt="" fill priority className="object-cover" /></KenBurns>
 */
export function KenBurns({ direction = "in", seconds = 22, className, style, children, ...rest }: KenBurnsProps) {
  const s = { ...style, "--motion-dur-kenburns": `${Math.max(4, seconds)}s` } as CSSProperties;
  return (
    <div {...rest} data-kenburns={direction} className={className ? `motion-kenburns ${className}` : "motion-kenburns"} style={s}>
      {children}
    </div>
  );
}

export type HeroSplit = "line" | "word" | "char";

/** 最大の分割数（長い文章で DOM が増えすぎないように） */
export const HERO_MAX_PIECES = 40;
/** 時間差をつけるのは最初の何個までか（それ以降は同じタイミング。LCP を遅らせないため） */
export const HERO_STAGGER_MAX = 8;

/**
 * 見出しの文字列を、出す単位に分けます。
 * "line"：改行（\n）ごと / "word"：空白ごと / "char"：1 文字ずつ（空白は除く。短いキャッチコピー向け）
 */
export function splitHeading(text: string, by: HeroSplit = "line"): string[] {
  const src = String(text ?? "");
  let parts: string[];
  if (by === "char") parts = Array.from(src.replace(/\s+/g, ""));
  else if (by === "word") parts = src.split(/\s+/);
  else parts = src.split(/\r?\n/);
  return parts.map((p) => p.trim()).filter(Boolean).slice(0, HERO_MAX_PIECES);
}

/** i 番目の部品の順番（CSS 変数 --motion-i に入る値）。HERO_STAGGER_MAX で頭打ち */
export function heroIndex(i: number): number {
  return Math.max(0, Math.min(Math.floor(i) || 0, HERO_STAGGER_MAX));
}

/** .motion-hero-in を付けた他の要素（サブコピー・ボタン）の順番指定。<p className="motion-hero-in" style={heroStyle(2)}> */
export function heroStyle(index: number, extra?: CSSProperties): CSSProperties {
  return { ...extra, ["--motion-i" as string]: heroIndex(index) } as CSSProperties;
}

export type HeroHeadingProps = Omit<ComponentPropsWithoutRef<"h1">, "children"> & {
  /** 見出しの文字列。by="line" なら "\n" で改行を入れます */
  children: string;
  /** どの単位で出すか（標準 "line"） */
  by?: HeroSplit;
  /** h1（標準）/ h2 など */
  as?: ElementType;
  /** 最初の遅れ（ミリ秒） */
  delay?: number;
};

/**
 * ヒーローの見出し。行（または単語・1 文字）が下から順にふわっと出ます（transform + opacity）。
 * 読み上げ・検索には 1 つの見出しとして伝わります（aria-label に全文）。
 *
 * <HeroHeading className="text-3xl font-bold">{"大切な1台を、\nのこしておく。"}</HeroHeading>
 * <p className="motion-hero-in" style={heroStyle(2)}>サブコピー</p>
 */
export function HeroHeading({ children, by = "line", as, delay, className, style, ...rest }: HeroHeadingProps) {
  const Tag = (as ?? "h1") as ElementType;
  const pieces = splitHeading(children, by);
  const label = pieces.join(by === "char" ? "" : " ");
  const s = (delay != null ? { ...style, "--motion-delay": `${delay}ms` } : style) as CSSProperties | undefined;
  return (
    <Tag {...rest} aria-label={label} className={className ? `motion-hero-heading ${className}` : "motion-hero-heading"} style={s}>
      {pieces.map((p, i) => (
        <Fragment key={`${i}-${p}`}>
          <span aria-hidden="true" data-by={by} className="motion-hero-piece" style={{ ["--motion-i" as string]: heroIndex(i) } as CSSProperties}>
            {p}
          </span>
          {by === "word" && i < pieces.length - 1 ? " " : null}
        </Fragment>
      ))}
    </Tag>
  );
}
