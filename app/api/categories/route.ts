import { route, json, fail, sbErr } from "@/lib/api";

export const GET = route(async ({ sb }) => {
  const { data, error } = await sb.from("categories").select("*").order("name");
  return sbErr(error) ?? json(data);
});

export const POST = route(async ({ sb, householdId, req }) => {
  const b = await req.json();
  if (!b.name) return fail("name requerido");
  const { data, error } = await sb.from("categories").insert({ household_id: householdId, name: b.name }).select().single();
  return sbErr(error) ?? json(data, 201);
});
