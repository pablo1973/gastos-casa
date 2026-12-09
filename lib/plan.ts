export type Inst = { number: number; due_date: string; principal: number; interest: number; amount: number };

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function addMonths(iso: string, m: number): string {
  const [y, mo, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, mo - 1 + m, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, last));
  return t.toISOString().slice(0, 10);
}

/** Sistema francés (cuota fija). annualRate = TNA en %. Rate 0 => cuotas iguales. */
export function buildInstallments(total: number, n: number, annualRate: number, firstDue: string): Inst[] {
  const i = annualRate / 100 / 12;
  const pay = i === 0 ? total / n : (total * i) / (1 - Math.pow(1 + i, -n));
  const out: Inst[] = [];
  let bal = total;
  for (let k = 1; k <= n; k++) {
    const interest = r2(bal * i);
    let principal = r2(pay - interest);
    if (k === n) principal = r2(bal); // cierra saldo exacto
    const amount = r2(principal + interest);
    bal = r2(bal - principal);
    out.push({ number: k, due_date: addMonths(firstDue, k - 1), principal, interest, amount });
  }
  return out;
}
