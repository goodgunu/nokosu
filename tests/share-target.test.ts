import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import manifest from "../app/manifest";
import { sharedListingUrl } from "../lib/share-target";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");

const CS = "https://www.carsensor.net/usedcar/detail/AU7290039473/index.html";
const GOO = "https://www.goo-net.com/usedcar/spread/goo/10/700030081330260830001.html";

test("共有の url パラメータから掲載URLを取り出す", () => {
  assert.equal(sharedListingUrl({ url: CS + "?x=1" }), CS);
});

test("本文に混ざったURLと、Androidがよく送る title+text の形からも取り出す", () => {
  assert.equal(
    sharedListingUrl({ text: `この車 ${GOO}?a=b を見て` }),
    GOO,
  );
  assert.equal(
    sharedListingUrl({
      title: "中古車をシェア",
      text: "https://auctions.yahoo.co.jp/jp/auction/l1248344941",
    }),
    "https://auctions.yahoo.co.jp/jp/auction/l1248344941",
  );
  assert.equal(
    sharedListingUrl({
      title: "AU7290039473",
      text: "カーセンサーの車",
    }),
    CS,
  );
});

test("url が対応外でも、text にあればそちらを使う。どれにも無ければ null", () => {
  assert.equal(
    sharedListingUrl({
      url: "https://example.com/car/x",
      text: `これ ${CS}`,
    }),
    CS,
  );
  assert.equal(sharedListingUrl({ title: "Hello", text: "world" }), null);
  assert.equal(sharedListingUrl({}), null);
});

test("マニフェストに GET の share_target がある", () => {
  const target = manifest().share_target;
  assert.ok(target);
  assert.equal(target?.action, "/share-target");
  assert.equal((target?.method || "GET").toUpperCase(), "GET");
  assert.equal(target?.params.title, "title");
  assert.equal(target?.params.text, "text");
  assert.equal(target?.params.url, "url");
});

test("車の詳細に、おくへの静かな案内がある。共有ページはログインが要る", () => {
  const detail = read("components/listing-screen.tsx");
  assert.match(detail, /この車のパーツは、おくで残せるよ/);
  assert.match(detail, /https:\/\/oku-bice\.vercel\.app/);
  const gate = read("components/account-provider.tsx");
  assert.match(gate, /\/share-target/);
});
