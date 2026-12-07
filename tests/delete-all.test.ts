import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { DELETE_ALL_PHRASE, deleteAllReady } from "../lib/delete-all";
import { deleteAllUserData, getPhoto, listRecords, putRecord, replacePhotos } from "../lib/store";
import type { ArchiveRecord } from "../lib/types";

test("全部削除の確認：決まった言葉を入れたときだけ進める", () => {
  assert.equal(deleteAllReady(""), false);
  assert.equal(deleteAllReady("すべて"), false);
  assert.equal(deleteAllReady(` ${DELETE_ALL_PHRASE} `), true);
});

function rec(id: string): ArchiveRecord {
  return {
    id, sourceUrl: `https://www.carsensor.net/usedcar/detail/${id}/index.html`, savedAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z",
    lastCheckedAt: "2026-12-01T00:00:00Z", availability: "live", watchStatus: "watching", memo: "", title: "t", maker: "", model: "", color: "",
    totalPrice: "100万円", basePrice: "", priceYen: null, expenseNote: "", highlights: [], sections: [], equipment: [], shopName: "", shopAddress: "",
    shopUrl: "", qualityComment: "", photoCount: 1, photoTotal: 1, photosTruncated: false, savedPhotos: [{ caption: "", category: "" }],
  } as ArchiveRecord;
}

test("全部削除：本人の記録と写真だけが消え、ほかの人の分は残る", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "nokosu-delall-"));
  process.env.NOKOSU_DATA_DIR = dir;
  try {
    const photo = [{ bytes: new Uint8Array(200).fill(1), type: "image/jpeg", caption: "", category: "" }];
    await putRecord("me@example.com", rec("AU0000000001"));
    await putRecord("me@example.com", rec("AU0000000002"));
    await replacePhotos("me@example.com", "AU0000000001", photo);
    await putRecord("other@example.com", rec("AU0000000003"));
    await replacePhotos("other@example.com", "AU0000000003", photo);
    assert.ok(await getPhoto("me@example.com", "AU0000000001", 0));
    const result = await deleteAllUserData("me@example.com");
    assert.equal(result.deleted, 2);
    assert.equal((await listRecords("me@example.com")).length, 0);
    assert.equal(await getPhoto("me@example.com", "AU0000000001", 0), null);
    assert.equal((await listRecords("other@example.com")).length, 1);
    assert.ok(await getPhoto("other@example.com", "AU0000000003", 0));
  } finally {
    delete process.env.NOKOSU_DATA_DIR;
    await rm(dir, { recursive: true, force: true });
  }
});
