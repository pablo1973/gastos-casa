import { route, json, fail, sbErr } from "@/lib/api";
import { buildInstallments } from "@/lib/plan";

export const GET = route(async ({ sb, req }) => {
  const q = req.nextUrl.searchParams;
  let s = sb.from("plans").select("*, properties(name), categories(name), installments(amount, paid_at, due_date)").order("created_at", { ascending: false });
  if (q.get("property_id")) s = s.eq("property_id", q.get("property_id")!);
  if (q.get("category_id")) s = s.eq("category_id", q.get("category_id")!);
  const { data, error } = await s;
  if (error) return sbErr(error)!;
  const out = (data ?? []).map(({ installments, ...p }: any) => {
    const paid = installments.filter((i: any) => i.paid_at);
    const pend = installments.filter((i: any) => !i.paid_at).sort((a: any, b: any) => a.due_date.localeCompare(b.due_date));
    return {
      ...p,
      paid_count: paid.length,
      remaining_count: pend.length,
      remaining_amount: Math.round(pend.reduce((s: number, i: any) => s + Number(i.amount), 0) * 100) / 100,
      next_due: pend[0]?.due_date ?? null,
    };
  });
  return json(out);
});

// POST {name,total,installments,annual_rate?,first_due,currency?,property_id?,category_id?,notes?}
export const POST = route(async ({ sb, householdId, req }) => {
  const b = await req.json();
  const total = Number(b.total), n = Number(b.installments), rate = Number(b.annual_rate ?? 0);
  if (!b.name || !(total > 0) || !Number.isInteger(n) || n < 1 || n > 600 || !b.first_due || rate < 0)
    return fail("name, total>0, installments (1-600) y first_due requeridos; annual_rate>=0");
  const { data: plan, error } = await sb
    .from("plans")
    .insert({
      household_id: householdId, name: b.name, total, installments: n, annual_rate: rate, first_due: b.first_due,
      currency: b.currency ?? "ARS", property_id: b.property_id ?? null, category_id: b.category_id ?? null, notes: b.notes ?? null,
    })
    .select().single();
  if (error) return sbErr(error)!;
  const rows = buildInstallments(total, n, rate, b.first_due).map((i) => ({ ...i, plan_id: plan.id, household_id: householdId }));
  const r = await sb.from("installments").insert(rows);
  if (r.error) {
    await sb.from("plans").delete().eq("id", plan.id);
    return sbErr(r.error)!;
  }
  return json({ ...plan, installments: rows }, 201);
});
