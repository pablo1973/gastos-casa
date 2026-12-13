import { route, json, fail, sbErr } from "@/lib/api";
import { nextAdjustDate, applyPct } from "@/lib/lease";
import { iclChange } from "@/lib/icl";

async function load(sb: any, id: string) {
  const { data } = await sb.from("leases").select("*").eq("id", id).single();
  return data;
}

// GET => sugerencia (no aplica nada). Para ICL consulta al BCRA; FIJO usa fixed_rate; resto: ingreso manual.
export const GET = route<{ id: string }>(async ({ sb }, { id }) => {
  const l = await load(sb, id);
  if (!l) return fail("no encontrado", 404);
  const applied_on = nextAdjustDate(l.start_date, l.last_adjust_date, l.adjust_every_months);
  const base = { applied_on, from_date: l.last_adjust_date ?? l.start_date, current_amount: Number(l.current_amount), index_type: l.index_type };
  const today = new Date().toISOString().slice(0, 10);
  if (l.index_type === "ICL") {
    if (applied_on > today) return json({ ...base, due: false, pct: null, note: "Todavía no corresponde ajustar." });
    try {
      const c = await iclChange(base.from_date, applied_on);
      return json({ ...base, due: true, pct: c.pct, source: "ICL", icl: c, new_amount: applyPct(base.current_amount, c.pct) });
    } catch (e: any) {
      return json({ ...base, due: true, pct: null, source: "ICL", note: `No pude leer el ICL del BCRA (${e.message}). Ingresá el % a mano.` });
    }
  }
  if (l.index_type === "FIJO") return json({ ...base, due: applied_on <= today, pct: Number(l.fixed_rate), source: "FIJO", new_amount: applyPct(base.current_amount, Number(l.fixed_rate)) });
  return json({ ...base, due: applied_on <= today, pct: null, source: l.index_type === "NINGUNO" ? null : "MANUAL", note: l.index_type === "NINGUNO" ? "Este contrato no tiene ajuste." : "Ingresá el % de este ajuste." });
});

// POST {pct, source?} => aplica: actualiza monto actual, cobros futuros sin cobrar, y registra el ajuste.
export const POST = route<{ id: string }>(async ({ sb, householdId, req }, { id }) => {
  const b = await req.json();
  const pct = Number(b.pct);
  if (!Number.isFinite(pct) || pct <= -100) return fail("pct inválido");
  const l = await load(sb, id);
  if (!l) return fail("no encontrado", 404);
  const applied_on = b.applied_on ?? nextAdjustDate(l.start_date, l.last_adjust_date, l.adjust_every_months);
  const old_amount = Number(l.current_amount);
  const new_amount = applyPct(old_amount, pct);
  const u1 = await sb.from("leases").update({ current_amount: new_amount, last_adjust_date: applied_on }).eq("id", id);
  if (u1.error) return sbErr(u1.error)!;
  const u2 = await sb.from("incomes").update({ amount: new_amount }).eq("lease_id", id).is("collected_at", null).gte("due_date", applied_on);
  if (u2.error) return sbErr(u2.error)!;
  const ins = await sb.from("lease_adjustments").insert({ household_id: householdId, lease_id: id, applied_on, old_amount, new_amount, pct, source: b.source ?? "MANUAL" }).select().single();
  return sbErr(ins.error) ?? json({ old_amount, new_amount, pct, applied_on, adjustment: ins.data });
});
