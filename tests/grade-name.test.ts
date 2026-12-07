import test from "node:test";
import assert from "node:assert/strict";
import { gradeName, normalizeGrade } from "../lib/grade-name";
import type { ArchiveRecord } from "../lib/types";

test("グレード名の全角・半角と記号をそろえる", () => {
  assert.equal(normalizeGrade("Ｓ　Ｌパッケージ"), "S Lパッケージ");
  assert.equal(normalizeGrade("ﾊｲﾌﾞﾘｯﾄﾞＧ"), "ハイブリッドG");
  assert.equal(normalizeGrade("【禁煙車】★2.0 ＧＴ－Ｌine☆"), "2.0 GT-Line");
  assert.equal(normalizeGrade("Z（ ）、4WD"), "Z 4WD");
  assert.equal(normalizeGrade("e:HEV－Ｘ"), "e:HEV-X");
  assert.equal(normalizeGrade("ハイブリッド ナビ／ETC"), "ハイブリッド ナビ / ETC");
  assert.equal(normalizeGrade("スーパーGT"), "スーパーGT");
  assert.equal(normalizeGrade(""), "");
});

test("グレード欄があればそれを、なければタイトルから車名を外して使う", () => {
  const base = { maker: "トヨタ", model: "プリウス", title: "トヨタ プリウス Ｓツーリング", highlights: [], sections: [] } as unknown as ArchiveRecord;
  assert.equal(gradeName(base), "Sツーリング");
  const withFact = { ...base, highlights: [{ label: "グレード", value: "Ａ　プレミアム" }] } as unknown as ArchiveRecord;
  assert.equal(gradeName(withFact), "A プレミアム");
});
