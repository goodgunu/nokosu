import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BackToTop, shouldShowTop, topScrollBehavior } from "../lib/motion/back-to-top";
import { distBand, distPosition, DistributionBar } from "../lib/motion/distribution";
import { EXIT_DURATION, exitDelay } from "../lib/motion/exit";
import { FloatingField, shakeAttr } from "../lib/motion/field";
import { heroIndex, HeroHeading, HERO_MAX_PIECES, HERO_STAGGER_MAX, KenBurns, splitHeading } from "../lib/motion/hero";
import { SaveButton } from "../lib/motion/save-button";
import { resolveSaveTiming, saveAnnouncement, saveReducer, SAVE_TIMING, type SaveEvent, type SaveState } from "../lib/motion/save-state";
import { ScrollTint } from "../lib/motion/scroll-tint";
import * as motion from "../lib/motion";

const css = readFileSync(new URL("../lib/motion/motion.css", import.meta.url), "utf8");
const batch4Css = css.slice(css.indexOf("第4弾・共通部品"));

// ---------- 保存ボタンの状態遷移 ----------
function run(events: SaveEvent[], start: SaveState = "idle"): SaveState {
  return events.reduce(saveReducer, start);
}

test("保存ボタン：idle → saving → done → idle の流れ", () => {
  assert.equal(run(["press"]), "saving");
  assert.equal(run(["press", "resolve"]), "done");
  assert.equal(run(["press", "resolve", "reset"]), "idle");
});

test("保存ボタン：失敗は error になり、reset で戻る。error からは押し直せる", () => {
  assert.equal(run(["press", "reject"]), "error");
  assert.equal(run(["press", "reject", "reset"]), "idle");
  assert.equal(run(["press", "reject", "press"]), "saving");
});

test("保存ボタン：保存中・チェック中の二重押しや、関係ない合図は無視される", () => {
  assert.equal(run(["press", "press"]), "saving");
  assert.equal(run(["press", "resolve", "press"]), "done");
  assert.equal(run(["resolve"]), "idle");
  assert.equal(run(["reject"]), "idle");
  assert.equal(run(["press", "resolve", "reject"]), "done");
});

test("保存ボタン：「視差効果を減らす」では保存中の最低時間がなくなり、状態の表示時間は残る", () => {
  const normal = resolveSaveTiming(false);
  const reduced = resolveSaveTiming(true);
  assert.equal(normal.minSavingMs, SAVE_TIMING.minSavingMs);
  assert.equal(reduced.minSavingMs, 0);
  assert.equal(reduced.doneMs, normal.doneMs);
  assert.equal(resolveSaveTiming(false, { doneMs: 500 }).doneMs, 500);
  assert.equal(resolveSaveTiming(true, { minSavingMs: 900 }).minSavingMs, 0);
  // 指定なし（undefined）は標準のまま（{ doneMs: undefined } で 0ms にならない）
  const blank = resolveSaveTiming(false, { minSavingMs: undefined, doneMs: undefined, errorMs: undefined });
  assert.deepEqual(blank, SAVE_TIMING);
  assert.equal(resolveSaveTiming(false, { doneMs: -5 }).doneMs, SAVE_TIMING.doneMs);
});

test("保存ボタン：読み上げ文は状態ごとに出る（idle は空）", () => {
  const labels = { saving: "保存中", done: "保存しました", error: "失敗" };
  assert.equal(saveAnnouncement("idle", labels), "");
  assert.equal(saveAnnouncement("saving", labels), "保存中");
  assert.equal(saveAnnouncement("done", labels), "保存しました");
  assert.equal(saveAnnouncement("error", labels), "失敗");
});

test("SaveButton の最初の HTML：idle・aria-busy=false・読み上げ領域あり・4 つの文言が重なる", () => {
  const html = renderToStaticMarkup(h(SaveButton, { onClick: () => {}, className: "x", children: "のこす" }));
  assert.match(html, /data-state="idle"/);
  assert.match(html, /aria-busy="false"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /role="status"/);
  assert.match(html, /type="button"/);
  for (const layer of ["idle", "saving", "done", "error"]) assert.match(html, new RegExp(`data-layer="${layer}"`));
  assert.match(html, /class="motion-save-btn x"/);
});

// ---------- 視差効果を減らす ----------
test("消す動き：「視差効果を減らす」では待たずに 0ms", () => {
  assert.equal(exitDelay(true), 0);
  assert.equal(exitDelay(false), EXIT_DURATION);
  assert.equal(exitDelay(false, 300), 300);
  assert.equal(exitDelay(true, 300), 0);
});

test("トップへ戻る：「視差効果を減らす」では一瞬で戻る。出す位置の判定", () => {
  assert.equal(topScrollBehavior(true), "auto");
  assert.equal(topScrollBehavior(false), "smooth");
  assert.equal(shouldShowTop(0), false);
  assert.equal(shouldShowTop(480), false);
  assert.equal(shouldShowTop(481), true);
  assert.equal(shouldShowTop(100, 50), true);
  assert.equal(shouldShowTop(Number.NaN), false);
});

test("BackToTop の最初の HTML：隠れている（aria-hidden・押せない）", () => {
  const html = renderToStaticMarkup(h(BackToTop));
  assert.match(html, /class="motion-totop"/);
  assert.doesNotMatch(html, /data-visible/);
  assert.match(html, /aria-hidden="true"/);
  assert.match(html, /tabindex="-1"/);
  assert.match(html, /aria-label="ページの一番上へ戻る"/);
});

test("CSS：第4弾の動きは「視差効果を減らす」でぜんぶ止まる", () => {
  const reduce = batch4Css.slice(batch4Css.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
  for (const sel of [
    ".motion-kenburns > *",
    ".motion-hero-piece",
    ".motion-hero-in",
    ".motion-dist-fill",
    ".motion-dist-slider",
    "[data-shake]",
    "[data-exit]",
    ".motion-card-lift:hover",
    ".motion-totop",
    ".motion-field-label",
    ".motion-save-layer",
  ]) {
    assert.ok(reduce.includes(sel), `reduce ブロックに ${sel} がある`);
  }
  // 時間のトークンも 0 になる
  assert.match(batch4Css, /--motion-dur-exit: 0ms/);
  assert.match(batch4Css, /--motion-dur-shake: 0ms/);
  assert.match(batch4Css, /--motion-dur-hero: 0ms/);
  assert.match(batch4Css, /--motion-dur-dist: 0ms/);
});

test("CSS：第4弾は動かすプロパティが transform / opacity だけ（height・width・box-shadow・background-color を動かさない）", () => {
  const transitions = [...batch4Css.matchAll(/transition:([^;]+);/g)].map((m) => m[1]);
  for (const t of transitions) {
    assert.doesNotMatch(t, /\b(height|width|top|left|right|bottom|box-shadow|background|margin|padding|grid-template-rows)\b/, t);
  }
  // keyframes の中にレイアウト・ペイントのプロパティがない
  for (const m of batch4Css.matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?)\n\}/g)) {
    assert.doesNotMatch(m[2], /\b(height|width|top|left|margin|padding|box-shadow|background)\s*:/, `@keyframes ${m[1]}`);
  }
  // 背景の色味は色の層の opacity で変える
  const tint = batch4Css.slice(batch4Css.indexOf("@keyframes motion-tint-out"), batch4Css.indexOf("/* ---------- 14.2"));
  assert.doesNotMatch(tint.replace(/background: var/g, ""), /background-color\s*:/);
  assert.match(tint, /animation-timeline: scroll\(root block\)/);
  // 影は ::before の opacity で出し入れ
  assert.match(batch4Css, /\.motion-card-lift::before\s*\{[^}]*box-shadow[^}]*opacity: 0/);
  // PC のホバーは hover: hover の中だけ
  const hoverAt = batch4Css.indexOf(".motion-card-lift:hover {");
  assert.ok(batch4Css.lastIndexOf("@media (hover: hover) and (pointer: fine)", hoverAt) > batch4Css.lastIndexOf("}\n\n", hoverAt) - 400);
});

// ---------- そのほかの部品 ----------
test("splitHeading：改行・単語・1 文字ごと。空は除き、上限あり", () => {
  assert.deepEqual(splitHeading("大切な1台を、\nのこす。"), ["大切な1台を、", "のこす。"]);
  assert.deepEqual(splitHeading("Save the car", "word"), ["Save", "the", "car"]);
  assert.deepEqual(splitHeading("の こ す", "char"), ["の", "こ", "す"]);
  assert.deepEqual(splitHeading("\n\n"), []);
  assert.equal(splitHeading("あ".repeat(100), "char").length, HERO_MAX_PIECES);
  assert.equal(heroIndex(3), 3);
  assert.equal(heroIndex(99), HERO_STAGGER_MAX);
  assert.equal(heroIndex(-2), 0);
});

test("HeroHeading：読み上げは全文 1 つ、部品は aria-hidden。KenBurns は向きを持つ", () => {
  const html = renderToStaticMarkup(h(HeroHeading, { className: "t", children: "一行目\n二行目" }));
  assert.match(html, /^<h1 /);
  assert.match(html, /aria-label="一行目 二行目"/);
  assert.equal((html.match(/aria-hidden="true"/g) ?? []).length, 2);
  assert.match(html, /--motion-i:1/);
  const kb = renderToStaticMarkup(h(KenBurns, { direction: "pan-left", seconds: 30 }, h("img", { alt: "", src: "/a.jpg" })));
  assert.match(kb, /data-kenburns="pan-left"/);
  assert.match(kb, /--motion-dur-kenburns:30s/);
});

test("分布バー：位置は 0〜1 に収まり、壊れた値でも落ちない", () => {
  assert.equal(distPosition(150, 100, 200), 0.5);
  assert.equal(distPosition(50, 100, 200), 0);
  assert.equal(distPosition(999, 100, 200), 1);
  assert.equal(distPosition(5, 10, 10), 0.5);
  assert.equal(distPosition(Number.NaN, 0, 10), 0.5);
  assert.deepEqual(distBand(undefined, 0, 10), { left: 0, width: 1 });
  assert.deepEqual(distBand([2.5, 7.5], 0, 10), { left: 0.25, width: 0.5 });
  assert.deepEqual(distBand([7.5, 2.5], 0, 10), { left: 0.25, width: 0.5 });
  assert.ok(distBand([5, 5], 0, 10).width >= 0.02);
});

test("DistributionBar の最初の HTML：説明つき、マーカーは value がある時だけ", () => {
  const withValue = renderToStaticMarkup(h(DistributionBar, { min: 100, max: 200, value: 150, median: 120, label: "相場" }));
  assert.match(withValue, /role="img"/);
  assert.match(withValue, /aria-label="相場"/);
  assert.match(withValue, /--_dist-pos:50\.00%/);
  assert.match(withValue, /motion-dist-marker/);
  assert.match(withValue, /motion-dist-median/);
  assert.doesNotMatch(withValue, /data-revealed/);
  const none = renderToStaticMarkup(h(DistributionBar, { min: 100, max: 200, label: "相場" }));
  assert.doesNotMatch(none, /motion-dist-marker/);
});

test("フローティングラベル：label と input が結びつき、エラーは alert・aria-invalid", () => {
  const ok = renderToStaticMarkup(h(FloatingField, { label: "お名前", id: "n", name: "name" }));
  assert.match(ok, /<label for="n" class="motion-field-label">お名前<\/label>/);
  assert.match(ok, /placeholder=" "/);
  assert.doesNotMatch(ok, /aria-invalid/);
  assert.doesNotMatch(ok, /data-shake/);
  const bad = renderToStaticMarkup(h(FloatingField, { label: "お名前", id: "n", error: "必須です" }));
  assert.match(bad, /aria-invalid="true"/);
  assert.match(bad, /role="alert"/);
  assert.match(bad, /aria-describedby="n-msg"/);
  const area = renderToStaticMarkup(h(FloatingField, { label: "内容", id: "b", as: "textarea", rows: 5 }));
  assert.match(area, /<textarea/);
  assert.match(area, /rows="5"/);
});

test("震えの合図：増えるたびに a と b が入れ替わる", () => {
  assert.equal(shakeAttr(0), undefined);
  assert.equal(shakeAttr(1), "a");
  assert.equal(shakeAttr(2), "b");
  assert.equal(shakeAttr(3), "a");
});

test("ScrollTint：色の層は aria-hidden で、濃さは 0〜1 に収まる", () => {
  const html = renderToStaticMarkup(h(ScrollTint, { max: 5, from: "#fff", to: "#000" }));
  assert.match(html, /aria-hidden="true"/);
  assert.match(html, /--motion-tint-max:1/);
  assert.match(html, /data-layer="behind"/);
});

test("index から第4弾の名前がそろって出る", () => {
  for (const name of [
    "SectionReveal", "ScrollTint", "KenBurns", "HeroHeading", "splitHeading", "heroStyle", "SaveButton", "useSaveButton",
    "saveReducer", "DistributionBar", "FloatingField", "useShake", "useExit", "BackToTop",
  ]) {
    assert.equal(typeof (motion as Record<string, unknown>)[name], "function", name);
  }
});
