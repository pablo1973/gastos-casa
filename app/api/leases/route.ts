import { route, json, fail, sbErr } from "@/lib/api";
import { rentDates } from "@/lib/lease";

// GET ?property_id=  -> contratos con propiedad y ajustes
export const GET = route(async ({ sb, req }) => {
  let q = sb.from("leases").select("*, properties(name), lease_adjustments(id,applied_on,old_amount,new_amount,pct,source)").order("start_date", { ascending: false });
  const p = req.nextUrl.searchParams.get("property_id");
  if (p) q = q.eq("property_id", p);
  const { data, error } = await q;
  return sbErr(error) ?? json(data);
});

// POST crea el contrato y genera los cobros mensuales (hasta fin de contrato, máx 36; sin fin: 12 meses)
export const POST = route(async ({ sb, householdId, req }) => {
  const b = await req.json();
  if (!b.property_id || !b.tenant_name || !b.start_date || !(Number(b.initial_amount) > 0)) return fail("property_id, tenant_name, start_date e initial_amount requeridos");
  const index_type = b.index_type ?? "ICL";
  if (index_type === "FIJO" && !(Number(b.fixed_rate) > 0)) return fail("fixed_rate requerido para ajuste fijo");
  const row = {
    household_id: householdId,
    property_id: b.property_id,
    tenant_name: b.tenant_name,
    tenant_contact: b.tenant_contact ?? null,
    start_date: b.start_date,
    end_date: b.end_date || null,
    due_day: Number(b.due_day ?? 10),
    currency: b.currency ?? "ARS",
    initial_amount: Number(b.initial_amount),
    current_amount: Number(b.initial_amount),
    adjust_every_months: Number(b.adjust_every_months ?? 3),
    index_type,
    fixed_rate: index_type === "FIJO" ? Number(b.fixed_rate) : null,
    notes: b.notes ?? null,
  };
  const { data: lease, error } = await sb.from("leases").insert(row).select().single();
  if (error) return sbErr(error)!;
  const dates = rentDates(row.start_date, row.end_date, row.due_day);
  const { error: e2 } = await sb.from("incomes").insert(
    dates.map((d) => ({ household_id: householdId, property_id: row.property_id, lease_id: lease.id, description: `Alquiler ${row.tenant_name}`, amount: row.initial_amount, currency: row.currency, due_date: d }))
  );
  if (e2) return sbErr(e2)!;
  return json({ ...lease, incomes_created: dates.length }, 201);
});
