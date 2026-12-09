import { route, json, sbErr } from "@/lib/api";

// POST body opcional {paid_at}. Body {undo:true} revierte el pago.
export const POST = route<{ id: string }>(async ({ sb, req }, { id }) => {
  const b = await req.json().catch(() => ({}));
  const paid_at = b.undo ? null : b.paid_at ?? new Date().toISOString().slice(0, 10);
  const { data, error } = await sb.from("installments").update({ paid_at }).eq("id", id).select().single();
  return sbErr(error) ?? json(data);
});
