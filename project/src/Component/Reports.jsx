import { useState, useMemo, useEffect } from "react";
import { api } from "../services/api";
import {
  Plus,
  Search,
  X,
  Pencil,
  Trash2,
  Download,
  Printer,
  ShieldCheck,
  Banknote,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

/* ---------- helpers ---------- */
const z = (n) => String(n).padStart(2, "0");
const iso = (d) =>
  `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
const parse = (s) => new Date(s + "T00:00:00");
const TODAY = iso(new Date());
const addDays = (n, from = TODAY) => {
  const d = parse(from);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const fmt = (s) =>
  parse(s).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
const fmtShort = (s) =>
  parse(s).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
const monthLabel = (k) =>
  parse(k + "-01").toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
const inr = (n) =>
  (n < 0 ? "-₹" : "₹") + Math.abs(Math.round(n)).toLocaleString("en-IN");
const weekStart = (s) => addDays(-((parse(s).getDay() + 6) % 7), s); // Monday
const keyOf = (date, p) =>
  p === "Daily" ? date : p === "Weekly" ? weekStart(date) : date.slice(0, 7);
const labelOf = (k, p) =>
  p === "Monthly"
    ? monthLabel(k)
    : p === "Weekly"
      ? `Week of ${fmtShort(k)}`
      : fmt(k);
const LIMIT = { Daily: 14, Weekly: 8, Monthly: 6 };

const INC = ["Membership", "Registration fee", "Locker charge", "Other income"];
const EXP = [
  "Staff salary",
  "Rent",
  "Electricity",
  "Internet",
  "Maintenance",
  "Stationery",
  "Other expense",
];
const MODE_STYLE = {
  Cash: "bg-[#e6efc9] text-[#4a6a14]",
  UPI: "bg-[#ece3fa] text-[#5b3aa8]",
};

/* ---------- data comes from the API (/admin/ledger) ---------- */
const totals = (entries, date) =>
  entries
    .filter((e) => e.date === date)
    .reduce(
      (t, e) => {
        t[(e.type === "Income" ? "in" : "out") + e.mode] += e.amount;
        return t;
      },
      { inCash: 0, inUPI: 0, outCash: 0, outUPI: 0 },
    );
/* ---------- ui bits ---------- */
const inputCls =
  "w-full rounded-lg border border-[#eadfc6] bg-white px-3 py-2 text-sm outline-none focus:border-[#9a6a08] focus:ring-2 focus:ring-[#e8c35a]/50";
const Btn = ({ primary, className = "", ...p }) => (
  <button
    {...p}
    className={`flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${primary ? "bg-[#9a6a08] text-white hover:bg-[#845a06]" : "border border-[#eadfc6] bg-[#fffdf7] hover:bg-[#fbf0cf]"} ${className}`}
  />
);
const Field = ({ label, error, children }) => (
  <label className="block text-[13px] font-medium text-[#7d6a50]">
    {label}
    {children}
    {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
  </label>
);
const Th = ({ h }) => <th className="px-3 py-2.5 font-semibold">{h}</th>;
const Card = ({ children, className = "" }) => (
  <section
    className={`rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-4 shadow-sm sm:p-5 ${className}`}
  >
    {children}
  </section>
);
const Pill = ({ on, children, ...p }) => (
  <button
    {...p}
    aria-pressed={on}
    className={`rounded-full border px-3.5 py-1.5 text-[13px] font-medium ${on ? "border-[#9a6a08] bg-[#9a6a08] text-white" : "border-[#eadfc6] bg-white hover:bg-[#fbf0cf]"}`}
  >
    {children}
  </button>
);
const tone = (n) => (n > 0 ? "text-[#4a6a14]" : n < 0 ? "text-[#a8321f]" : "");
function Modal({ title, onClose, children }) {
  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/50 p-4 print:hidden"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-lg rounded-2xl bg-[#fffdf7] p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="grid h-9 w-9 place-items-center rounded-lg hover:bg-[#fbf0cf]"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
const download = (name, header, rows) => {
  // CSV with BOM so Excel opens it correctly
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const text = [header, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
};

/* ---------- entry form ---------- */
function EntryForm({ initial, onSave, onClose }) {
  const [f, setF] = useState(
    initial || {
      type: "Income",
      date: TODAY,
      category: INC[0],
      amount: "",
      mode: "Cash",
      note: "",
    },
  );
  const [err, setErr] = useState({});
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setType = (type) =>
    setF({ ...f, type, category: (type === "Income" ? INC : EXP)[0] });
  const submit = (e) => {
    e.preventDefault();
    const er = {};
    if (!(+f.amount > 0)) er.amount = "Enter an amount greater than 0";
    if (!f.date || f.date > TODAY) er.date = "Choose today or an earlier date";
    setErr(er);
    if (!Object.keys(er).length)
      onSave({ ...f, amount: +f.amount, note: f.note.trim() });
  };
  return (
    <form onSubmit={submit} className="grid gap-3.5 sm:grid-cols-2">
      <div
        className="grid grid-cols-2 gap-2 sm:col-span-2"
        role="group"
        aria-label="Entry type"
      >
        {["Income", "Expense"].map((t) => (
          <button
            type="button"
            key={t}
            onClick={() => setType(t)}
            aria-pressed={f.type === t}
            className={`rounded-lg border px-3 py-2 font-semibold ${f.type === t ? (t === "Income" ? "border-[#5f7a2a] bg-[#5f7a2a] text-white" : "border-[#8a4b14] bg-[#8a4b14] text-white") : "border-[#eadfc6] bg-white hover:bg-[#fbf0cf]"}`}
          >
            {t}
          </button>
        ))}
      </div>
      <Field label="Date" error={err.date}>
        <input
          type="date"
          max={TODAY}
          className={`${inputCls} mt-1`}
          value={f.date}
          onChange={set("date")}
        />
      </Field>
      <Field label="Category">
        <select
          className={`${inputCls} mt-1`}
          value={f.category}
          onChange={set("category")}
        >
          {(f.type === "Income" ? INC : EXP).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Field>
      <Field label="Amount (₹)" error={err.amount}>
        <input
          type="number"
          min="0"
          className={`${inputCls} mt-1`}
          value={f.amount}
          onChange={set("amount")}
        />
      </Field>
      <div>
        <span className="block text-[13px] font-medium text-[#7d6a50]">
          Payment mode
        </span>
        <div
          className="mt-1 grid grid-cols-2 gap-2"
          role="group"
          aria-label="Payment mode"
        >
          {["Cash", "UPI"].map((m) => (
            <button
              type="button"
              key={m}
              onClick={() => setF({ ...f, mode: m })}
              aria-pressed={f.mode === m}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 font-semibold ${f.mode === m ? "border-[#9a6a08] bg-[#9a6a08] text-white" : "border-[#eadfc6] bg-white hover:bg-[#fbf0cf]"}`}
            >
              {m === "Cash" ? <Banknote size={15} /> : <Smartphone size={15} />}
              {m}
            </button>
          ))}
        </div>
      </div>
      <div className="sm:col-span-2">
        <Field label="Notes">
          <input
            className={`${inputCls} mt-1`}
            placeholder={
              f.category === "Staff salary" ? "Staff name – month" : "Optional"
            }
            value={f.note}
            onChange={set("note")}
          />
        </Field>
      </div>
      <div className="mt-1 flex justify-end gap-2 sm:col-span-2">
        <Btn type="button" onClick={onClose}>
          Cancel
        </Btn>
        <Btn primary>{initial ? "Save changes" : "Add entry"}</Btn>
      </div>
    </form>
  );
}

/* ---------- page ---------- */
export default function Reports() {
  const [entries, setEntries] = useState([]);
  const [recons, setRecons] = useState({});
  const [tab, setTab] = useState("Entries");
  const [admin, setAdmin] = useState(true); // authorised users can export / edit / delete
  const [range, setRange] = useState({ from: addDays(-29), to: TODAY });
  const [type, setType] = useState("All");
  const [modeF, setModeF] = useState("All");
  const [catF, setCatF] = useState("All");
  const [q, setQ] = useState("");
  const [period, setPeriod] = useState("Daily");
  const [plMonth, setPlMonth] = useState(TODAY.slice(0, 7));
  const [rDate, setRDate] = useState(TODAY);
  const [rForm, setRForm] = useState({ cash: "", upi: "", note: "" });
  const [modal, setModal] = useState(null);
  const [msg, setMsg] = useState(null);
  const load = async () => {
    try {
      const r = await api("/admin/ledger");
      setEntries(r.entries);
      setRecons(r.recons);
    } catch (e) {
      setMsg(e.message);
    }
  };
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    if (msg) {
      const t = setTimeout(() => setMsg(null), 3500);
      return () => clearTimeout(t);
    }
  }, [msg]);
  useEffect(() => {
    const r = recons[rDate];
    setRForm(
      r
        ? { cash: String(r.cash), upi: String(r.upi), note: r.note }
        : { cash: "", upi: "", note: "" },
    );
  }, [rDate, recons]);

  const sum = (arr) => arr.reduce((a, e) => a + e.amount, 0);
  const month = entries.filter((e) => e.date.slice(0, 7) === TODAY.slice(0, 7));
  const mIn = month.filter((e) => e.type === "Income");

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return entries
      .filter(
        (e) =>
          e.date >= range.from &&
          e.date <= range.to &&
          (type === "All" || e.type === type) &&
          (modeF === "All" || e.mode === modeF) &&
          (catF === "All" || e.category === catF) &&
          (!t || `${e.category} ${e.note}`.toLowerCase().includes(t)),
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  }, [entries, range, type, modeF, catF, q]);

  const summary = useMemo(() => {
    const m = {};
    entries.forEach((e) => {
      const r = (m[keyOf(e.date, period)] ||= {
        k: keyOf(e.date, period),
        inc: 0,
        exp: 0,
        cashIn: 0,
        upiIn: 0,
        cashNet: 0,
        upiNet: 0,
      });
      const s = e.type === "Income" ? 1 : -1;
      if (e.type === "Income") {
        r.inc += e.amount;
        e.mode === "Cash" ? (r.cashIn += e.amount) : (r.upiIn += e.amount);
      } else r.exp += e.amount;
      e.mode === "Cash"
        ? (r.cashNet += s * e.amount)
        : (r.upiNet += s * e.amount);
    });
    const asc = Object.values(m)
      .sort((a, b) => a.k.localeCompare(b.k))
      .slice(-LIMIT[period]);
    let run = 0;
    asc.forEach((r) => {
      r.net = r.inc - r.exp;
      run += r.net;
      r.run = run;
    });
    return asc;
  }, [entries, period]);

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    return iso(d).slice(0, 7);
  });
  const pl = useMemo(() => {
    const me = entries.filter((e) => e.date.slice(0, 7) === plMonth);
    const by = (t, cats) =>
      cats
        .map((c) => [
          c,
          sum(me.filter((e) => e.type === t && e.category === c)),
        ])
        .filter(([, v]) => v > 0);
    const inc = by("Income", INC),
      exp = by("Expense", EXP);
    const ti = inc.reduce((a, [, v]) => a + v, 0),
      te = exp.reduce((a, [, v]) => a + v, 0);
    return { inc, exp, ti, te, net: ti - te };
  }, [entries, plMonth]);

  // reconciliation for the selected day
  const t = totals(entries, rDate);
  const expCash = t.inCash - t.outCash,
    expUpi = t.inUPI;
  const cashDiff = rForm.cash === "" ? null : +rForm.cash - expCash,
    upiDiff = rForm.upi === "" ? null : +rForm.upi - expUpi;
  const unreconciled = Array.from({ length: 7 }, (_, i) => addDays(-i)).filter(
    (d) => !recons[d] && entries.some((e) => e.date === d),
  );
  const reconRows = Object.entries(recons)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([d, r]) => {
      const tt = totals(entries, d),
        ec = tt.inCash - tt.outCash;
      return { d, ec, ac: r.cash, eu: tt.inUPI, au: r.upi, note: r.note };
    });

  /* ---- actions ---- */
  const saveEntry = async (f) => {
    try {
      const body = JSON.stringify({
        type: f.type,
        date: f.date,
        category: f.category,
        amount: f.amount,
        mode: f.mode,
        note: f.note,
      });
      if (f.id) {
        await api(`/admin/ledger/${f.id}`, { method: "PUT", body });
        setMsg("Entry updated.");
      } else {
        await api("/admin/ledger", { method: "POST", body });
        setMsg(`${f.type} of ${inr(f.amount)} recorded.`);
      }
      setModal(null);
      await load();
    } catch (e) {
      setMsg(e.message);
    }
  };
  const saveRecon = async () => {
    if (rForm.cash === "" || rForm.upi === "")
      return setMsg("Enter both the counted cash and the UPI credited.");
    try {
      await api("/admin/reconciliation", {
        method: "PUT",
        body: JSON.stringify({
          date: rDate,
          cash: +rForm.cash,
          upi: +rForm.upi,
          note: rForm.note.trim(),
        }),
      });
      setRecons({
        ...recons,
        [rDate]: {
          cash: +rForm.cash,
          upi: +rForm.upi,
          note: rForm.note.trim(),
        },
      });
      setMsg(`Reconciliation saved for ${fmt(rDate)}.`);
    } catch (e) {
      setMsg(e.message);
    }
  };
  const exportCsv = () => {
    const stamp = TODAY;
    if (tab === "Entries")
      download(
        `entries_${range.from}_to_${range.to}.csv`,
        ["Date", "Type", "Category", "Amount", "Payment mode", "Notes"],
        shown.map((e) => [
          e.date,
          e.type,
          e.category,
          e.amount,
          e.mode,
          e.note,
        ]),
      );
    else if (tab === "Reconciliation")
      download(
        `reconciliation_${stamp}.csv`,
        [
          "Date",
          "Expected cash",
          "Counted cash",
          "Cash difference",
          "Expected UPI",
          "UPI credited",
          "UPI difference",
          "Notes",
        ],
        reconRows.map((r) => [
          r.d,
          r.ec,
          r.ac,
          r.ac - r.ec,
          r.eu,
          r.au,
          r.au - r.eu,
          r.note,
        ]),
      );
    else if (tab === "Summary & cash flow")
      download(
        `${period.toLowerCase()}_summary_${stamp}.csv`,
        [
          "Period",
          "Income",
          "Expenses",
          "Profit/Loss",
          "Cash in",
          "UPI in",
          "Net cash flow (cash)",
          "Net cash flow (UPI)",
          "Running profit",
        ],
        summary.map((r) => [
          labelOf(r.k, period),
          r.inc,
          r.exp,
          r.net,
          r.cashIn,
          r.upiIn,
          r.cashNet,
          r.upiNet,
          r.run,
        ]),
      );
    else
      download(
        `profit_loss_${plMonth}.csv`,
        ["Section", "Category", "Amount"],
        [
          ...pl.inc.map(([c, v]) => ["Income", c, v]),
          ["Income", "Total income", pl.ti],
          ...pl.exp.map(([c, v]) => ["Expense", c, v]),
          ["Expense", "Total expenses", pl.te],
          ["Result", pl.net >= 0 ? "Net profit" : "Net loss", pl.net],
        ],
      );
  };

  const max = Math.max(1, ...summary.flatMap((r) => [r.inc, r.exp]));
  const TABS = [
    "Entries",
    "Reconciliation",
    "Summary & cash flow",
    "Profit & loss",
  ];

  return (
    <div className="min-h-screen bg-[#faf5e8] p-4 text-sm text-[#2e1c0a] sm:p-7">
      {/* print-only heading for PDF export */}
      <div className="mb-4 hidden border-b border-[#eadfc6] pb-3 print:block">
        <b className="text-xl">Uttam Library – Finance report</b>
        <p>
          {tab}
          {tab === "Entries"
            ? ` (${fmt(range.from)} to ${fmt(range.to)})`
            : tab === "Profit & loss"
              ? ` – ${monthLabel(plMonth)}`
              : ""}{" "}
          · Generated {fmt(TODAY)}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <div className="flex-1">
          <h1 className="text-2xl font-bold">Finance &amp; Reports</h1>
          <p className="mt-1 text-[#7d6a50]">
            Daily income and expenses, cash/UPI reconciliation, summaries and
            profit/loss.
          </p>
        </div>
        <label className="flex items-center gap-2 text-[13px] text-[#7d6a50]">
          <ShieldCheck size={16} />
          <select
            value={admin ? "admin" : "staff"}
            onChange={(e) => setAdmin(e.target.value === "admin")}
            aria-label="Viewing as"
            className="rounded-lg border border-[#eadfc6] bg-[#fffdf7] px-2 py-1.5 font-medium text-[#2e1c0a]"
          >
            <option value="admin">Admin (export &amp; edit)</option>
            <option value="staff">Staff (record only)</option>
          </select>
        </label>
        <Btn
          disabled={!admin}
          onClick={exportCsv}
          title={
            admin
              ? "Download as CSV (opens in Excel)"
              : "Only authorised users can export"
          }
        >
          <Download size={15} />
          Export Excel/CSV
        </Btn>
        <Btn
          disabled={!admin}
          onClick={() => window.print()}
          title={
            admin ? "Print or save as PDF" : "Only authorised users can export"
          }
        >
          <Printer size={15} />
          Export PDF
        </Btn>
        <Btn primary onClick={() => setModal({ entry: null })}>
          <Plus size={16} />
          Add entry
        </Btn>
      </div>
      <p
        role="status"
        aria-live="polite"
        className={`mt-3 min-h-[40px] rounded-lg bg-[#e6efc9] px-3 py-2 text-[13px] font-medium text-[#3f5a10] print:hidden ${msg ? "" : "invisible"}`}
      >
        {msg || "."}
      </p>

      <div className="my-2 grid grid-cols-2 gap-3 lg:grid-cols-4 print:hidden">
        {[
          [
            "Income this month",
            inr(sum(mIn)),
            `Cash ${inr(sum(mIn.filter((e) => e.mode === "Cash")))} · UPI ${inr(sum(mIn.filter((e) => e.mode === "UPI")))}`,
            "bg-[#eef1d4]",
            "",
          ],
          [
            "Expenses this month",
            inr(sum(month.filter((e) => e.type === "Expense"))),
            `Salaries ${inr(sum(month.filter((e) => e.category === "Staff salary")))}`,
            "bg-[#f5e4cf]",
            "",
          ],
          [
            "Profit / loss this month",
            inr(sum(mIn) - sum(month.filter((e) => e.type === "Expense"))),
            "Income minus expenses",
            "bg-[#fbf0cf]",
            "",
          ],
          [
            "Income today",
            inr(
              sum(
                entries.filter((e) => e.date === TODAY && e.type === "Income"),
              ),
            ),
            `${entries.filter((e) => e.date === TODAY).length} entries today`,
            "bg-[#e3ecfa]",
            "",
          ],
        ].map(([l, v, s, bg]) => (
          <div key={l} className={`rounded-2xl p-3.5 ${bg}`}>
            <span className="text-[13px] text-[#7d6a50]">{l}</span>
            <strong className="block text-2xl">{v}</strong>
            <small className="text-[#7d6a50]">{s}</small>
          </div>
        ))}
      </div>

      <div
        className="mt-4 flex gap-1 overflow-x-auto border-b border-[#eadfc6] print:hidden"
        role="tablist"
      >
        {TABS.map((x) => (
          <button
            key={x}
            role="tab"
            aria-selected={tab === x}
            onClick={() => setTab(x)}
            className={`-mb-px whitespace-nowrap border-b-[3px] px-4 py-2.5 font-semibold ${tab === x ? "border-[#9a6a08] text-[#9a6a08]" : "border-transparent text-[#7d6a50] hover:text-[#2e1c0a]"}`}
          >
            {x}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {/* ---------- ENTRIES ---------- */}
        {tab === "Entries" && (
          <Card>
            <div className="mb-4 flex flex-wrap items-end gap-3 print:hidden">
              <label className="text-[12px] font-medium text-[#7d6a50]">
                From
                <input
                  type="date"
                  className={`${inputCls} mt-1`}
                  value={range.from}
                  max={range.to}
                  onChange={(e) => setRange({ ...range, from: e.target.value })}
                />
              </label>
              <label className="text-[12px] font-medium text-[#7d6a50]">
                To
                <input
                  type="date"
                  className={`${inputCls} mt-1`}
                  value={range.to}
                  min={range.from}
                  max={TODAY}
                  onChange={(e) => setRange({ ...range, to: e.target.value })}
                />
              </label>
              <label className="flex h-[38px] w-full items-center gap-2 rounded-lg border border-[#eadfc6] bg-white px-3 text-[#7d6a50] sm:w-56">
                <Search size={16} />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search notes…"
                  aria-label="Search entries"
                  className="min-w-0 flex-1 bg-transparent text-[#2e1c0a] outline-none"
                />
              </label>
              <div className="flex gap-1.5" role="group" aria-label="Type">
                {["All", "Income", "Expense"].map((k) => (
                  <Pill key={k} on={type === k} onClick={() => setType(k)}>
                    {k}
                  </Pill>
                ))}
              </div>
              <select
                value={modeF}
                onChange={(e) => setModeF(e.target.value)}
                aria-label="Mode"
                className="rounded-lg border border-[#eadfc6] bg-white px-3 py-2 text-[13px] font-medium"
              >
                <option value="All">All modes</option>
                <option>Cash</option>
                <option>UPI</option>
              </select>
              <select
                value={catF}
                onChange={(e) => setCatF(e.target.value)}
                aria-label="Category"
                className="rounded-lg border border-[#eadfc6] bg-white px-3 py-2 text-[13px] font-medium"
              >
                <option value="All">All categories</option>
                {[...INC, ...EXP].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse">
                <thead>
                  <tr className="bg-[#f7efd8] text-left text-[12.5px] text-[#7d6a50]">
                    {[
                      "Date",
                      "Type",
                      "Category",
                      "Mode",
                      "Notes",
                      "Amount",
                    ].map((h) => (
                      <Th key={h} h={h} />
                    ))}
                    <th className="print:hidden" />
                  </tr>
                </thead>
                <tbody>
                  {shown.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-3 py-8 text-center text-[#7d6a50]"
                      >
                        No entries match these filters.
                      </td>
                    </tr>
                  )}
                  {shown.map((e) => (
                    <tr
                      key={e.id}
                      className="border-b border-[#eadfc6] last:border-0 hover:bg-[#fbf6e6]"
                    >
                      <td className="px-3 py-2.5">{fmt(e.date)}</td>
                      <td className="px-3">
                        <span
                          className={`rounded-lg px-2.5 py-0.5 text-xs font-semibold ${e.type === "Income" ? "bg-[#e6efc9] text-[#4a6a14]" : "bg-[#f5e4cf] text-[#8a4b14]"}`}
                        >
                          {e.type}
                        </span>
                      </td>
                      <td className="px-3">{e.category}</td>
                      <td className="px-3">
                        <span
                          className={`rounded-lg px-2.5 py-0.5 text-xs font-semibold ${MODE_STYLE[e.mode]}`}
                        >
                          {e.mode}
                        </span>
                      </td>
                      <td className="px-3 text-[#7d6a50]">{e.note || "—"}</td>
                      <td
                        className={`px-3 font-bold ${e.type === "Income" ? "text-[#4a6a14]" : "text-[#8a4b14]"}`}
                      >
                        {e.type === "Income" ? "+" : "−"}
                        {inr(e.amount)}
                      </td>
                      <td className="px-3 text-right print:hidden">
                        {admin && !e.auto && (
                          <div className="flex justify-end gap-1">
                            <button
                              onClick={() => setModal({ entry: e })}
                              aria-label="Edit entry"
                              className="grid h-8 w-8 place-items-center rounded-lg hover:bg-[#fbf0cf]"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              onClick={() => setModal({ del: e })}
                              aria-label="Delete entry"
                              className="grid h-8 w-8 place-items-center rounded-lg text-red-700 hover:bg-red-50"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap justify-end gap-x-6 gap-y-1 text-[13px] text-[#7d6a50]">
              <span>{shown.length} entries</span>
              <span>
                Income{" "}
                <b className="text-[#4a6a14]">
                  {inr(sum(shown.filter((e) => e.type === "Income")))}
                </b>
              </span>
              <span>
                Expenses{" "}
                <b className="text-[#8a4b14]">
                  {inr(sum(shown.filter((e) => e.type === "Expense")))}
                </b>
              </span>
              <span>
                Net{" "}
                <b
                  className={tone(
                    sum(shown.filter((e) => e.type === "Income")) -
                      sum(shown.filter((e) => e.type === "Expense")),
                  )}
                >
                  {inr(
                    sum(shown.filter((e) => e.type === "Income")) -
                      sum(shown.filter((e) => e.type === "Expense")),
                  )}
                </b>
              </span>
            </div>
          </Card>
        )}

        {/* ---------- RECONCILIATION ---------- */}
        {tab === "Reconciliation" && (
          <div className="space-y-4">
            <Card>
              <div className="mb-4 flex flex-wrap items-end gap-3">
                <label className="text-[12px] font-medium text-[#7d6a50]">
                  Reconcile date
                  <input
                    type="date"
                    max={TODAY}
                    value={rDate}
                    onChange={(e) => setRDate(e.target.value)}
                    className={`${inputCls} mt-1`}
                  />
                </label>
                {unreconciled.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] print:hidden">
                    <AlertTriangle size={15} className="text-[#b3541a]" />
                    <span className="text-[#7d6a50]">Not reconciled:</span>
                    {unreconciled.map((d) => (
                      <button
                        key={d}
                        onClick={() => setRDate(d)}
                        className="rounded-full border border-[#f0c79a] bg-[#fde6c8] px-2.5 py-0.5 font-medium text-[#b3541a]"
                      >
                        {fmtShort(d)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {[
                  [
                    "Cash drawer",
                    <Banknote size={16} />,
                    [
                      ["Cash collected (income)", t.inCash],
                      ["Cash expenses paid", -t.outCash],
                    ],
                    expCash,
                    "Cash counted in drawer",
                    "cash",
                    cashDiff,
                  ],
                  [
                    "UPI collections",
                    <Smartphone size={16} />,
                    [["UPI collected (income)", t.inUPI]],
                    expUpi,
                    "UPI credited per bank / app statement",
                    "upi",
                    upiDiff,
                  ],
                ].map(([title, icon, lines, exp, lbl, key, diff]) => (
                  <div
                    key={title}
                    className="rounded-xl border border-[#eadfc6] p-4"
                  >
                    <h3 className="mb-3 flex items-center gap-2 font-bold">
                      {icon}
                      {title}
                    </h3>
                    <ul className="space-y-1.5">
                      {lines.map(([l, v]) => (
                        <li
                          key={l}
                          className="flex justify-between text-[#7d6a50]"
                        >
                          <span>{l}</span>
                          <span>{inr(v)}</span>
                        </li>
                      ))}
                      <li className="flex justify-between border-t border-[#eadfc6] pt-1.5 font-bold">
                        <span>Expected</span>
                        <span>{inr(exp)}</span>
                      </li>
                    </ul>
                    <Field label={lbl}>
                      <input
                        type="number"
                        min="0"
                        className={`${inputCls} mt-1`}
                        value={rForm[key]}
                        onChange={(e) =>
                          setRForm({ ...rForm, [key]: e.target.value })
                        }
                      />
                    </Field>
                    <p
                      className={`mt-2 flex items-center gap-1.5 text-[13px] font-semibold ${diff === null ? "text-[#7d6a50]" : diff === 0 ? "text-[#4a6a14]" : "text-[#a8321f]"}`}
                    >
                      {diff === null ? (
                        "Enter the amount to compare"
                      ) : diff === 0 ? (
                        <>
                          <CheckCircle2 size={15} />
                          Matched
                        </>
                      ) : (
                        <>
                          <AlertTriangle size={15} />
                          {diff < 0
                            ? `Short by ${inr(-diff)}`
                            : `Excess of ${inr(diff)}`}
                        </>
                      )}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-4 print:hidden">
                <Field label="Reconciliation note">
                  <input
                    className={`${inputCls} mt-1`}
                    value={rForm.note}
                    onChange={(e) =>
                      setRForm({ ...rForm, note: e.target.value })
                    }
                    placeholder="Reason for any difference"
                  />
                </Field>
              </div>
              <div className="mt-4 flex justify-end print:hidden">
                <Btn primary onClick={saveRecon}>
                  Save reconciliation for {fmtShort(rDate)}
                </Btn>
              </div>
            </Card>
            <Card>
              <h3 className="mb-3 font-bold">Reconciliation history</h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse">
                  <thead>
                    <tr className="bg-[#f7efd8] text-left text-[12.5px] text-[#7d6a50]">
                      {[
                        "Date",
                        "Cash expected",
                        "Cash counted",
                        "Cash diff",
                        "UPI expected",
                        "UPI credited",
                        "UPI diff",
                        "Status",
                      ].map((h) => (
                        <Th key={h} h={h} />
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {reconRows.map((r) => {
                      const dc = r.ac - r.ec,
                        du = r.au - r.eu,
                        ok = dc === 0 && du === 0;
                      return (
                        <tr
                          key={r.d}
                          className="border-b border-[#eadfc6] last:border-0"
                        >
                          <td className="px-3 py-2.5">{fmt(r.d)}</td>
                          <td className="px-3">{inr(r.ec)}</td>
                          <td className="px-3">{inr(r.ac)}</td>
                          <td className={`px-3 font-semibold ${tone(dc)}`}>
                            {inr(dc)}
                          </td>
                          <td className="px-3">{inr(r.eu)}</td>
                          <td className="px-3">{inr(r.au)}</td>
                          <td className={`px-3 font-semibold ${tone(du)}`}>
                            {inr(du)}
                          </td>
                          <td className="px-3">
                            <span
                              className={`rounded-lg px-2.5 py-0.5 text-xs font-semibold ${ok ? "bg-[#e6efc9] text-[#4a6a14]" : "bg-[#f9d9d4] text-[#a8321f]"}`}
                            >
                              {ok ? "Matched" : "Mismatch"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}

        {/* ---------- SUMMARY & CASH FLOW ---------- */}
        {tab === "Summary & cash flow" && (
          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div className="flex gap-1.5" role="group" aria-label="Period">
                {["Daily", "Weekly", "Monthly"].map((k) => (
                  <Pill key={k} on={period === k} onClick={() => setPeriod(k)}>
                    {k}
                  </Pill>
                ))}
              </div>
              <div className="flex gap-4 text-xs">
                <span className="flex items-center gap-1.5">
                  <i className="h-3 w-3 rounded bg-[#5f7a2a]" />
                  Income
                </span>
                <span className="flex items-center gap-1.5">
                  <i className="h-3 w-3 rounded bg-[#8a4b14]" />
                  Expenses
                </span>
              </div>
            </div>
            <div
              className="mb-5 flex h-40 items-end gap-2 overflow-x-auto border-b border-[#eadfc6] pb-0"
              role="img"
              aria-label={`${period} income and expenses chart`}
            >
              {summary.map((r) => (
                <div
                  key={r.k}
                  className="flex min-w-[44px] flex-1 flex-col items-center gap-1"
                  title={`${labelOf(r.k, period)}\nIncome ${inr(r.inc)}\nExpenses ${inr(r.exp)}`}
                >
                  <div className="flex h-32 items-end gap-1">
                    <div
                      className="w-3.5 rounded-t bg-[#5f7a2a]"
                      style={{ height: `${(r.inc / max) * 100}%` }}
                    />
                    <div
                      className="w-3.5 rounded-t bg-[#8a4b14]"
                      style={{ height: `${(r.exp / max) * 100}%` }}
                    />
                  </div>
                  <span className="text-[10.5px] text-[#7d6a50]">
                    {period === "Monthly"
                      ? monthLabel(r.k).slice(0, 3)
                      : fmtShort(r.k)}
                  </span>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse">
                <thead>
                  <tr className="bg-[#f7efd8] text-left text-[12.5px] text-[#7d6a50]">
                    {[
                      "Period",
                      "Income",
                      "Expenses",
                      "Profit / loss",
                      "Cash in",
                      "UPI in",
                      "Net cash flow – cash",
                      "Net cash flow – UPI",
                      "Running profit",
                    ].map((h) => (
                      <Th key={h} h={h} />
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...summary].reverse().map((r) => (
                    <tr
                      key={r.k}
                      className="border-b border-[#eadfc6] last:border-0 hover:bg-[#fbf6e6]"
                    >
                      <td className="px-3 py-2.5 font-semibold">
                        {labelOf(r.k, period)}
                      </td>
                      <td className="px-3">{inr(r.inc)}</td>
                      <td className="px-3">{inr(r.exp)}</td>
                      <td className={`px-3 font-bold ${tone(r.net)}`}>
                        {inr(r.net)}
                      </td>
                      <td className="px-3">{inr(r.cashIn)}</td>
                      <td className="px-3">{inr(r.upiIn)}</td>
                      <td className={`px-3 ${tone(r.cashNet)}`}>
                        {inr(r.cashNet)}
                      </td>
                      <td className={`px-3 ${tone(r.upiNet)}`}>
                        {inr(r.upiNet)}
                      </td>
                      <td className={`px-3 ${tone(r.run)}`}>{inr(r.run)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-[#7d6a50]">
              Net cash flow = money in minus money out for that mode. Running
              profit adds up the profit/loss from the first period shown.
            </p>
          </Card>
        )}

        {/* ---------- PROFIT & LOSS ---------- */}
        {tab === "Profit & loss" && (
          <Card>
            <div className="mb-4 flex items-center gap-3 print:hidden">
              <label className="text-[12px] font-medium text-[#7d6a50]">
                Month
                <select
                  value={plMonth}
                  onChange={(e) => setPlMonth(e.target.value)}
                  className={`${inputCls} mt-1`}
                >
                  {months.map((m) => (
                    <option key={m} value={m}>
                      {monthLabel(m)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {[
                ["Income", pl.inc, pl.ti, "text-[#4a6a14]"],
                ["Expenses", pl.exp, pl.te, "text-[#8a4b14]"],
              ].map(([title, rows, total, c]) => (
                <div
                  key={title}
                  className="rounded-xl border border-[#eadfc6] p-4"
                >
                  <h3 className="mb-3 font-bold">{title}</h3>
                  <ul className="space-y-2">
                    {rows.length === 0 && (
                      <li className="text-[#7d6a50]">None recorded.</li>
                    )}
                    {rows.map(([cat, v]) => (
                      <li key={cat} className="flex justify-between">
                        <span>{cat}</span>
                        <span>{inr(v)}</span>
                      </li>
                    ))}
                    <li
                      className={`flex justify-between border-t border-[#eadfc6] pt-2 text-base font-bold ${c}`}
                    >
                      <span>Total {title.toLowerCase()}</span>
                      <span>{inr(total)}</span>
                    </li>
                  </ul>
                </div>
              ))}
            </div>
            <div
              className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl px-5 py-4 ${pl.net >= 0 ? "bg-[#eef1d4]" : "bg-[#f9d9d4]"}`}
            >
              <div>
                <span className="text-[13px] text-[#7d6a50]">
                  {pl.net >= 0 ? "Net profit" : "Net loss"} –{" "}
                  {monthLabel(plMonth)}
                </span>
                <strong
                  className={`block text-3xl ${pl.net >= 0 ? "text-[#4a6a14]" : "text-[#a8321f]"}`}
                >
                  {inr(pl.net)}
                </strong>
              </div>
              {pl.ti > 0 && (
                <span className="text-[13px] text-[#7d6a50]">
                  Margin: <b>{Math.round((pl.net / pl.ti) * 100)}%</b> of income
                </span>
              )}
            </div>
          </Card>
        )}
      </div>

      {modal && "entry" in modal && (
        <Modal
          title={modal.entry ? "Edit entry" : "Add income / expense"}
          onClose={() => setModal(null)}
        >
          <EntryForm
            initial={modal.entry}
            onSave={saveEntry}
            onClose={() => setModal(null)}
          />
        </Modal>
      )}
      {modal?.del && (
        <Modal title="Delete this entry?" onClose={() => setModal(null)}>
          <p className="text-[#7d6a50]">
            {modal.del.type} of <b>{inr(modal.del.amount)}</b> (
            {modal.del.category}, {fmt(modal.del.date)}) will be removed. Daily
            totals and reconciliations will change.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Btn onClick={() => setModal(null)}>Cancel</Btn>
            <Btn
              className="!bg-red-700 !text-white hover:!bg-red-800"
              onClick={async () => {
                try {
                  await api(`/admin/ledger/${modal.del.id}`, {
                    method: "DELETE",
                  });
                  setModal(null);
                  setMsg("Entry deleted.");
                  await load();
                } catch (e) {
                  setMsg(e.message);
                }
              }}
            >
              Delete
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
