// ICL (Índice para Contratos de Locación) desde la API oficial del BCRA, Estadísticas Monetarias v4.0.
// Doc: https://web2.bcra.gob.ar/Catalogo/Content/files/pdf/principales-variables-v4.pdf
const BASE = "https://api.bcra.gob.ar/estadisticas/v4.0/monetarias";
export const ICL_VAR = Number(process.env.BCRA_ICL_VARIABLE ?? 40);

type Row = { fecha: string; valor: number };

async function series(from: string, to: string): Promise<Row[]> {
  const r = await fetch(`${BASE}/${ICL_VAR}?desde=${from}&hasta=${to}&limit=3000`, { headers: { Accept: "application/json" }, cache: "no-store" });
  if (!r.ok) throw new Error(`BCRA respondió ${r.status}`);
  const j: any = await r.json();
  const d: Row[] = j?.results?.[0]?.detalle ?? [];
  return d.filter((x) => x && typeof x.valor === "number").sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** Valor del ICL en `date` (o el último publicado anterior, hasta 10 días atrás). */
export async function iclAt(date: string): Promise<{ date: string; value: number }> {
  const rows = await series(addDays(date, -10), date);
  const last = rows[rows.length - 1];
  if (!last) throw new Error(`BCRA no devolvió ICL para ${date}`);
  return { date: last.fecha, value: last.valor };
}

function addDays(iso: string, n: number) {
  const t = new Date(iso + "T12:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

/** Variación del ICL entre dos fechas. */
export async function iclChange(from: string, to: string) {
  const [a, b] = await Promise.all([iclAt(from), iclAt(to)]);
  return { from: a, to: b, pct: Math.round((b.value / a.value - 1) * 10000) / 100 };
}
