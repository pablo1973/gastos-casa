import { route, json, sbErr } from "@/lib/api";

export const PATCH = route<{ id: string }>(async ({ sb, req }, { id }) => {
  const b = await req.json();
  const { data, error } = await sb.from("properties").update({ name: b.name }).eq("id", id).select().single();
  return sbErr(error) ?? json(data);
});

export const DELETE = route<{ id: string }>(async ({ sb }, { id }) => {
  const { error } = await sb.from("properties").delete().eq("id", id);
  return sbErr(error) ?? json({ ok: true });
});
