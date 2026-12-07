import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { runDailyCheck } from "../lib/daily-check";
import { linkLineUser } from "../lib/line-link";
import {
  applyDropThreshold,
  digestText,
  isMondayInTokyo,
  notifiableEvents,
  queueEventsForPath,
  recapLines,
  sendDigests,
  weeklyRecap,
  type NotifyEvent,
} from "../lib/notify";
import { effectiveMinDropYen, sanitizeCarMinDropYen } from "../lib/notify-prefs";
import { recordFromListing, sanitizeImportedRecord } from "../lib/save-kept";
import { listNotifyQueueFolders, userFolderOf } from "../lib/store";
import type { ArchiveRecord, ParsedListing } from "../lib/types";

const MON = new Date("2026-10-18T22:00:00.000Z"); // 日本時間 2026-10-19（月）7:00
const TUE = new Date("2026-10-19T22:00:00.000Z"); // 日本時間 2026-10-20（火）7:00
const daysBefore = (now: Date, d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();

function car(id: string, o: Partial<ArchiveRecord> = {}): ArchiveRecord {
  return {
    id,
    sourceUrl: `https://www.carsensor.net/usedcar/detail/${id}/index.html`,
    savedAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
    lastCheckedAt: "2026-10-01T00:00:00.000Z",
    availability: "live",
    watchStatus: "watching",
    memo: "",
    title: "GT-R プレミアムエディション",
    maker: "日産",
    model: "GT-R",
    color: "",
    totalPrice: "280万円",
    basePrice: "270万円",
    priceYen: 2_700_000,
    expenseNote: "",
    highlights: [{ label: "年式", value: "2019(R01)" }],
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

const pt = (at: string, yen: number) => ({ at, priceYen: yen, totalPrice: `${yen / 10000}万円` });

test("文面：値下げは金額・次の一手・詳細リンク、終了は記録が残ること・似た車を探すリンク", () => {
  const events: NotifyEvent[] = [
    { id: "A1", kind: "drop", name: "日産 GT-R 2019", before: "280万円", after: "270万円", dropYen: 100_000, at: "x", source: "carsensor" },
    { id: "A2", kind: "drop", name: "トヨタ 86", before: "150万円", after: "148万円", dropYen: 20_000, at: "x" },
    { id: "A3", kind: "ended", name: "ホンダ S660", at: "x", similarUrl: "https://www.carsensor.net/usedcar/bHO/sS660/index.html", finalPrice: "180万円", finalLabel: "落札価格" },
    { id: "A4", kind: "ended", name: "マツダ ロードスター", at: "x" },
  ];
  const text = digestText(events, "https://nokosu.example/", TUE);
  assert.match(text, /のこすからのお知らせ（10月20日）/);
  assert.match(text, /【値下げ】2台/);
  assert.match(text, /280万円 → 270万円（10万円値下げ）\n {2}次は：大きめの値下げ。在庫があるうちに、お店に支払総額を聞いてみよう\n {2}詳細 https:\/\/nokosu\.example\/listings\/A1\?highlight=1/);
  assert.match(text, /150万円 → 148万円（2万円値下げ）\n {2}次は：お店に支払総額を聞いてみよう/);
  assert.match(text, /【掲載終了】2台/);
  assert.match(text, /掲載が終わりました（落札価格 180万円）。記録はのこすに残っています。\n {2}次は：似た車を探そう https:\/\/www\.carsensor\.net\/usedcar\/bHO\/sS660\/index\.html\n {2}記録 https:\/\/nokosu\.example\/listings\/A3/);
  // 似た車のリンクが無い終了は、リンクを作らず、記録を見返す案内
  assert.match(text, /マツダ ロードスター\n {2}掲載が終わりました。記録はのこすに残っています。\n {2}次は：詳細で記録を見返そう/);
  assert.doesNotMatch(text, /週のまとめ/); // まとめは渡したときだけ
  assert.match(text, /「買った」にした車は、毎朝の確認と通知の対象外です。/);
});

test("文面：ヤフオクの値下げは入札の一言、終了前は上限額の一言", () => {
  const text = digestText(
    [
      { id: "AU1", kind: "drop", name: "x", before: "10万円", after: "9万円", dropYen: 10_000, at: "x", source: "yahoo-auction" },
      { id: "AU2", kind: "ending", name: "y", endsAt: "2026-10-20T08:00:00.000Z", at: "x" },
    ],
    "https://n.example",
    TUE,
  );
  assert.match(text, /次は：入札する前に、上限額を決めておこう/);
  assert.doesNotMatch(text, /お店に支払総額/);
  assert.match(text, /【もうすぐ終了】1台[\s\S]*次は：入札するか、上限額を決めておこう/);
});

test("文面：古い待ち行列の分（追加項目なし）でも崩れない。たくさんまとめても4900字以内で、見出し・ほか○台・まとめ・案内が残る", () => {
  const old: NotifyEvent = { id: "O1", kind: "drop", name: "旧", before: "1万円", after: "0.5万円", dropYen: 5_000, at: "x" };
  assert.match(digestText([old], "https://n.example", TUE), /0\.5万円（0\.5万円値下げ）|1万円 → 0\.5万円/);
  const many: NotifyEvent[] = Array.from({ length: 40 }, (_, i) => ({
    id: `AU${String(100000 + i)}`,
    kind: "ended",
    name: `とても長い車名の例 ${"あ".repeat(60)} ${i}`,
    at: "x",
    similarUrl: `https://www.carsensor.net/usedcar/freeword/${encodeURIComponent("あ".repeat(60))}/index.html`,
    finalPrice: "123万円",
    finalLabel: "落札価格",
  }));
  const text = digestText(many, "https://nokosu.example", MON, { dropCars: 3, dropYen: 240_000, ended: 1 });
  assert.ok(text.length <= 4900);
  assert.match(text, /ほか\d+台。/); // 入りきらない分は「ほか○台」に回る
  assert.match(text, /【先週のまとめ】/);
  assert.match(text, /車の詳細の「値下げ通知」/);
  const items = text.split("\n・").length - 1;
  assert.ok(items >= 1 && items <= 10);
  const rest = Number(/ほか(\d+)台/.exec(text)?.[1]);
  assert.equal(items + rest, 40);
});

test("車ごとのしきい値：車の設定が共通の設定より優先される（未設定は共通＝これまでと同じ）", () => {
  assert.equal(sanitizeCarMinDropYen(30000), 30000);
  assert.equal(sanitizeCarMinDropYen(0), 0);
  assert.equal(sanitizeCarMinDropYen(-1), undefined);
  assert.equal(sanitizeCarMinDropYen(null), undefined);
  assert.equal(sanitizeCarMinDropYen("30000"), undefined);
  assert.equal(sanitizeCarMinDropYen(Number.NaN), undefined);
  assert.equal(sanitizeCarMinDropYen(99_999_999), undefined);
  assert.equal(effectiveMinDropYen(undefined, { minDropYen: 50000 }), 50000);
  assert.equal(effectiveMinDropYen(0, { minDropYen: 50000 }), 0);

  const ev = (id: string, yen: number, minDropYen?: number): NotifyEvent => ({ id, kind: "drop", name: id, dropYen: yen, at: "x", ...(minDropYen != null ? { minDropYen } : {}) });
  const events = [
    ev("none-small", 20_000), // 設定なし・2万円
    ev("car50k-30k", 30_000, 50_000), // 車は5万円以上・3万円下がった → 通知しない
    ev("car50k-60k", 60_000, 50_000), // 5万円以上・6万円 → 通知する
    ev("car0-5k", 5_000, 0), // すべて → 通知する（共通が3万円でも）
    ev("car10k-exact", 10_000, 10_000), // ちょうど1万円 → 通知する
    { id: "ended", kind: "ended", name: "e", at: "x" } as NotifyEvent, // 終了はしきい値の対象外
  ];
  assert.deepEqual(applyDropThreshold(events, { minDropYen: 0 }).map((e) => e.id), ["none-small", "car50k-60k", "car0-5k", "car10k-exact", "ended"]);
  assert.deepEqual(applyDropThreshold(events, { minDropYen: 30000 }).map((e) => e.id), ["car50k-60k", "car0-5k", "car10k-exact", "ended"]);
});

test("毎朝の確認：車ごとのしきい値が待ち行列の通知に付き、送る前に外れる。保存し直しても設定は消えない", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "nokosu-car-thr-"));
  process.env.NOKOSU_DATA_DIR = dir;
  try {
    const email = "thr@example.com";
    const folder = userFolderOf(email);
    await linkLineUser("Uthr0000000000000000000000000001", email);
    const pathFor = (id: string) => `records/${folder}/${id}.json`;
    const stored = [
      { pathname: pathFor("AU2000000001"), record: car("AU2000000001", { favorite: true, notifyMinDropYen: 50_000 }) }, // 3万円下がる → 通知しない
      { pathname: pathFor("AU2000000002"), record: car("AU2000000002", { favorite: true, notifyMinDropYen: 50_000 }) }, // 8万円下がる → 通知する
      { pathname: pathFor("AU2000000003"), record: car("AU2000000003", { favorite: true }) }, // 設定なし・1万円 → 通知する
    ];
    const yenFor: Record<string, number> = { AU2000000001: 3_000_000 - 30_000, AU2000000002: 3_000_000 - 80_000, AU2000000003: 3_000_000 - 10_000 };
    const base = (id: string) => car(id, { totalPrice: "300万円", priceYen: 3_000_000 });
    stored.forEach((s) => (s.record = { ...base(s.record.id), favorite: true, ...(s.record.notifyMinDropYen != null ? { notifyMinDropYen: s.record.notifyMinDropYen } : {}) }));
    await runDailyCheck({
      now: TUE.getTime(),
      load: async () => stored,
      save: async () => undefined,
      refresh: async (record) => ({ ...record, totalPrice: `${yenFor[record.id] / 10000}万円`, priceYen: yenFor[record.id] }),
    });
    assert.equal((await listNotifyQueueFolders()).length, 1);
    const pushes: string[] = [];
    const fetchImpl = async (url: string, init: { method: string; body?: string }) => {
      if (url.endsWith("/quota")) return { ok: true, status: 200, json: async () => ({ type: "limited", value: 200 }) };
      if (url.endsWith("/consumption")) return { ok: true, status: 200, json: async () => ({ totalUsage: 0 }) };
      if (url.endsWith("/push")) pushes.push(JSON.parse(init.body || "{}").messages[0].text);
      return { ok: true, status: 200, json: async () => ({}) };
    };
    const favorites = async () => new Set(["AU2000000001", "AU2000000002", "AU2000000003"]);
    const result = await sendDigests({ origin: "https://n.example", token: "t", now: TUE, fetchImpl, favorites, favoriteRecords: async () => [] });
    assert.equal(result.sent, 1);
    assert.equal(pushes.length, 1);
    assert.match(pushes[0], /【値下げ】2台/);
    assert.match(pushes[0], /listings\/AU2000000002\?/);
    assert.match(pushes[0], /listings\/AU2000000003\?/);
    assert.doesNotMatch(pushes[0], /listings\/AU2000000001\?/);
  } finally {
    delete process.env.NOKOSU_DATA_DIR;
    await rm(dir, { recursive: true, force: true });
  }
});

test("notifiableEvents：終了の通知に似た車リンクと終了価格、ヤフオクは出典を付ける。お気に入り以外は通知しない", () => {
  const ended = car("A1", { favorite: true, availability: "ended", csMakerCode: "NI", csModelCode: "GTR", endInfo: { at: "2026-10-20T00:00:00.000Z", exact: false, price: "280万円", priceYen: 2_800_000, label: "最終価格" } });
  const [e] = notifiableEvents(ended, [{ id: "A1", kind: "ended", name: "n", at: "x" }]);
  assert.equal(e.similarUrl, "https://www.carsensor.net/usedcar/bNI/sGTR/index.html");
  assert.equal(e.finalPrice, "280万円");
  assert.equal(e.source, "carsensor");
  assert.deepEqual(notifiableEvents(car("A2", { notifyMinDropYen: 10000 }), [{ id: "A2", kind: "drop", name: "n", dropYen: 1, at: "x" }]), []);
  const [d] = notifiableEvents(car("A3", { favorite: true, notifyMinDropYen: 10000 }), [{ id: "A3", kind: "drop", name: "n", dropYen: 1, at: "x" }]);
  assert.equal(d.minDropYen, 10000);
  const [plain] = notifiableEvents(car("A4", { favorite: true }), [{ id: "A4", kind: "drop", name: "n", dropYen: 1, at: "x" }]);
  assert.equal(plain.minDropYen, undefined);
  // 「買った」はお気に入りでも通知しない。状態が無い車はこれまでどおり
  assert.deepEqual(notifiableEvents(car("A5", { favorite: true, watchStatus: "bought" }), [{ id: "A5", kind: "drop", name: "n", dropYen: 1, at: "x" }]), []);
  const [noStatus] = notifiableEvents(car("A6", { favorite: true, watchStatus: undefined }), [{ id: "A6", kind: "drop", name: "n", dropYen: 1, at: "x" }]);
  assert.equal(noStatus.id, "A6");
});

test("車の設定はチェックで保存し直しても、バックアップを読み込んでも残る（古いデータには無くてよい）", () => {
  const listing = { id: "AU1", sourceUrl: "https://www.carsensor.net/usedcar/detail/AU1/index.html", title: "t", maker: "", model: "", color: "", totalPrice: "270万円", basePrice: "260万円", priceYen: 2_600_000, expenseNote: "", highlights: [], sections: [], equipment: [], photos: [], photosTruncated: false, shopName: "", shopAddress: "", shopUrl: "", qualityComment: "" } as unknown as ParsedListing;
  const kept = recordFromListing(listing, car("AU1", { notifyMinDropYen: 30_000 }), [], "live");
  assert.equal(kept.notifyMinDropYen, 30_000);
  assert.equal("notifyMinDropYen" in recordFromListing(listing, car("AU1"), [], "live"), false);
  assert.equal("notifyMinDropYen" in recordFromListing(listing, car("AU1", { notifyMinDropYen: -5 }), [], "live"), false);
  assert.equal(sanitizeImportedRecord({ ...car("AU1000000001"), notifyMinDropYen: 50_000 })?.notifyMinDropYen, 50_000);
  assert.equal("notifyMinDropYen" in (sanitizeImportedRecord({ ...car("AU1000000001"), notifyMinDropYen: "x" }) ?? {}), false);
});

test("週のまとめ：過去7日の値下げ（台数・合計）と掲載終了。お気に入りだけ、しきい値に合うものだけ", () => {
  const records = [
    // 6日前に20万円、2日前に5万円下がった → 1台・合計25万円
    car("A", { favorite: true, priceHistory: [pt(daysBefore(MON, 12), 3_000_000), pt(daysBefore(MON, 6), 2_800_000), pt(daysBefore(MON, 2), 2_750_000)] }),
    // 8日前の値下げは先週に入らない
    car("B", { favorite: true, priceHistory: [pt(daysBefore(MON, 12), 2_000_000), pt(daysBefore(MON, 8), 1_900_000)] }),
    // お気に入りでない
    car("C", { priceHistory: [pt(daysBefore(MON, 3), 2_000_000), pt(daysBefore(MON, 1), 1_000_000)] }),
    // 値上がりは数えない
    car("D", { favorite: true, priceHistory: [pt(daysBefore(MON, 3), 2_000_000), pt(daysBefore(MON, 1), 2_100_000)] }),
    // この車は10万円以上だけ通知：3万円の値下げは数えない
    car("E", { favorite: true, notifyMinDropYen: 100_000, priceHistory: [pt(daysBefore(MON, 3), 2_000_000), pt(daysBefore(MON, 1), 1_970_000)] }),
    // 先週終了した車
    car("F", { favorite: true, availability: "ended", endInfo: { at: daysBefore(MON, 3), exact: false, price: "1万円", priceYen: 10000, label: "最終価格" } }),
    // 前から終了している車・お気に入りでない終了
    car("G", { favorite: true, availability: "ended", endInfo: { at: daysBefore(MON, 20), exact: false, price: "1万円", priceYen: 10000, label: "最終価格" } }),
    car("H", { availability: "ended", endInfo: { at: daysBefore(MON, 1), exact: false, price: "1万円", priceYen: 10000, label: "最終価格" } }),
  ];
  assert.deepEqual(weeklyRecap(records, { minDropYen: 0 }, MON), { dropCars: 1, dropYen: 250_000, ended: 1 });
  // 共通の設定が10万円以上なら、Aの5万円の値下げは外れて20万円だけ（車ごとの設定がある車はそちらを優先）
  assert.deepEqual(weeklyRecap(records, { minDropYen: 100000 }, MON), { dropCars: 1, dropYen: 200_000, ended: 1 });
  assert.deepEqual(recapLines({ dropCars: 1, dropYen: 250_000, ended: 1 }), ["【先週のまとめ】", "値下げ 1台・合計25万円", "掲載終了 1台"]);
  assert.deepEqual(recapLines({ dropCars: 0, dropYen: 0, ended: 0 }), ["【先週のまとめ】", "お気に入りの車に、大きな変化はありませんでした。"]);
  assert.deepEqual(weeklyRecap([], { minDropYen: 0 }, MON), { dropCars: 0, dropYen: 0, ended: 0 });
  assert.equal(isMondayInTokyo(MON), true);
  assert.equal(isMondayInTokyo(TUE), false);
  assert.equal(isMondayInTokyo(new Date("2026-10-19T14:59:00.000Z")), true); // 日本時間 月曜23:59
  assert.equal(isMondayInTokyo(new Date("2026-10-19T15:00:00.000Z")), false); // 日本時間 火曜0:00
  // 「買った」にしたお気に入りは、先週のまとめにも入れない
  const boughtDrop = car("I", { favorite: true, watchStatus: "bought", priceHistory: [pt(daysBefore(MON, 3), 2_000_000), pt(daysBefore(MON, 1), 1_000_000)] });
  assert.deepEqual(weeklyRecap([...records, boughtDrop], { minDropYen: 0 }, MON), { dropCars: 1, dropYen: 250_000, ended: 1 });
});

test("「買った」にした車の待ち行列は、送るときに外す。ほかの車はこれまでどおり届く", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "nokosu-bought-"));
  process.env.NOKOSU_DATA_DIR = dir;
  try {
    const email = "bought@example.com";
    const folder = userFolderOf(email);
    await linkLineUser("Ubought000000000000000000000001", email);
    const pathFor = (id: string) => `records/${folder}/${id}.json`;
    await queueEventsForPath(pathFor("AU1"), [{ id: "AU1", kind: "drop", name: "買った車", before: "200万円", after: "180万円", dropYen: 200_000, at: "x" }]);
    await queueEventsForPath(pathFor("AU2"), [{ id: "AU2", kind: "drop", name: "検討中の車", before: "150万円", after: "140万円", dropYen: 100_000, at: "x" }]);
    const pushes: string[] = [];
    const fetchImpl = async (url: string, init: { method: string; body?: string }) => {
      if (url.endsWith("/quota")) return { ok: true, status: 200, json: async () => ({ type: "limited", value: 200 }) };
      if (url.endsWith("/consumption")) return { ok: true, status: 200, json: async () => ({ totalUsage: 0 }) };
      if (url.endsWith("/push")) pushes.push(JSON.parse(init.body || "{}").messages[0].text);
      return { ok: true, status: 200, json: async () => ({}) };
    };
    const favorites = async () => new Set(["AU1", "AU2"]);
    const favoriteRecords = async () => [
      car("AU1", { favorite: true, watchStatus: "bought" }),
      car("AU2", { favorite: true, watchStatus: "watching" }),
    ];
    const result = await sendDigests({ origin: "https://n.example", token: "t", now: TUE, fetchImpl, favorites, favoriteRecords });
    assert.equal(result.sent, 1);
    assert.equal(pushes.length, 1);
    assert.match(pushes[0], /検討中の車/);
    assert.doesNotMatch(pushes[0], /買った車/);
    assert.equal((await listNotifyQueueFolders()).length, 0);

    // 待ち行列が「買った」だけなら送らず、待ち行列は捨てる
    await queueEventsForPath(pathFor("AU1"), [{ id: "AU1", kind: "ended", name: "買った車", at: "x" }]);
    const onlyBought = await sendDigests({ origin: "https://n.example", token: "t", now: new Date("2026-10-20T22:00:00.000Z"), fetchImpl, favorites, favoriteRecords });
    assert.equal(onlyBought.sent, 0);
    assert.equal(onlyBought.skipped, 1);
    assert.equal(pushes.length, 1);
    assert.equal((await listNotifyQueueFolders()).length, 0);
  } finally {
    delete process.env.NOKOSU_DATA_DIR;
    await rm(dir, { recursive: true, force: true });
  }
});

test("月曜の朝：1通のまま、最後に先週のまとめが付く。火曜は付かない。変化がない月曜はまとめだけの通知を送らない", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "nokosu-recap-"));
  process.env.NOKOSU_DATA_DIR = dir;
  try {
    const email = "recap@example.com";
    const folder = userFolderOf(email);
    await linkLineUser("Urecap000000000000000000000001", email);
    const pathFor = (id: string) => `records/${folder}/${id}.json`;
    const pushes: string[] = [];
    const fetchImpl = async (url: string, init: { method: string; body?: string }) => {
      if (url.endsWith("/quota")) return { ok: true, status: 200, json: async () => ({ type: "limited", value: 200 }) };
      if (url.endsWith("/consumption")) return { ok: true, status: 200, json: async () => ({ totalUsage: 0 }) };
      if (url.endsWith("/push")) pushes.push(JSON.parse(init.body || "{}").messages[0].text);
      return { ok: true, status: 200, json: async () => ({}) };
    };
    const { queueEventsForPath } = await import("../lib/notify");
    const favorites = async () => new Set(["AU1"]);
    const favoriteRecords = async () => [car("AU1", { favorite: true, priceHistory: [pt(daysBefore(MON, 4), 3_000_000), pt(daysBefore(MON, 0.01), 2_900_000)] })];
    const drop: NotifyEvent = { id: "AU1", kind: "drop", name: "n", before: "300万円", after: "290万円", dropYen: 100_000, at: "x" };

    // 月曜に変化がある：1通だけ送り、まとめが付く
    await queueEventsForPath(pathFor("AU1"), [drop]);
    let r = await sendDigests({ origin: "https://n.example", token: "t", now: MON, fetchImpl, favorites, favoriteRecords });
    assert.equal(r.sent, 1);
    assert.equal(pushes.length, 1);
    assert.match(pushes[0], /【値下げ】1台/);
    assert.match(pushes[0], /【先週のまとめ】\n値下げ 1台・合計10万円/);

    // 同じ月曜にもう一度変化があっても、2通目は送らない（1日1通のまま）
    await queueEventsForPath(pathFor("AU1"), [drop]);
    r = await sendDigests({ origin: "https://n.example", token: "t", now: MON, fetchImpl, favorites, favoriteRecords });
    assert.equal(r.sent, 0);
    assert.equal(pushes.length, 1);

    // 火曜に変化がある：まとめは付かない
    const tuesday = new Date(MON.getTime() + 86_400_000);
    r = await sendDigests({ origin: "https://n.example", token: "t", now: tuesday, fetchImpl, favorites, favoriteRecords });
    assert.equal(r.sent, 1);
    assert.doesNotMatch(pushes[1], /先週のまとめ/);

    // 次の月曜に、通知する変化が何もない：まとめだけの通知は送らない
    const nextMonday = new Date(MON.getTime() + 7 * 86_400_000);
    r = await sendDigests({ origin: "https://n.example", token: "t", now: nextMonday, fetchImpl, favorites, favoriteRecords });
    assert.equal(r.sent, 0);
    assert.equal(pushes.length, 2);

    // 月曜でも、お気に入りの記録が読めないときは、まとめなしで通常どおり送る
    const monday3 = new Date(MON.getTime() + 14 * 86_400_000);
    await queueEventsForPath(pathFor("AU1"), [drop]);
    r = await sendDigests({ origin: "https://n.example", token: "t", now: monday3, fetchImpl, favorites, favoriteRecords: async () => { throw new Error("read failed"); } });
    assert.equal(r.sent, 1);
    assert.match(pushes[2], /【値下げ】1台/);
    assert.doesNotMatch(pushes[2], /先週のまとめ/);
  } finally {
    delete process.env.NOKOSU_DATA_DIR;
    await rm(dir, { recursive: true, force: true });
  }
});
