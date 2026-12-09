import test from "node:test";
import assert from "node:assert/strict";
import { buildInstallments, addMonths } from "./plan.ts";

test("tasa 0: cuotas iguales y suma = total", () => {
  const r = buildInstallments(1200, 12, 0, "2026-01-31");
  assert.equal(r.length, 12);
  assert.equal(r.reduce((s, x) => s + x.principal, 0).toFixed(2), "1200.00");
  assert.ok(r.every((x) => x.interest === 0));
});

test("francés 12% TNA, 12 cuotas, 1000 => cuota ≈ 88.85", () => {
  const r = buildInstallments(1000, 12, 12, "2026-01-10");
  assert.ok(Math.abs(r[0].amount - 88.85) < 0.01);
  assert.equal(r.reduce((s, x) => s + x.principal, 0).toFixed(2), "1000.00");
});

test("fin de mes se ajusta", () => {
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonths("2026-12-15", 2), "2027-02-15");
});
