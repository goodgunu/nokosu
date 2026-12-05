import assert from "node:assert/strict";
import test from "node:test";
import {
  carsensorCodesForRecord,
  carsensorMarketUrl,
  extractCarsensorModelCodes,
  normalizeCarsensorModelCodes,
} from "../lib/carsensor-market-link";
import { parseCarsensorHtml } from "../lib/parse-carsensor";
import { recordFromListing, sanitizeImportedRecord } from "../lib/save-kept";
import type { ArchiveRecord, ParsedListing } from "../lib/types";

// 実ページ（AU7290039473）から抜き出した、コード抽出に必要なhrefだけ。
const realHrefFixture = `
<nav>
  <a href="/usedcar/bAD/s055/index.html">Q5</a>
  <a href="/usedcar/bAD/s055/a46/index.html">2021年モデル</a>
  <a href="/usedcar/bAD/s055/a46/c4601/index.html">40 TDI クワトロ</a>
  <a href="/usedcar/souba/AD_S055/?STID=CS211100&amp;T=1&amp;BODY=D&amp;BKKN=AU7290039473&amp;">相場を見る</a>
</nav>
<ul>
  <a href="/usedcar/bAD/s006/index.html">A3</a>
  <a href="/usedcar/bAD/s016/index.html">A4</a>
  <a href="/usedcar/bAD/s004/index.html">A6</a>
</ul>
`;

test("builds freeword URL from maker+model when codes are absent", () => {
  const url = carsensorMarketUrl({
    maker: "トヨタ",
    model: "86",
    title: "86 2.0 GT",
    sourceUrl: "https://www.carsensor.net/usedcar/detail/AU1000000001/index.html",
  });
  assert.equal(url, `https://www.carsensor.net/usedcar/freeword/${encodeURIComponent("トヨタ 86")}/index.html`);
  assert.ok(url && !url.includes("search.php"));
});

test("uses title when model is missing", () => {
  const url = carsensorMarketUrl({
    maker: "トヨタ",
    model: "",
    title: "プリウス S",
    sourceUrl: "https://www.carsensor.net/usedcar/detail/AU1000000002/index.html",
  });
  assert.equal(url, `https://www.carsensor.net/usedcar/freeword/${encodeURIComponent("トヨタ プリウス")}/index.html`);
});

test("returns null when car model cannot be determined", () => {
  assert.equal(
    carsensorMarketUrl({ maker: "", model: "", title: "x", sourceUrl: "https://www.carsensor.net/usedcar/detail/AU1/index.html" }),
    null,
  );
});

test("never uses Disallow search.php", () => {
  const url = carsensorMarketUrl({
    maker: "日産",
    model: "GT-R",
    title: "GT-R プレミアムエディション",
    sourceUrl: "https://www.goo-net.com/usedcar/foo",
  });
  assert.ok(url?.startsWith("https://www.carsensor.net/usedcar/freeword/"));
  assert.ok(url && !url.includes("search.php"));
});

test("prefers the souba page when maker and model codes are saved", () => {
  const url = carsensorMarketUrl({
    maker: "アウディ",
    model: "Q5",
    title: "Q5 40 TDI",
    sourceUrl: "https://www.carsensor.net/usedcar/detail/AU7290039473/index.html",
    csMakerCode: "AD",
    csModelCode: "055",
  });
  assert.equal(url, "https://www.carsensor.net/usedcar/bAD/s055/souba/");
});

test("ignores invalid codes and falls back to freeword", () => {
  const url = carsensorMarketUrl({
    maker: "トヨタ",
    model: "86",
    title: "86 2.0 GT",
    sourceUrl: "https://www.carsensor.net/usedcar/detail/AU1000000001/index.html",
    csMakerCode: "../",
    csModelCode: "055",
  });
  assert.equal(url, `https://www.carsensor.net/usedcar/freeword/${encodeURIComponent("トヨタ 86")}/index.html`);
  assert.deepEqual(normalizeCarsensorModelCodes("ad", "055"), { csMakerCode: "AD", csModelCode: "055" });
  assert.equal(normalizeCarsensorModelCodes("TOYOTA", "051"), null);
  assert.equal(normalizeCarsensorModelCodes("TO", "s-1"), null);
  assert.equal(normalizeCarsensorModelCodes("TO", ""), null);
});

test("extracts codes from a real-page href fixture, preferring the souba link", () => {
  assert.deepEqual(extractCarsensorModelCodes(realHrefFixture), { csMakerCode: "AD", csModelCode: "055" });
});

test("extracts the dominant /usedcar/bXX/sYYY/ pair when souba is absent", () => {
  const html = `
    <a href="/usedcar/bTO/s051/index.html">プリウス</a>
    <a href="/usedcar/bTO/s051/a123/index.html">モデル</a>
    <a href="/usedcar/bTO/s051/tokyo/index.html">東京</a>
    <a href="/usedcar/bTO/s023/index.html">アルファード</a>
  `;
  assert.deepEqual(extractCarsensorModelCodes(html), { csMakerCode: "TO", csModelCode: "051" });
});

test("does not guess when related model links are equally rare", () => {
  const html = `
    <a href="/usedcar/bAD/s006/index.html">A3</a>
    <a href="/usedcar/bAD/s016/index.html">A4</a>
  `;
  assert.equal(extractCarsensorModelCodes(html), null);
});

test("parseCarsensorHtml keeps codes off when the page has no breadcrumb, and fills them from a fixture", () => {
  const bare = `<!doctype html><html><head>
<title>プリウスの中古車詳細</title>
<script type="application/ld+json">[{"@type":"Product","name":"プリウス","brand":[{"@type":"Thing","name":"トヨタ"},{"@type":"Thing","name":"プリウス"}]}]</script>
</head><body>
<h1>トヨタ プリウス 2.0 G</h1>
<div class="totalPrice"><p class="totalPrice__price">299.8万円</p></div>
<div class="basePrice"><p class="basePrice__price">288.0万円</p></div>
<div class="specWrap"><div class="specWrap__box"><p class="specWrap__box__title">年式</p><p class="specWrap__box__num">2024</p></div></div>
</body></html>`;
  const without = parseCarsensorHtml(bare, "https://www.carsensor.net/usedcar/detail/AU7204587050/index.html");
  assert.equal(without.status, "ok");
  if (without.status === "ok") {
    assert.equal(without.listing.csMakerCode, undefined);
    assert.equal(without.listing.csModelCode, undefined);
  }

  const withCodes = parseCarsensorHtml(
    bare.replace("</body>", `${realHrefFixture}</body>`),
    "https://www.carsensor.net/usedcar/detail/AU7204587050/index.html",
  );
  assert.equal(withCodes.status, "ok");
  if (withCodes.status === "ok") {
    assert.equal(withCodes.listing.csMakerCode, "AD");
    assert.equal(withCodes.listing.csModelCode, "055");
  }
});

function listing(over: Partial<ParsedListing> = {}): ParsedListing {
  return {
    source: "carsensor",
    id: "AU1000000001",
    sourceUrl: "https://www.carsensor.net/usedcar/detail/AU1000000001/index.html",
    title: "86 2.0 GT",
    maker: "トヨタ",
    model: "86",
    color: "",
    totalPrice: "220万円",
    basePrice: "210万円",
    priceYen: 2_200_000,
    expenseNote: "",
    highlights: [],
    sections: [],
    equipment: [],
    photos: [],
    photosTruncated: false,
    shopName: "",
    shopAddress: "",
    shopUrl: "",
    qualityComment: "",
    ...over,
  };
}

test("recordFromListing saves new codes and fills missing ones on a later check", () => {
  const saved = recordFromListing(listing({ csMakerCode: "TO", csModelCode: "051" }), undefined, [], "live");
  assert.equal(saved.csMakerCode, "TO");
  assert.equal(saved.csModelCode, "051");
  assert.equal(carsensorMarketUrl(saved), "https://www.carsensor.net/usedcar/bTO/s051/souba/");

  const old = recordFromListing(listing(), undefined, [], "live");
  assert.equal(old.csMakerCode, undefined);
  const filled = recordFromListing(listing({ csMakerCode: "TO", csModelCode: "051" }), old, old.savedPhotos, "live");
  assert.equal(filled.csMakerCode, "TO");
  assert.equal(filled.csModelCode, "051");

  const kept = recordFromListing(listing(), filled, filled.savedPhotos, "live");
  assert.equal(kept.csMakerCode, "TO");
  assert.equal(kept.csModelCode, "051");
});

test("sanitizeImportedRecord keeps valid codes, drops invalid ones, and tolerates old records", () => {
  const kept = sanitizeImportedRecord({
    id: "AU1000000001",
    sourceUrl: "https://www.carsensor.net/usedcar/detail/AU1000000001/index.html",
    csMakerCode: "to",
    csModelCode: "051",
  });
  assert.equal(kept?.csMakerCode, "TO");
  assert.equal(kept?.csModelCode, "051");

  const dropped = sanitizeImportedRecord({
    id: "AU1000000001",
    sourceUrl: "https://www.carsensor.net/usedcar/detail/AU1000000001/index.html",
    csMakerCode: "../x",
    csModelCode: "051",
  });
  assert.equal(dropped?.csMakerCode, undefined);
  assert.equal(dropped?.csModelCode, undefined);

  const old = sanitizeImportedRecord({
    id: "AU1000000001",
    sourceUrl: "https://www.carsensor.net/usedcar/detail/AU1000000001/index.html",
  });
  assert.equal(old?.id, "AU1000000001");
  assert.equal(old?.csMakerCode, undefined);
});

test("carsensorCodesForRecord prefers listing codes over previous ones", () => {
  const previous = { csMakerCode: "TO", csModelCode: "023" } as ArchiveRecord;
  assert.deepEqual(carsensorCodesForRecord({ csMakerCode: "AD", csModelCode: "055" }, previous), {
    csMakerCode: "AD",
    csModelCode: "055",
  });
  assert.deepEqual(carsensorCodesForRecord({}, previous), { csMakerCode: "TO", csModelCode: "023" });
});
