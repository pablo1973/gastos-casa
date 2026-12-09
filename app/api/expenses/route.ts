import { route, json, fail, sbErr, pick } from "@/lib/api";

// GET ?property_id=&category_id=&status=paid|pending&from=YYYY-MM-DD&to=YYYY-MM-DD
export const GET = route(async ({ sb, req }) => {
  const q = req.nextUrl.searchParams;
  let s = sb.from("expenses").select("*, properties(name), categories(name)").order("due_date", { ascending: false }).limit(500);
  if (q.get("property_id")) s = s.eq("property_id", q.get("property_id")!);
  if (q.get("category_id")) s = s.eq("category_id", q.get("category_id")!);
  if (q.get("status") === "paid") s = s.not("paid_at", "is", null);
  if (q.get("status") === "pending") s = s.is("paid_at", null);
  if (q.get("from")) s = s.gte("due_date", q.get("from")!);
  if (q.get("to")) s = s.lte("due_date", q.get("to")!);
  const { data, error } = await s;
  return sbErr(error) ?? json(data);
});

export const POST = route(async ({ sb, householdId, req }) => {
  const b = await req.json();
  if (b.amount == null || !b.due_date) return fail("amount y due_date requeridos");
  const row = {
    household_id: householdId,
    ...pick(b, ["property_id", "category_id", "description", "amount", "currency", "due_date", "paid_at", "recurrence", "notes"]),
  };
  const { data, error } = await sb.from("expenses").insert(row).select().single();
  return sbErr(error) ?? json(data, 201);
});
