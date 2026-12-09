import { route, json, sbErr, pick } from "@/lib/api";

export const PATCH = route<{ id: string }>(async ({ sb, req }, { id }) => {
  const b = await req.json();
  const upd = pick(b, ["property_id", "category_id", "description", "amount", "currency", "due_date", "paid_at", "recurrence", "notes"]);
  const { data, error } = await sb.from("expenses").update(upd).eq("id", id).select().single();
  return sbErr(error) ?? json(data);
});

export const DELETE = route<{ id: string }>(async ({ sb }, { id }) => {
  const { error } = await sb.from("expenses").delete().eq("id", id);
  return sbErr(error) ?? json({ ok: true });
});
