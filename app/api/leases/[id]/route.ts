import { route, json, fail, sbErr, pick } from "@/lib/api";

export const GET = route<{ id: string }>(async ({ sb }, { id }) => {
  const { data, error } = await sb.from("leases").select("*, properties(name), lease_adjustments(*), incomes(*)").eq("id", id).single();
  return sbErr(error) ?? json(data);
});

export const PATCH = route<{ id: string }>(async ({ sb, req }, { id }) => {
  const b = await req.json();
  const upd = pick(b, ["tenant_name", "tenant_contact", "end_date", "adjust_every_months", "index_type", "fixed_rate", "active", "notes"]);
  if (!Object.keys(upd).length) return fail("nada para actualizar");
  const { data, error } = await sb.from("leases").update(upd).eq("id", id).select().single();
  return sbErr(error) ?? json(data);
});

export const DELETE = route<{ id: string }>(async ({ sb }, { id }) => {
  const { error } = await sb.from("leases").delete().eq("id", id);
  return sbErr(error) ?? json({ ok: true });
});
