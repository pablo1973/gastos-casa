import { route, json, fail, sbErr } from "@/lib/api";

// POST {collected_at?, amount?} marca cobrado; {undo:true} lo revierte
export const POST = route<{ id: string }>(async ({ sb, req }, { id }) => {
  const b = await req.json().catch(() => ({}));
  const upd = b.undo ? { collected_at: null } : { collected_at: b.collected_at ?? new Date().toISOString().slice(0, 10), ...(b.amount != null ? { amount: Number(b.amount) } : {}) };
  const { data, error } = await sb.from("incomes").update(upd).eq("id", id).select().single();
  if (error) return sbErr(error)!;
  if (!data) return fail("no encontrado", 404);
  return json(data);
});
