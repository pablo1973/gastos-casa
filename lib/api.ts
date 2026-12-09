import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

export type Ctx = { sb: SupabaseClient; userId: string; householdId: string | null; req: NextRequest };

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const fail = (msg: string, status = 400) => json({ error: msg }, status);

/** Autentica con Bearer token de Supabase; el cliente usa ese JWT => RLS aplica. */
export function route<P = Record<string, string>>(
  fn: (c: Ctx, params: P) => Promise<NextResponse>,
  opts: { needHousehold?: boolean } = { needHousehold: true }
) {
  return async (req: NextRequest, { params }: { params: Promise<P> }) => {
    const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return fail("no autenticado", 401);
    const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: u, error } = await sb.auth.getUser(token);
    if (error || !u.user) return fail("token inválido", 401);
    const { data: m } = await sb.from("household_members").select("household_id").eq("user_id", u.user.id).limit(1);
    const householdId = m?.[0]?.household_id ?? null;
    if (opts.needHousehold !== false && !householdId) return fail("sin hogar: crear o unirse primero", 409);
    try {
      return await fn({ sb, userId: u.user.id, householdId, req }, await params);
    } catch (e: any) {
      return fail(e?.message ?? "error", 500);
    }
  };
}

export const pick = <T extends object>(o: any, keys: (keyof T | string)[]) =>
  Object.fromEntries(keys.filter((k) => o && o[k as string] !== undefined).map((k) => [k, o[k as string]]));

export const sbErr = (error: { message: string } | null) => (error ? fail(error.message, 400) : null);
