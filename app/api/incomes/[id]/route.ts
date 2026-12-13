import { route, json, sbErr } from "@/lib/api";

export const DELETE = route<{ id: string }>(async ({ sb }, { id }) => {
  const { error } = await sb.from("incomes").delete().eq("id", id);
  return sbErr(error) ?? json({ ok: true });
});
