import { route, json, fail, sbErr } from "@/lib/api";

// GET ?property_id=&month=YYYY-MM&status=pending|collected
export const GET = route(async ({ sb, req }) => {
  const sp = req.nextUrl.searchParams;
  let q = sb.from("incomes").select("*, properties(name)").order("due_date");
  const p = sp.get("property_id"); if (p) q = q.eq("property_id", p);
  const m = sp.get("month");
  if (m) { const [y, mo] = m.split("-").map(Number); q = q.gte("due_date", `${m}-01`).lt("due_date", new Date(Date.UTC(y, mo, 1)).toISOString().slice(0, 10)); }
  const s = sp.get("status");
  if (s === "pending") q = q.is("collected_at", null);
  if (s === "collected") q = q.not("collected_at", "is", null);
  const { data, error } = await q;
  return sbErr(error) ?? json(data);
});

// POST ingreso suelto (sin contrato)
export const POST = route(async ({ sb, householdId, req }) => {
  const b = await req.json();
  if (!(Number(b.amount) >= 0) || !b.due_date) return fail("amount y due_date requeridos");
  const { data, error } = await sb.from("incomes").insert({ household_id: householdId, property_id: b.property_id ?? null, description: b.description ?? "", amount: Number(b.amount), currency: b.currency ?? "ARS", due_date: b.due_date }).select().single();
  return sbErr(error) ?? json(data, 201);
});
