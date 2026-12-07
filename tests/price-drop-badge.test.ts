import assert from "node:assert/strict";
import test from "node:test";
import { priceDropBadge } from "../lib/price-drop-badge";
import { loanEstimate } from "../lib/loan-estimate";

test("値下げバッジ：額と率", () => {
  const badge = priceDropBadge({
    priceHistory: [
      { at: "a", priceYen: 2_500_000, totalPrice: "250万円" },
      { at: "b", priceYen: 2_200_000, totalPrice: "220万円" },
    ],
    totalPrice: "220万円",
    basePrice: "",
    priceYen: 2_200_000,
  });
  assert.ok(badge);
  assert.equal(badge!.dropYen, 300_000);
  assert.match(badge!.dropLabel, /値下げ/);
  assert.equal(badge!.ratePct, 12);
});

test("値下げなしは null", () => {
  assert.equal(
    priceDropBadge({
      priceHistory: [{ at: "a", priceYen: 2_200_000, totalPrice: "220万円" }],
      totalPrice: "220万円",
      basePrice: "",
      priceYen: 2_200_000,
    }),
    null,
  );
});

test("ローン月額の目安（元利均等）", () => {
  const e = loanEstimate({ principalYen: 2_200_000, downPaymentYen: 200_000, months: 60, annualRatePercent: 3.5 });
  assert.ok(e);
  assert.equal(e!.loanYen, 2_000_000);
  assert.ok(e!.monthlyYen > 30_000 && e!.monthlyYen < 45_000);
  assert.ok(e!.interestYen > 0);
});

test("金利0・頭金で完済", () => {
  const zero = loanEstimate({ principalYen: 1_200_000, downPaymentYen: 0, months: 12, annualRatePercent: 0 });
  assert.equal(zero!.monthlyYen, 100_000);
  const paid = loanEstimate({ principalYen: 100, downPaymentYen: 100, months: 12, annualRatePercent: 1 });
  assert.equal(paid!.monthlyYen, 0);
});

test("節約できた金額：下がった車だけを合計する", async () => {
  const { savingsSummary } = await import("../lib/price-drop-badge");
  const pt = (totalPrice: string) => ({ at: "2026-12-01T00:00:00Z", priceYen: null, totalPrice });
  const down = { priceHistory: [pt("200万円"), pt("185万円")], totalPrice: "185万円", basePrice: "", priceYen: null };
  const up = { priceHistory: [pt("100万円"), pt("110万円")], totalPrice: "110万円", basePrice: "", priceYen: null };
  const none = { priceHistory: [], totalPrice: "90万円", basePrice: "", priceYen: null };
  const s = savingsSummary([down, up, none, { ...down }]);
  assert.equal(s?.totalYen, 300000);
  assert.equal(s?.count, 2);
  assert.match(s!.label, /合計30万円下がりました（2台）/);
  assert.equal(savingsSummary([up, none]), null);
});
