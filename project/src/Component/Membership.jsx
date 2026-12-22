import { useState, useMemo, useEffect } from "react";
import { Plus, Pencil, RefreshCw, History, Eye, EyeOff, Trash2, Search, X, Lock, ShieldCheck } from "lucide-react";

/* ---------- helpers ---------- */
const iso = (d) => d.toISOString().slice(0, 10);
const TODAY = iso(new Date());
const addDays = (s, n) => { const d = new Date(s); d.setDate(d.getDate() + n); return iso(d); };
const addMonths = (s, n) => { const d = new Date(s); d.setMonth(d.getMonth() + n); return iso(d); };
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
const fmt = (s) => new Date(s).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const inr = (n) => "₹" + Number(n).toLocaleString("en-IN");
const hour = (h) => `${h % 12 || 12} ${h < 12 || h === 24 ? "AM" : "PM"}`;
const span = (p) => `${hour(p.from)} – ${hour(p.to)}`;

// flags: Upcoming (not started), Expired (ended), Expiring soon (<= 7 days left), Active
const flag = (r) => (r.start > TODAY ? "Upcoming" : r.end < TODAY ? "Expired" : daysBetween(TODAY, r.end) <= 7 ? "Expiring soon" : "Active");
const FLAG_STYLE = {
  Active: "bg-[#e6efc9] text-[#4a6a14]", "Expiring soon": "bg-[#fde6c8] text-[#b3541a]",
  Expired: "bg-[#f9d9d4] text-[#a8321f]", Upcoming: "bg-[#e3ecfa] text-[#2f5aa8]",
};
const latest = (m) => [...m.history].sort((a, b) => b.end.localeCompare(a.end))[0];

/* ---------- sample data (replace with API) ---------- */
const PLANS0 = [
  { id: 1, name: "Morning", from: 7, to: 13, price: 1800, months: 1, active: true, terms: "Seat shared with an Afternoon member. Non-refundable. Fee due on or before the start date." },
  { id: 2, name: "Afternoon", from: 13, to: 19, price: 1800, months: 1, active: true, terms: "Seat shared with a Morning member. Non-refundable." },
  { id: 3, name: "Full Day", from: 7, to: 22, price: 3000, months: 1, active: true, terms: "Exclusive seat for the whole day. Locker available at extra charge." },
];
const mk = (id, name, planId, startOff, count) => {
  const plan = PLANS0.find((p) => p.id === planId), start = addDays(TODAY, startOff);
  return { id, name, history: Array.from({ length: count }, (_, i) => {
    const s = addMonths(start, -i), last = i === count - 1;
    return { id: id * 100 + i, planId, start: s, end: addMonths(s, 1), amount: plan.price, type: last ? "New" : "Renewal" };
  }) };
};
const MEMBERS0 = [
  mk(1, "Rahul Sharma", 3, -1, 1), mk(2, "Priya Khandelwal", 1, -3, 3), mk(3, "Aman Verma", 2, -34, 2),
  mk(4, "Simran Jain", 3, -25, 1), mk(5, "Amit Joshi", 2, -27, 4), mk(6, "Neha Patel", 1, -70, 2), mk(7, "Karan Mehta", 3, 4, 1),
];

/* ---------- ui bits ---------- */
const inputCls = "w-full rounded-lg border border-[#eadfc6] bg-white px-3 py-2 text-sm outline-none focus:border-[#9a6a08] focus:ring-2 focus:ring-[#e8c35a]/50";
const Flag = ({ f }) => <span className={`whitespace-nowrap rounded-lg px-2.5 py-0.5 text-xs font-semibold ${FLAG_STYLE[f]}`}>{f}</span>;
const Btn = ({ primary, className = "", ...p }) => (
  <button {...p} className={`flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold disabled:opacity-40 ${primary ? "bg-[#9a6a08] text-white hover:bg-[#845a06]" : "border border-[#eadfc6] bg-[#fffdf7] hover:bg-[#fbf0cf]"} ${className}`} />
);
const Field = ({ label, error, children }) => (
  <label className="block text-[13px] font-medium text-[#7d6a50]">{label}{children}{error && <span className="mt-1 block text-xs text-red-600">{error}</span>}</label>
);
function Modal({ title, onClose, children, wide }) {
  useEffect(() => { const esc = (e) => e.key === "Escape" && onClose(); document.addEventListener("keydown", esc); return () => document.removeEventListener("keydown", esc); }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`w-full ${wide ? "max-w-2xl" : "max-w-lg"} rounded-2xl bg-[#fffdf7] p-6 shadow-2xl`}>
        <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-[#fbf0cf]"><X size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}

/* ---------- plan form ---------- */
function PlanForm({ initial, plans, onSave, onClose }) {
  const [f, setF] = useState(initial || { name: "", from: 7, to: 13, price: 1800, months: 1, terms: "", active: true });
  const [err, setErr] = useState({});
  const set = (k, num) => (e) => setF({ ...f, [k]: num ? +e.target.value : e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const submit = (e) => {
    e.preventDefault();
    const er = {};
    if (!f.name.trim()) er.name = "Plan name is required";
    else if (plans.some((p) => p.id !== f.id && p.name.toLowerCase() === f.name.trim().toLowerCase())) er.name = "A plan with this name already exists";
    if (f.to <= f.from) er.to = "End time must be after start time";
    if (!(f.price >= 0)) er.price = "Enter a valid price";
    if (!(f.months >= 1)) er.months = "At least 1 month";
    setErr(er);
    if (!Object.keys(er).length) onSave({ ...f, name: f.name.trim() });
  };
  const hours = Array.from({ length: 25 }, (_, h) => h);
  return (
    <form onSubmit={submit} className="grid gap-3.5 sm:grid-cols-2">
      <div className="sm:col-span-2"><Field label="Plan name" error={err.name}><input className={`${inputCls} mt-1`} value={f.name} onChange={set("name")} /></Field></div>
      <Field label="Shift starts"><select className={`${inputCls} mt-1`} value={f.from} onChange={set("from", true)}>{hours.map((h) => <option key={h} value={h}>{hour(h)}</option>)}</select></Field>
      <Field label="Shift ends" error={err.to}><select className={`${inputCls} mt-1`} value={f.to} onChange={set("to", true)}>{hours.map((h) => <option key={h} value={h}>{hour(h)}</option>)}</select></Field>
      <Field label="Price (₹)" error={err.price}><input type="number" min="0" className={`${inputCls} mt-1`} value={f.price} onChange={set("price", true)} /></Field>
      <Field label="Duration (months)" error={err.months}><input type="number" min="1" className={`${inputCls} mt-1`} value={f.months} onChange={set("months", true)} /></Field>
      <div className="sm:col-span-2"><Field label="Commercial terms (private)"><textarea rows={3} className={`${inputCls} mt-1`} value={f.terms} onChange={set("terms")} /></Field></div>
      <label className="flex items-center gap-2 text-[13px] sm:col-span-2"><input type="checkbox" checked={f.active} onChange={set("active")} className="accent-[#9a6a08]" />Plan is active (available for new memberships and renewals)</label>
      <div className="mt-1 flex justify-end gap-2 sm:col-span-2"><Btn type="button" onClick={onClose}>Cancel</Btn><Btn primary>{initial ? "Save plan" : "Create plan"}</Btn></div>
    </form>
  );
}

/* ---------- renew / add membership ---------- */
function RenewForm({ member, plans, onSave, onClose }) {
  const cur = latest(member);
  const [planId, setPlanId] = useState(plans.some((p) => p.id === cur.planId) ? cur.planId : plans[0]?.id);
  const [start, setStart] = useState(cur.end >= TODAY ? cur.end : TODAY);
  const plan = plans.find((p) => p.id === +planId);
  const [amount, setAmount] = useState(plan?.price ?? 0);
  const pickPlan = (e) => { setPlanId(+e.target.value); setAmount(plans.find((p) => p.id === +e.target.value).price); };
  const end = plan ? addMonths(start, plan.months) : start;
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave({ planId: +planId, start, end, amount: +amount || 0 }); }} className="grid gap-3.5 sm:grid-cols-2">
      <div className="sm:col-span-2"><Field label="Plan"><select className={`${inputCls} mt-1`} value={planId} onChange={pickPlan}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name} ({span(p)})</option>)}</select></Field></div>
      <Field label="Starts on"><input type="date" className={`${inputCls} mt-1`} value={start} onChange={(e) => setStart(e.target.value)} required /></Field>
      <Field label="Ends on"><input readOnly className={`${inputCls} mt-1 bg-[#faf5e8]`} value={fmt(end)} /></Field>
      <Field label="Amount received (₹)"><input type="number" min="0" className={`${inputCls} mt-1`} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
      <p className="self-end text-xs text-[#7d6a50]">A start date in the future is saved as an <b>Upcoming</b> membership.</p>
      <div className="mt-1 flex justify-end gap-2 sm:col-span-2"><Btn type="button" onClick={onClose}>Cancel</Btn><Btn primary disabled={!plan}>Save renewal</Btn></div>
    </form>
  );
}

/* ---------- page ---------- */
export default function Memberships() {
  const [plans, setPlans] = useState(PLANS0);
  const [members, setMembers] = useState(MEMBERS0);
  const [tab, setTab] = useState("Memberships");
  const [admin, setAdmin] = useState(true);
  const [hide, setHide] = useState(false);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("All");
  const [modal, setModal] = useState(null);
  const [msg, setMsg] = useState(null);
  useEffect(() => { if (msg) { const t = setTimeout(() => setMsg(null), 3500); return () => clearTimeout(t); } }, [msg]);

  const money = (n) => (hide ? "₹ ••••" : inr(n));
  const planOf = (id) => plans.find((p) => p.id === id);
  const rows = useMemo(() => members.map((m) => ({ m, cur: latest(m) })), [members]);
  const counts = useMemo(() => {
    const c = { All: rows.length, Active: 0, "Expiring soon": 0, Upcoming: 0, Expired: 0 };
    rows.forEach(({ cur }) => c[flag(cur)]++);
    return c;
  }, [rows]);
  const revenue = useMemo(() => members.flatMap((m) => m.history).filter((h) => h.start.slice(0, 7) === TODAY.slice(0, 7)).reduce((a, h) => a + h.amount, 0), [members]);
  const shown = rows.filter(({ m, cur }) => (filter === "All" || flag(cur) === filter) && (!q.trim() || `${m.name} ${planOf(cur.planId)?.name}`.toLowerCase().includes(q.trim().toLowerCase())));
  const usedBy = (id) => members.reduce((a, m) => a + m.history.filter((h) => h.planId === id).length, 0);

  const savePlan = (p) => {
    setPlans(p.id ? plans.map((x) => (x.id === p.id ? p : x)) : [...plans, { ...p, id: Date.now() }]);
    setModal(null); setMsg(`Plan "${p.name}" saved.`);
  };
  const renew = (m, r) => {
    setMembers(members.map((x) => (x.id === m.id ? { ...x, history: [...x.history, { id: Date.now(), ...r, type: "Renewal" }] } : x)));
    setModal(null); setMsg(`${m.name}: membership recorded until ${fmt(r.end)}.`);
  };

  return (
    <div className="min-h-screen bg-[#faf5e8] p-4 text-sm text-[#2e1c0a] sm:p-7">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1">
          <h1 className="text-2xl font-bold">Memberships</h1>
          <p className="mt-1 text-[#7d6a50]">Plans, shifts, renewals, expiry and membership history.</p>
        </div>
        <label className="flex items-center gap-2 text-[13px] text-[#7d6a50]"><ShieldCheck size={16} />
          <select value={admin ? "admin" : "staff"} onChange={(e) => setAdmin(e.target.value === "admin")} aria-label="Viewing as" className="rounded-lg border border-[#eadfc6] bg-[#fffdf7] px-2 py-1.5 font-medium text-[#2e1c0a]">
            <option value="admin">Admin (edit plans)</option><option value="staff">Staff (renew only)</option></select></label>
        <Btn onClick={() => setHide(!hide)} aria-pressed={hide}>{hide ? <EyeOff size={15} /> : <Eye size={15} />}{hide ? "Show amounts" : "Hide amounts"}</Btn>
      </div>

      <p className="mt-3 flex items-start gap-2 rounded-xl border border-[#eadfc6] bg-[#fbf0cf] px-3.5 py-2.5 text-[13px] text-[#6b4a10]">
        <Lock size={15} className="mt-0.5 shrink-0" />Private to the admin/staff dashboard. Plan names, prices and terms must not be shown on the public website.</p>
      <p role="status" aria-live="polite" className={`mt-2 min-h-[36px] rounded-lg bg-[#e6efc9] px-3 py-2 text-[13px] font-medium text-[#3f5a10] ${msg ? "" : "invisible"}`}>{msg || "."}</p>

      <div className="my-2 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[["Active", counts.Active, "bg-[#eef1d4]"], ["Expiring ≤ 7 days", counts["Expiring soon"], "bg-[#fde6c8]"], ["Upcoming", counts.Upcoming, "bg-[#e3ecfa]"], ["Expired", counts.Expired, "bg-[#f9d9d4]"], ["Collected this month", money(revenue), "bg-[#fbf0cf]"]].map(([l, v, bg]) => (
          <div key={l} className={`rounded-2xl p-3.5 ${bg}`}><span className="text-[13px] text-[#7d6a50]">{l}</span><strong className="block text-2xl">{v}</strong></div>
        ))}
      </div>

      <div className="mt-4 flex gap-1 border-b border-[#eadfc6]" role="tablist">
        {["Memberships", "Plans & shifts"].map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`-mb-px border-b-[3px] px-4 py-2.5 font-semibold ${tab === t ? "border-[#9a6a08] text-[#9a6a08]" : "border-transparent text-[#7d6a50] hover:text-[#2e1c0a]"}`}>{t}</button>
        ))}
      </div>

      {tab === "Plans & shifts" ? (
        <section className="mt-4">
          {admin && <div className="mb-3 flex justify-end"><Btn primary onClick={() => setModal({ plan: null })}><Plus size={16} />New plan</Btn></div>}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {plans.map((p) => {
              const active = rows.filter(({ cur }) => cur.planId === p.id && ["Active", "Expiring soon"].includes(flag(cur))).length;
              return (
                <article key={p.id} className={`rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-5 shadow-sm ${p.active ? "" : "opacity-60"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div><h3 className="text-lg font-bold">{p.name}</h3><p className="text-[#7d6a50]">{span(p)}</p></div>
                    <span className={`rounded-lg px-2.5 py-0.5 text-xs font-semibold ${p.active ? "bg-[#e6efc9] text-[#4a6a14]" : "bg-[#ece6d8] text-[#6f6048]"}`}>{p.active ? "Active" : "Archived"}</span>
                  </div>
                  <p className="mt-3 text-3xl font-bold">{money(p.price)}<span className="text-sm font-medium text-[#7d6a50]"> / {p.months} month{p.months > 1 ? "s" : ""}</span></p>
                  <p className="mt-3 text-[13px] text-[#7d6a50]">{p.terms || "No terms added."}</p>
                  <p className="mt-3 border-t border-[#eadfc6] pt-3 text-[13px]"><b>{active}</b> current member{active === 1 ? "" : "s"}</p>
                  {admin && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Btn onClick={() => setModal({ plan: p })}><Pencil size={14} />Edit</Btn>
                      <Btn onClick={() => savePlan({ ...p, active: !p.active })}>{p.active ? "Archive" : "Activate"}</Btn>
                      <Btn disabled={usedBy(p.id) > 0} title={usedBy(p.id) ? "Used in membership history — archive it instead" : "Delete plan"} onClick={() => { setPlans(plans.filter((x) => x.id !== p.id)); setMsg(`Plan "${p.name}" deleted.`); }} className="text-red-700"><Trash2 size={14} />Delete</Btn>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="mt-4 rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <label className="flex h-11 w-full items-center gap-2.5 rounded-xl border border-[#eadfc6] bg-white px-3.5 text-[#7d6a50] focus-within:ring-2 focus-within:ring-[#e8c35a]/60 sm:w-72">
              <Search size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="Search student or plan…" aria-label="Search memberships" className="min-w-0 flex-1 bg-transparent text-[#2e1c0a] outline-none" /></label>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by flag">
              {Object.keys(counts).map((k) => (
                <button key={k} onClick={() => setFilter(k)} aria-pressed={filter === k}
                  className={`rounded-full border px-3.5 py-1.5 text-[13px] font-medium ${filter === k ? "border-[#9a6a08] bg-[#9a6a08] text-white" : "border-[#eadfc6] bg-white hover:bg-[#fbf0cf]"}`}>{k} <span className="opacity-70">{counts[k]}</span></button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse">
              <thead><tr className="bg-[#f7efd8] text-left text-[12.5px] text-[#7d6a50]">{["Student", "Plan", "Start", "End", "Time left", "Flag", ""].map((h) => <th key={h} className="px-3 py-2.5 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {shown.length === 0 && <tr><td colSpan={7} className="px-3 py-8 text-center text-[#7d6a50]">No memberships match this search or filter.</td></tr>}
                {shown.map(({ m, cur }) => {
                  const f = flag(cur), left = daysBetween(TODAY, cur.end);
                  return (
                    <tr key={m.id} className="border-b border-[#eadfc6] last:border-0 hover:bg-[#fbf6e6]">
                      <td className="px-3 py-3"><b>{m.name}</b><small className="block text-[11.5px] text-[#7d6a50]">{m.history.length} term{m.history.length > 1 ? "s" : ""} on record</small></td>
                      <td className="px-3">{planOf(cur.planId)?.name ?? "—"}<small className="block text-[11.5px] text-[#7d6a50]">{money(cur.amount)}</small></td>
                      <td className="px-3">{fmt(cur.start)}</td><td className="px-3">{fmt(cur.end)}</td>
                      <td className="px-3 text-[#7d6a50]">{f === "Upcoming" ? `Starts in ${daysBetween(TODAY, cur.start)}d` : f === "Expired" ? `${-left}d ago` : `${left}d left`}</td>
                      <td className="px-3"><Flag f={f} /></td>
                      <td className="px-3"><div className="flex justify-end gap-1.5">
                        <Btn onClick={() => setModal({ hist: m.id })} aria-label={`History for ${m.name}`}><History size={14} />History</Btn>
                        <Btn primary onClick={() => setModal({ renew: m.id })} disabled={!plans.some((p) => p.active)}><RefreshCw size={14} />Renew</Btn></div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {modal && "plan" in modal && admin && (
        <Modal title={modal.plan ? `Edit ${modal.plan.name}` : "New membership plan"} onClose={() => setModal(null)}>
          <PlanForm initial={modal.plan} plans={plans} onSave={savePlan} onClose={() => setModal(null)} /></Modal>)}
      {modal?.renew && (() => { const m = members.find((x) => x.id === modal.renew); return (
        <Modal title={`Renew – ${m.name}`} onClose={() => setModal(null)}><RenewForm member={m} plans={plans.filter((p) => p.active)} onSave={(r) => renew(m, r)} onClose={() => setModal(null)} /></Modal>); })()}
      {modal?.hist && (() => { const m = members.find((x) => x.id === modal.hist); const hist = [...m.history].sort((a, b) => b.start.localeCompare(a.start)); return (
        <Modal title={`Membership history – ${m.name}`} onClose={() => setModal(null)} wide>
          <div className="max-h-80 overflow-auto rounded-lg border border-[#eadfc6]">
            <table className="w-full min-w-[520px]">
              <thead><tr className="sticky top-0 bg-[#f7efd8] text-left text-xs text-[#7d6a50]">{["Type", "Plan", "Start", "End", "Amount", "Flag"].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
              <tbody>{hist.map((h) => (
                <tr key={h.id} className="border-t border-[#eadfc6]"><td className="px-3 py-2">{h.type}</td><td className="px-3">{planOf(h.planId)?.name ?? "—"}</td><td className="px-3">{fmt(h.start)}</td><td className="px-3">{fmt(h.end)}</td><td className="px-3 font-semibold">{money(h.amount)}</td><td className="px-3"><Flag f={flag(h)} /></td></tr>))}</tbody>
            </table>
          </div>
          <p className="mt-3 text-right font-medium text-[#7d6a50]">Total paid: {money(m.history.reduce((a, h) => a + h.amount, 0))}</p>
        </Modal>); })()}
    </div>
  );
}
