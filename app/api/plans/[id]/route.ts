import { route, json, fail, sbErr } from "@/lib/api";

export const GET = route<{ id: string }>(async ({ sb }, { id }) => {
  const { data, error } = await sb.from("plans").select("*, installments(*)").eq("id", id).single();
  if (error || !data) return fail("no encontrado", 404);
  data.installments.sort((a: any, b: any) => a.number - b.number);
  return json(data);
});

export const DELETE = route<{ id: string }>(async ({ sb }, { id }) => {
  const { error } = await sb.from("plans").delete().eq("id", id);
  return sbErr(error) ?? json({ ok: true });
});
