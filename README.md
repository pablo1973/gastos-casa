# Gastos Casa — API + PWA para celular

Next.js (API routes + PWA) + Supabase (Postgres, Auth, RLS). Multiusuario por hogar (vos + esposa).

## Deploy (cloud gratis)
1. Supabase → New project → SQL Editor → pegar y ejecutar `supabase/schema.sql`.
2. Supabase → Settings → API: copiar `Project URL` y `anon key`.
3. Vercel → importar este proyecto (subir a GitHub primero) → Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Abrir la URL en el celular → menú del navegador → "Agregar a pantalla de inicio".
5. Crear cuenta → "Crear hogar" → en Ajustes copiar el código y pasárselo a tu esposa ("Unirme").

Local: `cp .env.example .env.local` (completar) → `npm install` → `npm run dev`. Tests: `npm test`.

## API (todas requieren `Authorization: Bearer <access_token de Supabase>`)
| Método | Ruta | Uso |
|---|---|---|
| GET/POST | /api/household | info / `{action:"create",name}` · `{action:"join",code}` |
| GET/POST | /api/properties · PATCH/DELETE /api/properties/:id | propiedades |
| GET/POST | /api/categories · DELETE /api/categories/:id | ABL, gas, luz, colegio… |
| GET/POST | /api/expenses | filtros: property_id, category_id, status=paid\|pending, from, to |
| PATCH/DELETE | /api/expenses/:id | editar / borrar |
| POST | /api/expenses/:id/pay | pagar; si es recurrente crea el próximo vencimiento |
| GET/POST | /api/plans | POST `{name,total,installments,annual_rate,first_due,...}` genera cuotas (sistema francés; TNA 0 = cuotas iguales) |
| GET/DELETE | /api/plans/:id | detalle con cuotas |
| POST | /api/installments/:id/pay | pagar cuota (`{undo:true}` revierte) |
| GET | /api/summary?month=YYYY-MM | totales, pagado/pendiente/vencido, por categoría y propiedad |

Gasto: `{description, amount, currency, due_date, paid_at, recurrence: none|monthly|bimonthly|yearly, property_id, category_id, notes}`.

Token para probar con curl: login en la app → DevTools → `localStorage` (clave `sb-…-auth-token`) → `access_token`.
