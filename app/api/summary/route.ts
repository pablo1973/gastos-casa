import { route, json, sbErr } from "@/lib/api";
import { addMonths } from "@/lib/plan";

const sum = (a: any[]) => Math.round(a.reduce((s, x) => s + Number(x.amount), 0) * 100) / 100;

// GET ?month=YYYY-MM (default: mes actual). Gastos + cuotas de planes.
export const GET = route(async ({ sb, req }) => {
  const today = new Date().toISOString().slice(0, 10);
  const month = req.nextUrl.searchParams.get("month") ?? today.slice(0, 7);
  const from = `${month}-01`, to = addMonths(from, 1);
  const [ex, ins, cats, props, inc] = await Promise.all([
    sb.from("expenses").select("id,amount,due_date,paid_at,description,currency,property_id,category_id").gte("due_date", from).lt("due_date", to),
    sb.from("installments").select("id,amount,due_date,paid_at,number,plans(name,currency,property_id,category_id)").gte("due_date", from).lt("due_date", to),
    sb.from("categories").select("id,name"),
    sb.from("properties").select("id,name"),
    sb.from("incomes").select("id,amount,due_date,collected_at,description,currency,property_id,lease_id").gte("due_date", from).lt("due_date", to).order("due_date"),
  ]);
  const e = sbErr(ex.error) ?? sbErr(ins.error) ?? sbErr(cats.error) ?? sbErr(props.error);
  if (e) return e;
  const incomes: any[] = inc.error ? [] : inc.data ?? []; // tolera que la migración de alquileres aún no se haya corrido
  const items = [
    ...(ex.data ?? []).map((x: any) => ({ kind: "expense", ...x })),
    ...(ins.data ?? []).map((x: any) => ({ kind: "installment", ...x, description: `${x.plans.name} (cuota ${x.number})`, currency: x.plans.currency, property_id: x.plans.property_id, category_id: x.plans.category_id })),
  ].sort((a, b) => a.due_date.localeCompare(b.due_date));
  const group = (key: "category_id" | "property_id", names: any[]) =>
    names.map((n) => ({ id: n.id, name: n.name, total: sum(items.filter((i) => i[key] === n.id)) })).filter((g) => g.total > 0);
  return json({
    month,
    total: sum(items),
    paid: sum(items.filter((i) => i.paid_at)),
    pending: sum(items.filter((i) => !i.paid_at)),
    overdue: sum(items.filter((i) => !i.paid_at && i.due_date < today)),
    by_category: group("category_id", cats.data ?? []),
    by_property: group("property_id", props.data ?? []),
    items,
    incomes,
    income_total: sum(incomes),
    income_collected: sum(incomes.filter((i: any) => i.collected_at)),
  });
});
