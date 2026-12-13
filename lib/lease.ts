import { addMonths } from "./plan.ts";

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Fecha de cobro de cada mes: día `dueDay` de cada mes desde el mes de inicio. */
export function rentDates(start: string, end: string | null, dueDay: number, maxMonths = 36): string[] {
  const first = start.slice(0, 7) + "-01";
  const out: string[] = [];
  const limit = end ? Math.min(maxMonths, monthsBetween(start, end) + 1) : Math.min(maxMonths, 12);
  for (let k = 0; k < limit; k++) {
    const m = addMonths(first, k);
    out.push(m.slice(0, 7) + "-" + String(dueDay).padStart(2, "0"));
  }
  return out;
}

export function monthsBetween(a: string, b: string): number {
  const [y1, m1] = a.split("-").map(Number), [y2, m2] = b.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
}

/** Próximo ajuste = último ajuste (o inicio) + cada N meses. */
export function nextAdjustDate(start: string, last: string | null, every: number): string {
  return addMonths(last ?? start, every);
}

/** % de variación entre dos valores de un índice. */
export function pctChange(from: number, to: number): number {
  return r2((to / from - 1) * 100);
}

export function applyPct(amount: number, pct: number): number {
  return r2(amount * (1 + pct / 100));
}

/** Aumento promedio por ajuste y acumulado compuesto de los ajustes registrados. */
export function adjustmentStats(pcts: number[]) {
  if (pcts.length === 0) return { count: 0, avg: null as number | null, compound: null as number | null };
  const avg = r2(pcts.reduce((s, p) => s + p, 0) / pcts.length);
  const compound = r2((pcts.reduce((f, p) => f * (1 + p / 100), 1) - 1) * 100);
  return { count: pcts.length, avg, compound };
}
