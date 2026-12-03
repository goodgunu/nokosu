import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { addCheckRun, addNotice, CHECK_LOG_LIMIT, describeNotice, describeRun, jstDateTime, sanitizeCheckLog, tallyRun, type FolderRunTally } from "../lib/check-log";
import { readCheckLog, recordCheckRuns } from "../lib/check-log-store";
import { COMPARE_ROWS, bestIds } from "../lib/compare-rows";
import { buildListingsCsv, CSV_BOM, CSV_COLUMNS, csvCell, csvFilename, recordCsvRow } from "../lib/csv-export";
import { runDailyCheck } from "../lib/daily-check";
import { sendDigests } from "../lib/notify";
import { userFolderOf } from "../lib/store";
import type { ArchiveRecord } from "../lib/types";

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
    color: "オレンジ",
    totalPrice: "280万円",
    basePrice: "270万円",
    priceYen: 2_700_000,
    expenseNote: "",
    highlights: [
      { label: "年式", value: "2019(R01)" },
      { label: "走行距離", value: "1.2万km" },
      { label: "修復歴", value: "なし" },
    ],
    sections: [],
    equipment: [],
    shopName: "テスト自動車",
    shopAddress: "愛知県名古屋市中区1-1",
    shopUrl: "",
    qualityComment: "",
    photoCount: 0,
    photoTotal: 0,
    photosTruncated: false,
    savedPhotos: [],
    ...o,
  };
}

const NOW = new Date("2026-10-19T22:05:00.000Z"); // 日本時間 10/20 7:05

// ---- 稼働ログ ----

test("チェック記録：同じ日（日本時間）は1行にまとめ、新しい順に上限件数まで", () => {
  let log = sanitizeCheckLog(null);
  assert.deepEqual(log, { runs: [], notices: [] });
  log = addCheckRun(log, { at: "2026-10-19T22:00:00.000Z", checked: 3, failed: 0, drops: 1, ended: 0 });
  log = addCheckRun(log, { at: "2026-10-19T22:01:00.000Z", checked: 2, failed: 1, drops: 0, ended: 1 });
  assert.equal(log.runs.length, 1);
  assert.equal(log.runs[0].day, "2026-10-20");
  assert.deepEqual(
    { checked: log.runs[0].checked, failed: log.runs[0].failed, drops: log.runs[0].drops, ended: log.runs[0].ended, at: log.runs[0].at },
    { checked: 5, failed: 1, drops: 1, ended: 1, at: "2026-10-19T22:01:00.000Z" },
  );
  for (let i = 0; i < 15; i += 1) {
    log = addCheckRun(log, { at: new Date(Date.UTC(2026, 10, 1 + i, 22)).toISOString(), checked: 1, failed: 0, drops: 0, ended: 0 });
  }
  assert.equal(log.runs.length, CHECK_LOG_LIMIT);
  assert.ok(Date.parse(log.runs[0].at) > Date.parse(log.runs[1].at));
});

test("チェック記録：壊れた記録や古い形でも読める（後方互換）", () => {
  const log = sanitizeCheckLog({ runs: [{ at: "bad" }, { at: "2026-10-19T22:00:00.000Z", checked: -3, drops: "x" }, null], notices: "x" });
  assert.equal(log.runs.length, 1);
  assert.equal(log.runs[0].checked, 0);
  assert.equal(log.runs[0].day, "2026-10-20");
  assert.deepEqual(log.notices, []);
  assert.deepEqual(sanitizeCheckLog("not an object"), { runs: [], notices: [] });
});

test("通知記録：同じ日は最後の結果で置き換える", () => {
  let log = addNotice(sanitizeCheckLog(null), { at: "2026-10-19T22:10:00.000Z", status: "waiting", drops: 1, ended: 0 });
  log = addNotice(log, { at: "2026-10-19T23:00:00.000Z", status: "sent", drops: 1, ended: 1 });
  assert.equal(log.notices.length, 1);
  assert.equal(log.notices[0].status, "sent");
  assert.equal(describeNotice(log.notices[0]), "LINEでお知らせしました（値下げ1台・掲載終了1台）");
});

test("表示用の文言と日本時間", () => {
  assert.equal(jstDateTime("2026-10-19T22:05:00.000Z"), "10月20日 7:05");
  assert.equal(jstDateTime("bad"), "");
  assert.equal(describeRun({ checked: 3, failed: 0, drops: 0, ended: 0 }), "3台を確認 ・ 変化なし");
  assert.equal(describeRun({ checked: 2, failed: 1, drops: 1, ended: 1 }), "2台を確認 ・ 値下げ1台 ・ 掲載終了1台 ・ 1台は読み取れず（あした再確認）");
  const tally = new Map<string, FolderRunTally>();
  tallyRun(tally, "a".repeat(20), { ok: true, drop: true });
  tallyRun(tally, "a".repeat(20), { ok: false });
  tallyRun(tally, null, { ok: true });
  assert.deepEqual(tally.get("a".repeat(20)), { checked: 1, failed: 1, drops: 1, ended: 0 });
  assert.equal(tally.size, 1);
});

test("毎朝の確認で、ユーザーごとのチェック記録が残る（値下げ・終了・読み取れなかった台数）", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "nokosu-checklog-"));
  process.env.NOKOSU_DATA_DIR = dir;
  try {
    const email = "log@example.com";
    const folder = userFolderOf(email);
    const pathFor = (id: string) => `records/${folder}/${id}.json`;
    const stored = [
      { pathname: pathFor("AU3000000001"), record: car("AU3000000001") },
      { pathname: pathFor("AU3000000002"), record: car("AU3000000002") },
      { pathname: pathFor("AU3000000003"), record: car("AU3000000003") },
      { pathname: pathFor("AU3000000004"), record: car("AU3000000004") },
    ];
    const iso = NOW.toISOString();
    await runDailyCheck({
      now: NOW.getTime(),
      load: async () => stored,
      save: async () => undefined,
      notify: async () => undefined,
      refresh: async (record) => {
        if (record.id === "AU3000000001") return { ...record, lastCheckedAt: iso, totalPrice: "270万円", priceYen: 2_600_000 };
        if (record.id === "AU3000000002") return { ...record, lastCheckedAt: iso, availability: "ended" };
        if (record.id === "AU3000000003") return { ...record, checkAttemptAt: iso }; // 読み取れなかった
        return { ...record, lastCheckedAt: iso };
      },
    });
    const log = await readCheckLog(folder);
    assert.equal(log.runs.length, 1);
    assert.deepEqual(
      { day: log.runs[0].day, checked: log.runs[0].checked, failed: log.runs[0].failed, drops: log.runs[0].drops, ended: log.runs[0].ended },
      { day: "2026-10-20", checked: 3, failed: 1, drops: 1, ended: 1 },
    );
    // 2回目（続きのステップ）は同じ日に足される
    await recordCheckRuns(new Map([[folder, { checked: 2, failed: 0, drops: 0, ended: 0 }]]), new Date("2026-10-19T22:06:00.000Z"));
    assert.equal((await readCheckLog(folder)).runs[0].checked, 5);
    // 記録が無いユーザーは空
    assert.deepEqual(await readCheckLog(userFolderOf("none@example.com")), { runs: [], notices: [] });
    assert.deepEqual(await readCheckLog("../../etc"), { runs: [], notices: [] });
  } finally {
    delete process.env.NOKOSU_DATA_DIR;
    await rm(dir, { recursive: true, force: true });
  }
});

test("LINE通知の結果も記録に渡す（送信・送れなかった）", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "nokosu-checklog-notice-"));
  process.env.NOKOSU_DATA_DIR = dir;
  try {
    const { linkLineUser } = await import("../lib/line-link");
    const { queueEventsForPath } = await import("../lib/notify");
    const email = "notice@example.com";
    await linkLineUser("Unotice00000000000000000000000001", email);
    const folder = userFolderOf(email);
    await queueEventsForPath(`records/${folder}/AU4000000001.json`, [
      { id: "AU4000000001", kind: "drop", name: "x", before: "280万円", after: "270万円", dropYen: 100_000, at: "x" },
    ]);
    const fetchImpl = async (url: string) => {
      if (url.endsWith("/quota")) return { ok: true, status: 200, json: async () => ({ type: "none" }) };
      return { ok: true, status: 200, json: async () => ({}) };
    };
    const logged: { folder: string; status: string; drops: number }[] = [];
    const result = await sendDigests({
      origin: "https://n.example",
      token: "t",
      now: NOW,
      fetchImpl,
      favorites: async () => new Set(["AU4000000001"]),
      log: async (f, entry) => {
        logged.push({ folder: f, status: entry.status, drops: entry.drops });
      },
    });
    assert.equal(result.sent, 1);
    assert.deepEqual(logged, [{ folder, status: "sent", drops: 1 }]);
  } finally {
    delete process.env.NOKOSU_DATA_DIR;
    await rm(dir, { recursive: true, force: true });
  }
});

// ---- CSV ----

test("CSVのセル：カンマ・改行・ダブルクォートを囲み、数式になる先頭文字を無害化する", () => {
  assert.equal(csvCell("普通"), "普通");
  assert.equal(csvCell("a,b"), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell("1行目\n2行目"), '"1行目\n2行目"');
  assert.equal(csvCell("=HYPERLINK(\"x\")"), '"\'=HYPERLINK(""x"")"');
  assert.equal(csvCell("+81"), "'+81");
  assert.equal(csvCell("-1"), "'-1");
  assert.equal(csvCell("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(csvCell(null), "");
  assert.equal(csvCell(undefined), "");
});

test("車の一覧CSV：BOM付き・見出し行・CRLF、掲載中と掲載終了の両方", () => {
  const live = car("AU5000000001", {
    favorite: true,
    memo: "電話した, 試乗OK",
    listedAt: "2026-09-20T00:00:00.000Z",
    priceHistory: [
      { at: "2026-10-01T00:00:00.000Z", priceYen: 2_800_000, totalPrice: "290万円" },
      { at: "2026-10-10T00:00:00.000Z", priceYen: 2_700_000, totalPrice: "280万円" },
    ],
  });
  const ended = car("AU5000000002", {
    availability: "ended",
    endInfo: { at: "2026-10-15T03:00:00.000Z", exact: true, price: "250万円", priceYen: 2_500_000, label: "落札価格" },
    memoEntries: [{ at: "2026-10-02T00:00:00.000Z", text: "=cmd" }],
  });
  const csv = buildListingsCsv([live, ended], "2026-10-20T00:00:00.000Z");
  assert.ok(csv.startsWith(CSV_BOM));
  const lines = csv.slice(1).split("\r\n");
  assert.equal(lines[0], CSV_COLUMNS.join(","));
  assert.equal(lines.at(-1), "");
  const liveRow = recordCsvRow(live, "2026-10-20T00:00:00.000Z");
  const col = (row: string[], name: (typeof CSV_COLUMNS)[number]) => row[CSV_COLUMNS.indexOf(name)];
  assert.equal(liveRow.length, CSV_COLUMNS.length);
  assert.equal(col(liveRow, "掲載状況"), "掲載中");
  assert.equal(col(liveRow, "支払総額（現在／終了時）"), "280万円");
  assert.equal(col(liveRow, "初回保存時の価格"), "290万円");
  assert.equal(col(liveRow, "年式"), "2019(R01)");
  assert.equal(col(liveRow, "走行距離"), "1.2万km");
  assert.equal(col(liveRow, "修復歴"), "なし");
  assert.equal(col(liveRow, "お気に入り"), "はい");
  assert.equal(col(liveRow, "検討状況"), "検討中");
  assert.equal(col(liveRow, "掲載日数"), "掲載から30日");
  assert.equal(col(liveRow, "保存日"), "2026-10-01");
  assert.equal(col(liveRow, "掲載サイト"), "カーセンサー");
  assert.equal(col(liveRow, "掲載元URL"), live.sourceUrl);
  assert.ok(csv.includes('"電話した, 試乗OK"'));
  const endedRow = recordCsvRow(ended, "2026-10-20T00:00:00.000Z");
  assert.equal(col(endedRow, "掲載状況"), "掲載終了");
  assert.equal(col(endedRow, "支払総額（現在／終了時）"), "250万円");
  assert.equal(col(endedRow, "終了時の価格の見出し"), "落札価格");
  assert.equal(col(endedRow, "終了日"), "2026-10-15");
  assert.ok(csv.includes(",'=cmd,"));
  // 古い保存データ（endInfo・priceHistory なし）でも書き出せる
  const old = recordCsvRow(car("AU5000000003", { availability: "ended" }), "2026-10-20T00:00:00.000Z");
  assert.equal(col(old, "終了日"), "不明");
  assert.equal(col(old, "初回保存時の価格"), "280万円");
  assert.equal(csvFilename("2026-10-19T22:05:00.000Z"), "nokosu-list-2026-10-20.csv");
});

// ---- 比較シート ----

test("比較シート：修復歴・掲載日数・終了時の価格・検討状況の行がある", () => {
  const a = car("AU6000000001", { listedAt: "2026-09-01T00:00:00.000Z" });
  const b = car("AU6000000002", {
    highlights: [{ label: "修復歴", value: "あり" }],
    availability: "ended",
    endInfo: { at: "2026-10-15T03:00:00.000Z", exact: false, price: "250万円", priceYen: 2_500_000, label: "最終価格" },
    favorite: true,
  });
  const row = (label: string) => COMPARE_ROWS.find((r) => r.label === label)!;
  assert.deepEqual([...bestIds([a, b], row("修復歴"))], ["AU6000000001"]);
  assert.match(row("掲載日数").value(a), /^掲載から\d+日$/);
  assert.match(row("掲載日数").value(b), /^保存から14日$/);
  assert.equal(row("終了時の価格").value(b), "最終価格 250万円");
  assert.equal(row("終了時の価格").value(a), "—（掲載中）");
  assert.equal(row("終了時の価格").show!([a]), false);
  assert.equal(row("終了時の価格").show!([a, b]), true);
  assert.equal(row("掲載").value(b), "掲載終了（10月15日ごろ終了）");
  assert.equal(row("検討状況").value(b), "検討中 ・ ♡");
});
