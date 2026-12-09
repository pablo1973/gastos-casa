import { route, json, fail, sbErr } from "@/lib/api";
import { addMonths } from "@/lib/plan";

const STEP: Record<string, number> = { monthly: 1, bimonthly: 2, yearly: 12 };

// POST body opcional {paid_at, amount}. Si es recurrente, crea el próximo vencimiento.
export const POST = route<{ id: string }>(async ({ sb, req }, { id }) => {
  const b = await req.json().catch(() => ({}));
  const { data: e, error: e0 } = await sb.from("expenses").select("*").eq("id", id).single();
  if (e0 || !e) return fail("no encontrado", 404);
  if (e.paid_at) return fail("ya pagado", 409);
  const paid_at = b.paid_at ?? new Date().toISOString().slice(0, 10);
  const { data, error } = await sb.from("expenses").update({ paid_at, amount: b.amount ?? e.amount }).eq("id", id).select().single();
  if (error) return sbErr(error)!;
  let next = null;
  if (STEP[e.recurrence]) {
    const { id: _i, created_at: _c, ...rest } = e;
    const r = await sb.from("expenses").insert({ ...rest, paid_at: null, due_date: addMonths(e.due_date, STEP[e.recurrence]) }).select().single();
    next = r.data;
  }
  return json({ paid: data, next });
});
