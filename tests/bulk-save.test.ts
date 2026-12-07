import test from "node:test";
import assert from "node:assert/strict";
import { bulkSummary, planBulkSave, runBulkSave } from "../lib/bulk-save";

const cs = (n: number) => `https://www.carsensor.net/usedcar/detail/AU${String(1000000000 + n)}/index.html`;

test("貼った文字から最大10件・重複と不正を外す", () => {
  const text = [cs(1), cs(1), "トヨタ", "https://example.com/x", ...Array.from({ length: 11 }, (_, i) => cs(i + 2))].join("\n");
  const plan = planBulkSave(text);
  assert.equal(plan.targets.length, 10);
  assert.equal(plan.duplicates, 1);
  assert.equal(plan.invalid.length, 2);
  assert.equal(plan.overflow, 2);
  assert.equal(planBulkSave("").targets.length, 0);
});

test("1件ずつ順番、取りに行った間だけ待つ。保存済みは取りに行かない。止められる", async () => {
  const plan = planBulkSave([cs(1), cs(2), cs(3), cs(4)].join("\n"));
  const log: string[] = [];
  let inFlight = 0;
  let maxInFlight = 0;
  const outcomes = await runBulkSave(plan.targets, {
    fetchOne: async (url) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      log.push(`fetch:${url.match(/AU\d+/)![0]}`);
      await new Promise((r) => setTimeout(r, 1));
      inFlight -= 1;
      if (url.includes("1000000003")) return { status: "error", message: "掲載ページへ接続できませんでした。" };
      if (url.includes("1000000004")) return { status: "ended" };
      return { status: "ok", listing: { id: "x", title: "車" } };
    },
    saveOne: async () => void log.push("save"),
    wait: async (ms) => void log.push(`wait:${ms}`),
    isSaved: (id) => id === plan.targets[1].id,
    gapMs: 4000,
  });
  assert.equal(maxInFlight, 1);
  assert.deepEqual(outcomes.map((o) => o.kind), ["saved", "skipped", "error", "ended"]);
  assert.deepEqual(log, ["fetch:AU1000000001", "save", "wait:4000", "fetch:AU1000000003", "wait:4000", "fetch:AU1000000004"]);
  assert.equal(bulkSummary(outcomes, 4), "1台を保存しました。1台はもう保存しています。1台は掲載が終わっていました。1台は保存できませんでした。");

  let calls = 0;
  const stopped = await runBulkSave(plan.targets, {
    fetchOne: async () => {
      calls += 1;
      return { status: "ended" };
    },
    saveOne: async () => {},
    wait: async () => {},
    shouldStop: () => calls >= 1,
  });
  assert.equal(stopped.length, 1);
  assert.match(bulkSummary(stopped, 4), /3台は止めたので取りに行っていません/);
});
