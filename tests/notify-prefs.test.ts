import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { linkLineUser } from "../lib/line-link";
import { applyDropThreshold, digestText, endingSoonEvents, getNotifySettings, queueEventsForPath, sendDigests, type NotifyEvent } from "../lib/notify";
import { DEFAULT_NOTIFY_PREFS, isEndingSoon, isInQuietHours, meetsPriceDropThreshold, sanitizeNotifyPrefs } from "../lib/notify-prefs";
import { readNotifyPrefs, writeNotifyPrefs } from "../lib/notify-prefs-store";
import { listNotifyQueueFolders, userFolderOf } from "../lib/store";
import { readCheckLog } from "../lib/check-log-store";
import { describeNotice } from "../lib/check-log";
import type { ArchiveRecord } from "../lib/types";

const jst = (h: number, m = 0) => new Date(Date.UTC(2026, 9, 20, h - 9, m)); // 日本時間 2026-10-20 h:m

test("sanitizeNotifyPrefs: 欠損・不正値は既定値、正しい値は残す（後方互換）", () => {
  assert.deepEqual(sanitizeNotifyPrefs(undefined), DEFAULT_NOTIFY_PREFS);
  assert.deepEqual(sanitizeNotifyPrefs(null), DEFAULT_NOTIFY_PREFS);
  assert.deepEqual(sanitizeNotifyPrefs("x"), DEFAULT_NOTIFY_PREFS);
  assert.deepEqual(sanitizeNotifyPrefs({}), DEFAULT_NOTIFY_PREFS);
  assert.equal(DEFAULT_NOTIFY_PREFS.minDropYen, 0);
  assert.equal(DEFAULT_NOTIFY_PREFS.quietHoursEnabled, false);
  assert.equal(DEFAULT_NOTIFY_PREFS.quietStartHour, 22);
  assert.equal(DEFAULT_NOTIFY_PREFS.quietEndHour, 7);
  const bad = sanitizeNotifyPrefs({ minDropYen: 12345, endingSoonHours: 5, quietHoursEnabled: "yes", quietStartHour: 24, quietEndHour: -1, updatedAt: "bad" });
  assert.deepEqual(bad, DEFAULT_NOTIFY_PREFS);
  const ok = sanitizeNotifyPrefs({ minDropYen: 50000, endingSoonHours: 72, quietHoursEnabled: true, quietStartHour: "23", quietEndHour: 6, updatedAt: "2026-10-20T00:00:00.000Z" });
  assert.deepEqual(ok, { minDropYen: 50000, endingSoonHours: 72, quietHoursEnabled: true, quietStartHour: 23, quietEndHour: 6, updatedAt: "2026-10-20T00:00:00.000Z" });
  // 古い・足りない項目だけでも読める
  assert.equal(sanitizeNotifyPrefs({ minDropYen: 10000 }).endingSoonHours, 0);
});

test("meetsPriceDropThreshold", () => {
  assert.equal(meetsPriceDropThreshold(1, { minDropYen: 0 }), true);
  assert.equal(meetsPriceDropThreshold(0, { minDropYen: 0 }), false);
  assert.equal(meetsPriceDropThreshold(9_999, { minDropYen: 10000 }), false);
  assert.equal(meetsPriceDropThreshold(10_000, { minDropYen: 10000 }), true);
  assert.equal(meetsPriceDropThreshold(99_999, { minDropYen: 100000 }), false);
  assert.equal(meetsPriceDropThreshold(100_000, { minDropYen: 100000 }), true);
  const events: NotifyEvent[] = [
    { id: "A", kind: "drop", name: "A", dropYen: 20_000, at: "x" },
    { id: "B", kind: "drop", name: "B", dropYen: 80_000, at: "x" },
    { id: "C", kind: "ended", name: "C", at: "x" },
  ];
  assert.deepEqual(applyDropThreshold(events, { minDropYen: 50000 }).map((e) => e.id), ["B", "C"]);
  assert.equal(applyDropThreshold(events, DEFAULT_NOTIFY_PREFS).length, 3);
});

test("isInQuietHours: 日をまたぐ・同じ日の中・開始=終了・オフ（日本時間）", () => {
  const night = { quietHoursEnabled: true, quietStartHour: 22, quietEndHour: 7 };
  assert.equal(isInQuietHours(night, jst(22)), true);
  assert.equal(isInQuietHours(night, jst(23, 59)), true);
  assert.equal(isInQuietHours(night, jst(0)), true);
  assert.equal(isInQuietHours(night, jst(6, 59)), true);
  assert.equal(isInQuietHours(night, jst(7)), false);
  assert.equal(isInQuietHours(night, jst(12)), false);
  assert.equal(isInQuietHours(night, jst(21, 59)), false);
  const day = { quietHoursEnabled: true, quietStartHour: 12, quietEndHour: 14 };
  assert.equal(isInQuietHours(day, jst(11, 59)), false);
  assert.equal(isInQuietHours(day, jst(12)), true);
  assert.equal(isInQuietHours(day, jst(13, 30)), true);
  assert.equal(isInQuietHours(day, jst(14)), false);
  assert.equal(isInQuietHours({ quietHoursEnabled: true, quietStartHour: 5, quietEndHour: 5 }, jst(5)), false);
  assert.equal(isInQuietHours({ ...night, quietHoursEnabled: false }, jst(23)), false);
  // 日本時間で判定する（UTC 14:00 = 日本時間 23:00）
  assert.equal(isInQuietHours(night, new Date("2026-10-20T14:00:00Z")), true);
  assert.equal(isInQuietHours(night, new Date("2026-10-20T03:00:00Z")), false);
});

test("isEndingSoon: 残り時間が 0 より大きく設定時間以内", () => {
  const now = jst(7);
  const inHours = (h: number) => new Date(now.getTime() + h * 3_600_000).toISOString();
  assert.equal(isEndingSoon(inHours(23), { endingSoonHours: 24 }, now), true);
  assert.equal(isEndingSoon(inHours(24), { endingSoonHours: 24 }, now), true);
  assert.equal(isEndingSoon(inHours(25), { endingSoonHours: 24 }, now), false);
  assert.equal(isEndingSoon(inHours(70), { endingSoonHours: 72 }, now), true);
  assert.equal(isEndingSoon(inHours(-1), { endingSoonHours: 72 }, now), false);
  assert.equal(isEndingSoon(now.toISOString(), { endingSoonHours: 72 }, now), false);
  assert.equal(isEndingSoon(inHours(5), { endingSoonHours: 0 }, now), false);
  assert.equal(isEndingSoon(undefined, { endingSoonHours: 24 }, now), false);
  assert.equal(isEndingSoon("not a date", { endingSoonHours: 24 }, now), false);
});

function car(id: string, o: Partial<ArchiveRecord> = {}): ArchiveRecord {
  return {
    id,
    sourceUrl: `https://page.auctions.yahoo.co.jp/jp/auction/${id}`,
    savedAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
    lastCheckedAt: "2026-10-01T00:00:00.000Z",
    availability: "live",
    watchStatus: "watching",
    memo: "",
    title: "GT-R",
    maker: "日産",
    model: "GT-R",
    color: "",
    totalPrice: "280万円",
    basePrice: "270万円",
    priceYen: 2_700_000,
    expenseNote: "",
    highlights: [],
    sections: [],
    equipment: [],
    shopName: "",
    shopAddress: "",
    shopUrl: "",
    qualityComment: "",
    photoCount: 0,
    photoTotal: 0,
    photosTruncated: false,
    savedPhotos: [],
    ...o,
  };
}

test("endingSoonEvents: お気に入りの掲載中だけ。送った印があれば連打しない", () => {
  const now = jst(7);
  const soon = new Date(now.getTime() + 10 * 3_600_000).toISOString();
  const records = [
    car("A", { favorite: true, endsAt: soon }),
    car("B", { endsAt: soon }), // お気に入りでない
    car("C", { favorite: true, endsAt: soon, availability: "ended" }),
    car("D", { favorite: true }), // 終了日時なし（カーセンサー等）
    car("E", { favorite: true, endsAt: soon, watchStatus: "bought" }), // 「買った」は対象外
  ];
  assert.deepEqual(endingSoonEvents(records, { endingSoonHours: 24 }, undefined, now).map((e) => e.id), ["A"]);
  assert.deepEqual(endingSoonEvents(records, { endingSoonHours: 0 }, undefined, now), []);
  assert.deepEqual(endingSoonEvents(records, { endingSoonHours: 24 }, { A: soon }, now), []);
  const text = digestText(endingSoonEvents(records, { endingSoonHours: 24 }, undefined, now), "https://n.example", now);
  assert.match(text, /【もうすぐ終了】1台/);
  assert.match(text, /終了予定 10月20日 17:00（日本時間）/);
});

test("通知の条件を保存・読込。無いユーザーは既定値", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "nokosu-prefs-"));
  process.env.NOKOSU_DATA_DIR = dir;
  try {
    const folder = userFolderOf("prefs@example.com");
    assert.deepEqual(await readNotifyPrefs(folder), DEFAULT_NOTIFY_PREFS);
    const saved = await writeNotifyPrefs(folder, { minDropYen: 10000, endingSoonHours: 24, quietHoursEnabled: true, quietStartHour: 23, quietEndHour: 6, junk: 1 });
    assert.equal(saved.minDropYen, 10000);
    assert.ok(saved.updatedAt);
    assert.equal((await readNotifyPrefs(folder)).quietStartHour, 23);
    assert.deepEqual(await readNotifyPrefs("bad-folder"), DEFAULT_NOTIFY_PREFS);
  } finally {
    delete process.env.NOKOSU_DATA_DIR;
    await rm(dir, { recursive: true, force: true });
  }
});

test("sendDigests: しきい値・終了前リマインド・おやすみ時間帯を反映（設定なしは従来どおり）", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "nokosu-prefs-send-"));
  process.env.NOKOSU_DATA_DIR = dir;
  try {
    const email = "prefs-send@example.com";
    const folder = userFolderOf(email);
    await linkLineUser("Uprefs00000000000000000000000001", email);
    const pathFor = (id: string) => `records/${folder}/${id}.json`;
    const favorites = async () => new Set(["AU1", "AU2"]);
    const pushes: string[] = [];
    const fetchImpl = async (url: string, init: { method: string; body?: string }) => {
      if (url.endsWith("/quota")) return { ok: true, status: 200, json: async () => ({ type: "limited", value: 200 }) };
      if (url.endsWith("/consumption")) return { ok: true, status: 200, json: async () => ({ totalUsage: 0 }) };
      if (url.endsWith("/push")) pushes.push(JSON.parse(init.body || "{}").messages[0].text);
      return { ok: true, status: 200, json: async () => ({}) };
    };
    const drops = (id: string, yen: number): NotifyEvent => ({ id, kind: "drop", name: id, before: "280万円", after: "270万円", dropYen: yen, at: "x" });
    const now = jst(12);
    const soon = new Date(now.getTime() + 20 * 3_600_000).toISOString();
    const favoriteRecords = async () => [car("AU2", { favorite: true, endsAt: soon })];

    // 1) 設定なし: 小さな値下げも通知（従来どおり）
    await queueEventsForPath(pathFor("AU1"), [drops("AU1", 5_000)]);
    let r = await sendDigests({ origin: "https://n.example", token: "t", now, fetchImpl, favorites, favoriteRecords });
    assert.equal(r.sent, 1);
    assert.match(pushes[0], /【値下げ】1台/);
    assert.doesNotMatch(pushes[0], /もうすぐ終了/);

    // 2) しきい値 1万円: 5,000円の値下げは通知しない（待ち行列は捨てる）
    await writeNotifyPrefs(folder, { minDropYen: 10000 });
    const tomorrow = new Date(now.getTime() + 24 * 3_600_000);
    await queueEventsForPath(pathFor("AU1"), [drops("AU1", 5_000)]);
    r = await sendDigests({ origin: "https://n.example", token: "t", now: tomorrow, fetchImpl, favorites, favoriteRecords });
    assert.equal(r.sent, 0);
    assert.equal(pushes.length, 1);
    assert.equal((await listNotifyQueueFolders()).length, 0);

    // 3) 終了前リマインド24時間: 送る。同じ終了日時には2回送らない
    await writeNotifyPrefs(folder, { minDropYen: 10000, endingSoonHours: 24 });
    r = await sendDigests({ origin: "https://n.example", token: "t", now: tomorrow, fetchImpl, favorites, favoriteRecords: async () => [car("AU2", { favorite: true, endsAt: new Date(tomorrow.getTime() + 5 * 3_600_000).toISOString() })] });
    assert.equal(r.sent, 1);
    assert.match(pushes[1], /【もうすぐ終了】1台/);
    const settings = await getNotifySettings(folder);
    assert.ok(settings?.endingSent?.AU2);
    const dayAfter = new Date(tomorrow.getTime() + 24 * 3_600_000);
    const sameEnd = async () => [car("AU2", { favorite: true, endsAt: settings!.endingSent!.AU2 })];
    r = await sendDigests({ origin: "https://n.example", token: "t", now: new Date(tomorrow.getTime() + 3_600_000), fetchImpl, favorites, favoriteRecords: sameEnd });
    assert.equal(r.sent, 0);
    assert.equal(pushes.length, 2);
    void dayAfter;

    // 4) おやすみ時間帯（22時〜7時）: 送らず、記録に残る。待ち行列は残る
    await writeNotifyPrefs(folder, { quietHoursEnabled: true, quietStartHour: 22, quietEndHour: 7 });
    const night = new Date(jst(23).getTime() + 3 * 24 * 3_600_000);
    await queueEventsForPath(pathFor("AU1"), [drops("AU1", 200_000)]);
    r = await sendDigests({ origin: "https://n.example", token: "t", now: night, fetchImpl, favorites, favoriteRecords: async () => [] });
    assert.equal(r.sent, 0);
    assert.equal(r.waiting, 1);
    assert.equal(pushes.length, 2);
    assert.equal((await listNotifyQueueFolders()).length, 1);
    const log = await readCheckLog(folder);
    assert.equal(log.notices[0].reason, "quiet");
    assert.match(describeNotice(log.notices[0]), /おやすみ時間帯のため/);
    // 朝7時を過ぎれば送る
    const morning = new Date(night.getTime() + 8 * 3_600_000);
    r = await sendDigests({ origin: "https://n.example", token: "t", now: morning, fetchImpl, favorites, favoriteRecords: async () => [] });
    assert.equal(r.sent, 1);
    assert.match(pushes[2], /【値下げ】1台/);
  } finally {
    delete process.env.NOKOSU_DATA_DIR;
    await rm(dir, { recursive: true, force: true });
  }
});
