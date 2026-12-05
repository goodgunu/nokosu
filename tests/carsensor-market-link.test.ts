import assert from "node:assert/strict";
import test from "node:test";
import { carsensorMarketUrl } from "../lib/carsensor-market-link";

test("builds freeword URL from maker+model", () => {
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
