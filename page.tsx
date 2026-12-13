"use client";
import { useEffect, useState, useCallback } from "react";
import { createClient, Session } from "@supabase/supabase-js";

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
const money = (n: number, c = "ARS") => new Intl.NumberFormat("es-AR", { style: "currency", currency: c, maximumFractionDigits: 0 }).format(n);
const today = () => new Date().toISOString().slice(0, 10);
const fdate = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("es-AR", { day: "2-digit", month: "short" });

type Tab = "resumen" | "propiedades" | "gastos" | "planes" | "ajustes";

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(false);
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = sb.auth.onAuthStateChange((e, s) => {
      if (e === "PASSWORD_RECOVERY") setRecovery(true);
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (!ready) return null;
  if (recovery && session) return <NewPassword done={() => { setRecovery(false); history.replaceState(null, "", "/"); }} />;
  return session ? <Main token={session.access_token} /> : <Login onRecovery={() => setRecovery(true)} />;
}

function NewPassword({ done }: { done: () => void }) {
  const [p1, setP1] = useState(""), [p2, setP2] = useState(""), [msg, setMsg] = useState("");
  async function save() {
    if (p1.length < 6) return setMsg("Mínimo 6 caracteres.");
    if (p1 !== p2) return setMsg("Las contraseñas no coinciden.");
    const { error } = await sb.auth.updateUser({ password: p1 });
    if (error) setMsg(error.message); else done();
  }
  return (
    <main>
      <h1>Nueva contraseña</h1>
      <div className="card">
        <label>Contraseña nueva</label><input type="password" value={p1} onChange={(e) => setP1(e.target.value)} autoComplete="new-password" />
        <label>Repetila</label><input type="password" value={p2} onChange={(e) => setP2(e.target.value)} autoComplete="new-password" />
        {msg && <p className="bad">{msg}</p>}
        <button style={{ width: "100%" }} onClick={save}>Guardar</button>
      </div>
    </main>
  );
}

function Login({ onRecovery }: { onRecovery: () => void }) {
  const [email, setEmail] = useState(""), [pass, setPass] = useState(""), [code, setCode] = useState(""), [msg, setMsg] = useState("");
  const [mode, setMode] = useState<"login" | "signup" | "forgot" | "code">("login");
  async function go() {
    setMsg("");
    const signup = mode === "signup";
    const r = signup ? await sb.auth.signUp({ email, password: pass }) : await sb.auth.signInWithPassword({ email, password: pass });
    if (r.error) setMsg(r.error.message);
    else if (signup && !r.data.session) setMsg("Revisá tu mail para confirmar la cuenta.");
  }
  async function sendCode() {
    setMsg("");
    if (!email) return setMsg("Escribí tu email.");
    const { error } = await sb.auth.resetPasswordForEmail(email);
    if (error) return setMsg(error.message);
    setMode("code");
    setMsg("Si el email existe, te enviamos un código. Revisá spam.");
  }
  async function verify() {
    setMsg("");
    onRecovery();
    const { error } = await sb.auth.verifyOtp({ email, token: code.trim(), type: "recovery" });
    if (error) setMsg("Código inválido o vencido.");
  }
  const link = (t: string, m: typeof mode) => <a href="#" onClick={(e) => { e.preventDefault(); setMsg(""); setMode(m); }}>{t}</a>;
  return (
    <main>
      <h1>🏠 Gastos Casa</h1>
      <div className="card">
        <label>Email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" disabled={mode === "code"} />
        {(mode === "login" || mode === "signup") && <><label>Contraseña</label><input type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} /></>}
        {mode === "code" && <><label>Código recibido por mail</label><input inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoComplete="one-time-code" /></>}
        {msg && <p className={mode === "code" && msg.startsWith("Si el email") ? "mut" : "bad"}>{msg}</p>}
        {(mode === "login" || mode === "signup") && <button style={{ width: "100%" }} onClick={go}>{mode === "signup" ? "Crear cuenta" : "Entrar"}</button>}
        {mode === "forgot" && <button style={{ width: "100%" }} onClick={sendCode}>Enviarme el código</button>}
        {mode === "code" && <button style={{ width: "100%" }} disabled={code.length < 6} onClick={verify}>Verificar código</button>}
        <p style={{ textAlign: "center" }}>
          {mode === "login" && <>{link("Crear cuenta", "signup")}<br />{link("Olvidé mi contraseña", "forgot")}</>}
          {mode === "signup" && link("Ya tengo cuenta", "login")}
          {mode === "forgot" && link("Volver a entrar", "login")}
          {mode === "code" && <>{link("Reenviar código", "forgot")}<br />{link("Volver a entrar", "login")}</>}
        </p>
      </div>
    </main>
  );
}

function Main({ token }: { token: string }) {
  const api = useCallback(async (path: string, method = "GET", body?: unknown) => {
    const r = await fetch("/api" + path, { method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || "error"), { status: r.status });
    return j;
  }, [token]);

  const [tab, setTab] = useState<Tab>("resumen");
  const [hh, setHh] = useState<any>(undefined);
  const [cats, setCats] = useState<any[]>([]);
  const [props, setProps] = useState<any[]>([]);
  const [err, setErr] = useState("");

  const loadBase = useCallback(async () => {
    try {
      setHh(await api("/household"));
      setCats(await api("/categories"));
      setProps(await api("/properties"));
    } catch (e: any) { if (e.status === 409) setHh(null); else setErr(e.message); }
  }, [api]);
  useEffect(() => { loadBase(); }, [loadBase]);

  if (hh === undefined) return <main>Cargando…</main>;
  if (hh === null) return <Setup api={api} done={loadBase} />;

  return (
    <>
      <main>
        {err && <p className="bad" onClick={() => setErr("")}>{err}</p>}
        {tab === "resumen" && <Resumen api={api} />}
        {tab === "propiedades" && <Propiedades api={api} cats={cats} props={props} />}
        {tab === "gastos" && <Gastos api={api} cats={cats} props={props} />}
        {tab === "planes" && <Planes api={api} cats={cats} props={props} />}
        {tab === "ajustes" && <Ajustes api={api} hh={hh} cats={cats} props={props} reload={loadBase} />}
      </main>
      <nav>
        {([["resumen", "📊", "Resumen"], ["propiedades", "🏠", "Propiedades"], ["gastos", "🧾", "Gastos"], ["planes", "💳", "Planes"], ["ajustes", "⚙️", "Ajustes"]] as const).map(([k, i, l]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}><span>{i}</span>{l}</button>
        ))}
      </nav>
    </>
  );
}

function Setup({ api, done }: { api: any; done: () => void }) {
  const [name, setName] = useState("Mi casa"), [code, setCode] = useState(""), [msg, setMsg] = useState("");
  const run = (b: any) => api("/household", "POST", b).then(done).catch((e: any) => setMsg(e.message));
  return (
    <main>
      <h1>Configurar hogar</h1>
      <div className="card"><label>Crear hogar nuevo</label><input value={name} onChange={(e) => setName(e.target.value)} />
        <button style={{ width: "100%" }} onClick={() => run({ action: "create", name })}>Crear</button></div>
      <div className="card"><label>Unirme con código de invitación</label><input value={code} onChange={(e) => setCode(e.target.value)} />
        <button className="ghost" style={{ width: "100%" }} onClick={() => run({ action: "join", code })}>Unirme</button></div>
      {msg && <p className="bad">{msg}</p>}
      <button className="ghost" onClick={() => sb.auth.signOut()}>Salir</button>
    </main>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return <div className="sheet" onClick={onClose}><div onClick={(e) => e.stopPropagation()}><div className="row"><h1>{title}</h1><button className="ghost sm" onClick={onClose}>✕</button></div>{children}</div></div>;
}

function Resumen({ api }: { api: any }) {
  const [month, setMonth] = useState(today().slice(0, 7));
  const [d, setD] = useState<any>(null);
  const load = useCallback(() => api(`/summary?month=${month}`).then(setD), [api, month]);
  useEffect(() => { load(); }, [load]);
  const pay = async (it: any) => {
    await api(it.kind === "expense" ? `/expenses/${it.id}/pay` : `/installments/${it.id}/pay`, "POST", {});
    load();
  };
  return (
    <>
      <div className="row"><h1>Resumen</h1><input type="month" style={{ width: "auto" }} value={month} onChange={(e) => setMonth(e.target.value)} /></div>
      {d && (
        <>
          <div className="card"><div className="mut">Total del mes</div><div className="big">{money(d.total)}</div>
            <div className="bar" style={{ margin: "8px 0" }}><i style={{ width: `${d.total ? (d.paid / d.total) * 100 : 0}%` }} /></div>
            <div className="row"><span className="ok">Pagado {money(d.paid)}</span><span>Pendiente {money(d.pending)}</span></div>
            {d.overdue > 0 && <div className="bad">Vencido {money(d.overdue)}</div>}</div>
          {d.by_category.length > 0 && <><h2>Por categoría</h2><div className="card">{d.by_category.map((g: any) => <div className="row" key={g.id}><span>{g.name}</span><b>{money(g.total)}</b></div>)}</div></>}
          {d.by_property.length > 0 && <><h2>Por propiedad</h2><div className="card">{d.by_property.map((g: any) => <div className="row" key={g.id}><span>{g.name}</span><b>{money(g.total)}</b></div>)}</div></>}
          <h2>Vencimientos</h2>
          {d.items.length === 0 && <p className="mut">Sin movimientos este mes.</p>}
          {d.items.map((it: any) => (
            <div className="card row" key={it.kind + it.id}>
              <div><div>{it.description || "(sin detalle)"}</div><div className={"mut " + (!it.paid_at && it.due_date < today() ? "bad" : "")}>{fdate(it.due_date)} · {money(it.amount, it.currency)}</div></div>
              {it.paid_at ? <span className="ok">✓</span> : <button className="sm" onClick={() => pay(it)}>Pagar</button>}
            </div>
          ))}
        </>
      )}
    </>
  );
}

function Propiedades({ api, cats, props }: { api: any; cats: any[]; props: any[] }) {
  const [month, setMonth] = useState(today().slice(0, 7));
  const [view, setView] = useState<"prop" | "cat">("prop");
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => { api(`/summary?month=${month}`).then((d: any) => setItems(d.items)); }, [api, month]);
  const sum = (a: any[], cur: string) => a.filter((x) => x.currency === cur).reduce((t, x) => t + Number(x.amount), 0);
  const tot = (a: any[]) => { const usd = sum(a, "USD"); return money(sum(a, "ARS")) + (usd ? " + " + money(usd, "USD") : ""); };
  const pend = (a: any[]) => a.filter((x) => !x.paid_at);
  const pn = (id: string | null) => props.find((p) => p.id === id)?.name ?? "Sin propiedad";
  const cn = (id: string | null) => cats.find((c) => c.id === id)?.name ?? "Sin categoría";
  const by = (list: any[], key: string, id: string | null) => list.filter((x) => (x[key] ?? null) === id);
  const line = (x: any) => (
    <div className="row mut" key={x.kind + x.id}><span>{x.paid_at ? "✓ " : ""}{x.description || "(sin detalle)"} · {fdate(x.due_date)}</span><span>{money(x.amount, x.currency)}</span></div>
  );
  const propIds: (string | null)[] = [...props.map((p) => p.id), null];
  const catIds: (string | null)[] = [...cats.map((c) => c.id), null];
  const head = (name: string, a: any[]) => (
    <div className="row"><b>{name}</b><b>{tot(a)}</b></div>
  );
  const sub = (a: any[]) => pend(a).length > 0 && <div className="mut">Pendiente {tot(pend(a))}</div>;
  return (
    <>
      <div className="row"><h1>Propiedades</h1><input type="month" style={{ width: "auto" }} value={month} onChange={(e) => setMonth(e.target.value)} /></div>
      <div className="grid">
        <button className={view === "prop" ? "" : "ghost"} onClick={() => setView("prop")}>Por propiedad</button>
        <button className={view === "cat" ? "" : "ghost"} onClick={() => setView("cat")}>Por categoría</button>
      </div>
      <div className="card row" style={{ marginTop: 10 }}><span className="mut">Total del mes</span><b>{tot(items)}</b></div>
      {view === "prop" && propIds.map((pid) => {
        const mine = by(items, "property_id", pid);
        if (pid === null && mine.length === 0) return null;
        return (
          <div className="card" key={pid ?? "none"}>
            {head("🏠 " + pn(pid), mine)}{sub(mine)}
            {mine.length === 0 && <div className="mut">Sin movimientos este mes.</div>}
            {catIds.map((cid) => {
              const c = by(mine, "category_id", cid);
              if (c.length === 0) return null;
              return (
                <div key={cid ?? "none"} style={{ marginTop: 10, paddingLeft: 10, borderLeft: "3px solid var(--line)" }}>
                  <div className="row"><span>{cn(cid)}</span><b>{tot(c)}</b></div>
                  {c.map(line)}
                </div>
              );
            })}
          </div>
        );
      })}
      {view === "cat" && catIds.map((cid) => {
        const mine = by(items, "category_id", cid);
        if (mine.length === 0) return null;
        return (
          <div className="card" key={cid ?? "none"}>
            {head(cn(cid) + " — todas las propiedades", mine)}{sub(mine)}
            {propIds.map((pid) => {
              const c = by(mine, "property_id", pid);
              if (c.length === 0) return null;
              return (
                <div key={pid ?? "none"} style={{ marginTop: 10, paddingLeft: 10, borderLeft: "3px solid var(--line)" }}>
                  <div className="row"><span>🏠 {pn(pid)}</span><b>{tot(c)}</b></div>
                  {c.map(line)}
                </div>
              );
            })}
          </div>
        );
      })}
    </>
  );
}

function Gastos({ api, cats, props }: { api: any; cats: any[]; props: any[] }) {
  const [list, setList] = useState<any[]>([]);
  const [status, setStatus] = useState("");
  const [fProp, setFProp] = useState(""), [fCat, setFCat] = useState("");
  const [open, setOpen] = useState(false);
  const blank = { description: "", amount: "", due_date: today(), category_id: "", property_id: "", recurrence: "none", currency: "ARS" };
  const [f, setF] = useState<any>(blank);
  const load = useCallback(() => {
    const q = new URLSearchParams();
    if (status) q.set("status", status);
    if (fProp) q.set("property_id", fProp);
    if (fCat) q.set("category_id", fCat);
    return api(`/expenses?${q}`).then(setList);
  }, [api, status, fProp, fCat]);
  useEffect(() => { load(); }, [load]);
  async function save() {
    await api("/expenses", "POST", { ...f, amount: Number(f.amount), category_id: f.category_id || null, property_id: f.property_id || null });
    setOpen(false); setF(blank); load();
  }
  return (
    <>
      <h1>Gastos</h1>
      <div className="grid">
        <select value={fProp} onChange={(e) => setFProp(e.target.value)}><option value="">Todas las propiedades</option>{props.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select value={fCat} onChange={(e) => setFCat(e.target.value)}><option value="">Todas las categorías</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </div>
      <select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Todos</option><option value="pending">Pendientes</option><option value="paid">Pagados</option></select>
      <div className="card row"><span className="mut">{list.length} gastos</span><b>{money(list.filter((x) => x.currency === "ARS").reduce((a, x) => a + Number(x.amount), 0))}{list.some((x) => x.currency === "USD") && " + USD " + list.filter((x) => x.currency === "USD").reduce((a, x) => a + Number(x.amount), 0)}</b></div>
      {list.map((x) => (
        <div className="card row" key={x.id}>
          <div><div>{x.description || x.categories?.name || "Gasto"}</div>
            <div className="mut">{x.categories?.name} {x.properties?.name && "· " + x.properties.name} · {fdate(x.due_date)}</div></div>
          <div style={{ textAlign: "right" }}><b>{money(x.amount, x.currency)}</b><div>
            {x.paid_at ? <span className="ok mut">pagado</span> : <button className="sm" onClick={() => api(`/expenses/${x.id}/pay`, "POST", {}).then(load)}>Pagar</button>}{" "}
            <button className="sm danger" onClick={() => confirm("¿Borrar?") && api(`/expenses/${x.id}`, "DELETE").then(load)}>🗑</button></div></div>
        </div>
      ))}
      <button className="fab" onClick={() => setOpen(true)}>+</button>
      {open && (
        <Sheet title="Nuevo gasto" onClose={() => setOpen(false)}>
          <label>Detalle</label><input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          <label>Monto</label><input inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          <label>Vencimiento</label><input type="date" value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} />
          <label>Categoría</label><select value={f.category_id} onChange={(e) => setF({ ...f, category_id: e.target.value })}><option value="">—</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <label>Propiedad</label><select value={f.property_id} onChange={(e) => setF({ ...f, property_id: e.target.value })}><option value="">—</option>{props.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <label>Se repite</label><select value={f.recurrence} onChange={(e) => setF({ ...f, recurrence: e.target.value })}><option value="none">No</option><option value="monthly">Mensual</option><option value="bimonthly">Bimestral</option><option value="yearly">Anual</option></select>
          <label>Moneda</label><select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}><option>ARS</option><option>USD</option></select>
          <button style={{ width: "100%" }} disabled={!f.amount} onClick={save}>Guardar</button>
        </Sheet>
      )}
    </>
  );
}

function Planes({ api, cats, props }: { api: any; cats: any[]; props: any[] }) {
  const [list, setList] = useState<any[]>([]);
  const [fProp, setFProp] = useState("");
  const [open, setOpen] = useState(false);
  const [det, setDet] = useState<any>(null);
  const blank = { name: "", total: "", installments: "12", annual_rate: "0", first_due: today(), category_id: "", property_id: "", currency: "ARS" };
  const [f, setF] = useState<any>(blank);
  const load = useCallback(() => api(`/plans${fProp ? `?property_id=${fProp}` : ""}`).then(setList), [api, fProp]);
  useEffect(() => { load(); }, [load]);
  const total = Number(f.total) || 0, n = Number(f.installments) || 1, i = Number(f.annual_rate) / 1200;
  const preview = total ? (i === 0 ? total / n : (total * i) / (1 - Math.pow(1 + i, -n))) : 0;
  async function save() {
    await api("/plans", "POST", { ...f, total, installments: n, annual_rate: Number(f.annual_rate), category_id: f.category_id || null, property_id: f.property_id || null });
    setOpen(false); setF(blank); load();
  }
  const show = async (id: string) => setDet(await api(`/plans/${id}`));
  const toggle = async (ins: any) => { await api(`/installments/${ins.id}/pay`, "POST", ins.paid_at ? { undo: true } : {}); show(det.id); load(); };
  return (
    <>
      <h1>Planes de financiación</h1>
      <select value={fProp} onChange={(e) => setFProp(e.target.value)}><option value="">Todas las propiedades</option>{props.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      {list.length > 0 && <div className="card row"><span className="mut">Resta pagar ({list.length} planes)</span><b>{money(list.filter((p) => p.currency === "ARS").reduce((a, p) => a + Number(p.remaining_amount), 0))}</b></div>}
      {list.length === 0 && <p className="mut">Sin planes. Tocá + para crear uno.</p>}
      {list.map((p) => (
        <div className="card" key={p.id} onClick={() => show(p.id)}>
          <div className="row"><b>{p.name}</b><span className="mut">{p.paid_count}/{p.installments}</span></div>
          {(p.properties?.name || p.categories?.name) && <div className="mut">{[p.properties?.name, p.categories?.name].filter(Boolean).join(" · ")}</div>}
          <div className="bar" style={{ margin: "8px 0" }}><i style={{ width: `${(p.paid_count / p.installments) * 100}%` }} /></div>
          <div className="row mut"><span>Resta {money(p.remaining_amount, p.currency)}</span><span>{p.next_due && "Próx. " + fdate(p.next_due)}</span></div>
        </div>
      ))}
      <button className="fab" onClick={() => setOpen(true)}>+</button>
      {open && (
        <Sheet title="Nuevo plan" onClose={() => setOpen(false)}>
          <label>Nombre</label><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <label>Monto financiado</label><input inputMode="decimal" value={f.total} onChange={(e) => setF({ ...f, total: e.target.value })} />
          <div className="grid"><div><label>Cuotas</label><input inputMode="numeric" value={f.installments} onChange={(e) => setF({ ...f, installments: e.target.value })} /></div>
            <div><label>TNA %</label><input inputMode="decimal" value={f.annual_rate} onChange={(e) => setF({ ...f, annual_rate: e.target.value })} /></div></div>
          <label>Primer vencimiento</label><input type="date" value={f.first_due} onChange={(e) => setF({ ...f, first_due: e.target.value })} />
          <label>Categoría</label><select value={f.category_id} onChange={(e) => setF({ ...f, category_id: e.target.value })}><option value="">—</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <label>Propiedad</label><select value={f.property_id} onChange={(e) => setF({ ...f, property_id: e.target.value })}><option value="">—</option>{props.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <label>Moneda</label><select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}><option>ARS</option><option>USD</option></select>
          {preview > 0 && <div className="card">Cuota ≈ <b>{money(preview, f.currency)}</b> · Total a pagar ≈ <b>{money(preview * n, f.currency)}</b></div>}
          <button style={{ width: "100%" }} disabled={!f.name || !total} onClick={save}>Crear plan</button>
        </Sheet>
      )}
      {det && (
        <Sheet title={det.name} onClose={() => setDet(null)}>
          {det.installments.map((x: any) => (
            <div className="row card" key={x.id}>
              <div><div>Cuota {x.number} · {fdate(x.due_date)}</div><div className="mut">Capital {money(x.principal, det.currency)} + interés {money(x.interest, det.currency)}</div></div>
              <div style={{ textAlign: "right" }}><b>{money(x.amount, det.currency)}</b><div><button className={"sm " + (x.paid_at ? "ghost" : "")} onClick={() => toggle(x)}>{x.paid_at ? "✓ Pagada" : "Pagar"}</button></div></div>
            </div>
          ))}
          <button className="danger" style={{ width: "100%" }} onClick={() => confirm("¿Borrar plan y sus cuotas?") && api(`/plans/${det.id}`, "DELETE").then(() => { setDet(null); load(); })}>Borrar plan</button>
        </Sheet>
      )}
    </>
  );
}

function Ajustes({ api, hh, cats, props, reload }: { api: any; hh: any; cats: any[]; props: any[]; reload: () => void }) {
  const [cat, setCat] = useState(""), [prop, setProp] = useState("");
  const add = async (path: string, name: string, clear: () => void) => { if (!name.trim()) return; await api(path, "POST", { name }); clear(); reload(); };
  return (
    <>
      <h1>Ajustes</h1>
      <div className="card"><div className="mut">Hogar</div><b>{hh.name}</b><div className="mut">Código para invitar (esposa): <b style={{ userSelect: "all" }}>{hh.invite_code}</b></div></div>
      <h2>Propiedades</h2>
      {props.map((p) => <div className="card row" key={p.id}>{p.name}<button className="sm danger" onClick={() => confirm("¿Borrar? Sus gastos quedan sin propiedad.") && api(`/properties/${p.id}`, "DELETE").then(reload)}>🗑</button></div>)}
      <div className="row"><input value={prop} onChange={(e) => setProp(e.target.value)} placeholder="Ej: Anchorena" /><button onClick={() => add("/properties", prop, () => setProp(""))}>+</button></div>
      <h2>Categorías</h2>
      {cats.map((c) => <div className="card row" key={c.id}>{c.name}<button className="sm danger" onClick={() => api(`/categories/${c.id}`, "DELETE").then(reload)}>🗑</button></div>)}
      <div className="row"><input value={cat} onChange={(e) => setCat(e.target.value)} placeholder="Ej: Seguro auto" /><button onClick={() => add("/categories", cat, () => setCat(""))}>+</button></div>
      <button className="ghost" style={{ width: "100%", marginTop: 16 }} onClick={() => sb.auth.signOut()}>Cerrar sesión</button>
    </>
  );
}
