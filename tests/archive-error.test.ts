import test from "node:test";
import assert from "node:assert/strict";
import { archiveErrorNotice, archiveErrorReason } from "../lib/archive-error";

test("取り込み失敗の理由を4つに分ける", () => {
  assert.equal(archiveErrorReason("トヨタ"), "bad-url");
  assert.equal(archiveErrorReason("https://example.com/car/1", "x"), "unsupported");
  assert.equal(archiveErrorReason("https://www.carsensor.net/usedcar/search.php", "カーセンサー・グーネット・カババ・ヤフオクの中古車詳細URLを貼ってください。一覧ページはそのままでは保存できません。"), "bad-url");
  assert.equal(archiveErrorReason("https://www.goo-net.com/usedcar/spread/goo/13/700100.html", "掲載ページへ接続できませんでした。通信状況を見て、もう一度試してください。"), "temporary");
  assert.equal(archiveErrorReason("https://www.carsensor.net/usedcar/detail/AU1/index.html", "この掲載はすでに終了しています"), "ended");
  assert.equal(archiveErrorReason("https://page.auctions.yahoo.co.jp/jp/auction/x1", "中古車ではないようです。"), "bad-url");
});

test("案内文は理由＋次にすること", () => {
  assert.match(archiveErrorNotice("unsupported"), /^対応していないサイトです。カーセンサー/);
  assert.equal(archiveErrorNotice("temporary", "掲載ページを取得できませんでした。"), "いまは読み取れません（掲載ページを取得できませんでした）。サイトの混雑や通信のせいかもしれません。少し時間をおいて、もう一度貼ってください。");
});

test("共有テキストから最初のURLだけを取り出す", async () => {
  const { pickUrl, archiveErrorReason } = await import("../lib/archive-error");
  assert.equal(pickUrl("トヨタ プリウス https://www.goo-net.com/usedcar/spread/goo/13/700100.html 見てね"), "https://www.goo-net.com/usedcar/spread/goo/13/700100.html");
  assert.equal(pickUrl("「車」（https://www.carsensor.net/a）"), "https://www.carsensor.net/a");
  assert.equal(pickUrl("  ｈｔｔｐｓ://www.carsensor.net/x "), "https://www.carsensor.net/x");
  assert.equal(pickUrl("トヨタ"), "トヨタ");
  assert.equal(archiveErrorReason("車名 https://example.com/1"), "unsupported");
});
