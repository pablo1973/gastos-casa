import test from "node:test";
import assert from "node:assert/strict";
import { rentDates, nextAdjustDate, pctChange, applyPct, adjustmentStats } from "./lease.ts";

test("rentDates: contrato 6 meses, día 10", () => {
  const d = rentDates("2026-01-15", "2026-06-30", 10);
  assert.equal(d.length, 6);
  assert.equal(d[0], "2026-01-10");
  assert.equal(d[5], "2026-06-10");
});
test("rentDates: sin fin = 12 meses", () => {
  assert.equal(rentDates("2026-03-01", null, 5).length, 12);
});
test("próximo ajuste", () => {
  assert.equal(nextAdjustDate("2026-01-15", null, 3), "2026-04-15");
  assert.equal(nextAdjustDate("2026-01-15", "2026-04-15", 3), "2026-07-15");
});
test("pct y aplicar", () => {
  assert.equal(pctChange(100, 112.5), 12.5);
  assert.equal(applyPct(1000000, 12.5), 1125000);
});
test("promedio y acumulado", () => {
  const s = adjustmentStats([10, 10]);
  assert.equal(s.avg, 10);
  assert.equal(s.compound, 21);
  assert.equal(adjustmentStats([]).avg, null);
});
