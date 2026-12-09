import { route, json, fail } from "@/lib/api";

export const GET = route(async ({ sb, householdId }) => {
  const { data } = await sb.from("households").select("id,name,invite_code").eq("id", householdId!).single();
  return json(data);
});

// POST {action:"create", name} | {action:"join", code}
export const POST = route(
  async ({ sb, req }) => {
    const b = await req.json().catch(() => ({}));
    if (b.action === "create") {
      const { data, error } = await sb.rpc("create_household", { hname: b.name || "Mi hogar" });
      return error ? fail(error.message) : json({ id: data }, 201);
    }
    if (b.action === "join") {
      const { data, error } = await sb.rpc("join_household", { code: b.code });
      return error ? fail(error.message) : json({ id: data });
    }
    return fail("action debe ser create o join");
  },
  { needHousehold: false }
);
