import { useEffect, useMemo, useState } from "react";
import { api } from "../services/api";
import {
  Plus,
  RefreshCw,
  Search,
  X,
  CreditCard,
  Users,
  CalendarDays,
  IndianRupee,
} from "lucide-react";

const today = () => new Date().toISOString().slice(0, 10);
const money = (v) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(v || 0));
const date = (v) =>
  v
    ? new Date(`${String(v).slice(0, 10)}T00:00:00`).toLocaleDateString(
        "en-IN",
        { day: "2-digit", month: "short", year: "numeric" },
      )
    : "—";
const field =
  "mt-1 h-11 w-full rounded-xl border border-[#e8dcc0] bg-white px-3 text-sm outline-none focus:border-[#9a6a08] focus:ring-4 focus:ring-[#e8c35a]/15";

export default function Memberships() {
  const [memberships, setMemberships] = useState([]);
  const [plans, setPlans] = useState([]);
  const [students, setStudents] = useState([]);
  const [seats, setSeats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [tab, setTab] = useState("Memberships");
  const [showRenew, setShowRenew] = useState(false);
  const [showPlan, setShowPlan] = useState(false);
  const [planForm, setPlanForm] = useState({ plan: "", fee: "", months: "1" });
  const [renew, setRenew] = useState({
    studentId: "",
    plan: "",
    seatId: "",
    startDate: today(),
    endDate: "",
    fee: "",
  });

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [m, p, s, seatData] = await Promise.all([
        api("/memberships"),
        api("/membership-plans"),
        api("/students"),
        api("/seats"),
      ]);
      setMemberships(m);
      setPlans(p);
      setStudents(s);
      setSeats(seatData.seats || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);

  const statusOf = (m) => {
    const end = String(m.end_date).slice(0, 10);
    if (end < today() || m.status === "expired") return "Expired";
    const days = Math.ceil(
      (new Date(`${end}T00:00:00`) - new Date(`${today()}T00:00:00`)) /
        86400000,
    );
    return days <= 7 ? "Expiring soon" : "Active";
  };
  const visible = useMemo(
    () =>
      memberships.filter((m) => {
        const match =
          `${m.student_name} ${m.phone} ${m.plan} ${m.seat_number || ""}`
            .toLowerCase()
            .includes(query.toLowerCase());
        return match && (filter === "All" || statusOf(m) === filter);
      }),
    [memberships, query, filter],
  );
  const active = memberships.filter((m) => statusOf(m) === "Active").length;
  const expiring = memberships.filter(
    (m) => statusOf(m) === "Expiring soon",
  ).length;
  const expired = memberships.filter((m) => statusOf(m) === "Expired").length;
  const collected = memberships
    .filter(
      (m) => String(m.created_at || "").slice(0, 7) === today().slice(0, 7),
    )
    .reduce((sum, m) => sum + Number(m.fee || 0), 0);

  function choosePlan(planName) {
    const plan = plans.find((p) => p.plan === planName);
    const start = renew.startDate || today();
    const end = new Date(`${start}T00:00:00`);
    end.setMonth(end.getMonth() + Number(plan?.months || 1));
    setRenew((v) => ({
      ...v,
      plan: planName,
      fee: String(plan?.fee ?? ""),
      endDate: end.toISOString().slice(0, 10),
    }));
  }
  function openRenew() {
    const first = plans[0];
    setRenew({
      studentId: "",
      plan: first?.plan || "",
      seatId: "",
      startDate: today(),
      endDate: "",
      fee: String(first?.fee ?? ""),
    });
    if (first) {
      const end = new Date();
      end.setMonth(end.getMonth() + Number(first.months || 1));
      setRenew((v) => ({ ...v, endDate: end.toISOString().slice(0, 10) }));
    }
    setShowRenew(true);
  }
  async function submitRenew(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api("/portal/memberships/renew", {
        method: "POST",
        body: JSON.stringify({
          ...renew,
          studentId: Number(renew.studentId),
          seatId: renew.seatId ? Number(renew.seatId) : null,
          fee: Number(renew.fee),
        }),
      });
      setShowRenew(false);
      setMessage("Membership saved to the library database.");
      await load();
    } catch (e) {
      setError(e.message);
    }
  }
  async function submitPlan(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api("/admin/membership-plans", {
        method: "POST",
        body: JSON.stringify({
          ...planForm,
          fee: Number(planForm.fee),
          months: Number(planForm.months),
        }),
      });
      setShowPlan(false);
      setPlanForm({ plan: "", fee: "", months: "1" });
      setMessage("Membership plan saved.");
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="min-h-screen bg-[#faf8f2] p-4 text-[#302719] md:p-7">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold">Memberships</h1>
          <p className="mt-1 text-sm text-[#806c4d]">
            Live membership records, renewals, plans and expiry tracking.
          </p>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-2 rounded-xl border border-[#e8dcc0] bg-white px-3 py-2 text-sm font-semibold"
        >
          <RefreshCw size={15} /> Refresh
        </button>
        <button
          onClick={openRenew}
          className="inline-flex items-center gap-2 rounded-xl bg-[#936408] px-4 py-2.5 text-sm font-semibold text-white"
        >
          <Plus size={16} /> Add / renew membership
        </button>
      </div>
      {error && (
        <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          {message}
        </p>
      )}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Active", active, Users],
          ["Expiring soon", expiring, CalendarDays],
          ["Expired", expired, RefreshCw],
          ["Membership fees booked", money(collected), IndianRupee],
        ].map(([label, value, Icon]) => (
          <div
            key={label}
            className="rounded-2xl border border-[#e8dcc0] bg-[#fffdf7] p-4 shadow-sm"
          >
            <div className="flex items-center justify-between text-sm text-[#806c4d]">
              {label}
              <Icon size={17} className="text-[#9a6a08]" />
            </div>
            <p className="mt-3 text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 flex gap-2 border-b border-[#e8dcc0]">
        {["Memberships", "Plans & shifts"].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`border-b-2 px-4 py-3 text-sm font-semibold ${tab === t ? "border-[#9a6a08] text-[#9a6a08]" : "border-transparent text-[#806c4d]"}`}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Memberships" ? (
        <section className="mt-4 overflow-hidden rounded-2xl border border-[#e8dcc0] bg-[#fffdf7]">
          <div className="flex flex-wrap items-center gap-3 border-b border-[#eee5d3] p-4">
            <div className="flex h-11 min-w-[240px] flex-1 items-center gap-2 rounded-xl border border-[#e8dcc0] bg-white px-3">
              <Search size={16} className="text-[#806c4d]" />
              <input
                className="w-full outline-none"
                placeholder="Search student, phone, plan or seat…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {["All", "Active", "Expiring soon", "Expired"].map((x) => (
                <button
                  key={x}
                  onClick={() => setFilter(x)}
                  className={`rounded-full px-3 py-2 text-xs font-semibold ${filter === x ? "bg-[#936408] text-white" : "border border-[#e8dcc0] text-[#705b3a]"}`}
                >
                  {x}
                </button>
              ))}
            </div>
          </div>
          {loading ? (
            <p className="p-8 text-center text-sm text-[#806c4d]">
              Loading membership records…
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-[#f7efd8] text-[#705b3a]">
                  <tr>
                    {[
                      "Student",
                      "Phone",
                      "Plan / Seat",
                      "Start date",
                      "Valid till",
                      "Fee",
                      "Status",
                    ].map((x) => (
                      <th key={x} className="px-4 py-3 font-semibold">
                        {x}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0e8d8]">
                  {visible.map((m) => (
                    <tr key={m.id} className="hover:bg-[#fffaf0]">
                      <td className="px-4 py-3 font-semibold">
                        {m.student_name}
                      </td>
                      <td className="px-4 py-3">{m.phone}</td>
                      <td className="px-4 py-3">
                        {m.plan} · {m.seat_number || "No seat"}
                      </td>
                      <td className="px-4 py-3">{date(m.start_date)}</td>
                      <td className="px-4 py-3">{date(m.end_date)}</td>
                      <td className="px-4 py-3">{money(m.fee)}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusOf(m) === "Active" ? "bg-emerald-50 text-emerald-700" : statusOf(m) === "Expired" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}
                        >
                          {statusOf(m)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!visible.length && (
                <p className="p-10 text-center text-sm text-[#806c4d]">
                  No membership records match this search.
                </p>
              )}
            </div>
          )}
          <p className="border-t border-[#eee5d3] px-4 py-3 text-xs text-[#806c4d]">
            Showing {visible.length} of {memberships.length} database membership
            records.
          </p>
        </section>
      ) : (
        <section className="mt-4 rounded-2xl border border-[#e8dcc0] bg-[#fffdf7] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Membership plans & pricing</h2>
              <p className="mt-1 text-sm text-[#806c4d]">
                Plan prices and durations are loaded from MySQL.
              </p>
            </div>
            <button
              onClick={() => setShowPlan(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#936408] px-4 py-2.5 text-sm font-semibold text-white"
            >
              <Plus size={16} /> Add plan
            </button>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {plans.map((p) => (
              <div
                key={p.plan}
                className="rounded-2xl border border-[#eee5d3] bg-[#fffaf0] p-5"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-[#9a6a08]">
                  Membership plan
                </p>
                <h3 className="mt-2 text-xl font-bold">{p.plan}</h3>
                <p className="mt-3 text-2xl font-bold">{money(p.fee)}</p>
                <p className="mt-1 text-sm text-[#806c4d]">
                  {p.months} month(s)
                </p>
              </div>
            ))}
            {!plans.length && (
              <p className="text-sm text-[#806c4d]">
                No plans found in the database.
              </p>
            )}
          </div>
        </section>
      )}
      {showRenew && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <form
            onSubmit={submitRenew}
            className="w-full max-w-xl rounded-2xl bg-[#fffdf7] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Add / renew membership</h2>
              <button type="button" onClick={() => setShowRenew(false)}>
                <X />
              </button>
            </div>
            <label className="mt-4 block text-xs font-semibold text-[#705b3a]">
              Student
              <select
                required
                className={field}
                value={renew.studentId}
                onChange={(e) =>
                  setRenew((v) => ({ ...v, studentId: e.target.value }))
                }
              >
                <option value="">Select student</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {s.phone}
                  </option>
                ))}
              </select>
            </label>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-[#705b3a]">
                Plan
                <select
                  required
                  className={field}
                  value={renew.plan}
                  onChange={(e) => choosePlan(e.target.value)}
                >
                  {plans.map((p) => (
                    <option key={p.plan} value={p.plan}>
                      {p.plan} · {money(p.fee)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-[#705b3a]">
                Seat (optional)
                <select
                  className={field}
                  value={renew.seatId}
                  onChange={(e) =>
                    setRenew((v) => ({ ...v, seatId: e.target.value }))
                  }
                >
                  <option value="">No seat</option>
                  {seats
                    .filter((s) => s.is_active)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.seat_number} · {s.lab_name}
                      </option>
                    ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-[#705b3a]">
                Starts on
                <input
                  required
                  type="date"
                  className={field}
                  value={renew.startDate}
                  onChange={(e) =>
                    setRenew((v) => ({ ...v, startDate: e.target.value }))
                  }
                />
              </label>
              <label className="text-xs font-semibold text-[#705b3a]">
                Ends on
                <input
                  required
                  type="date"
                  className={field}
                  value={renew.endDate}
                  onChange={(e) =>
                    setRenew((v) => ({ ...v, endDate: e.target.value }))
                  }
                />
              </label>
              <label className="text-xs font-semibold text-[#705b3a] sm:col-span-2">
                Fee (₹)
                <input
                  required
                  type="number"
                  min="0"
                  className={field}
                  value={renew.fee}
                  onChange={(e) =>
                    setRenew((v) => ({ ...v, fee: e.target.value }))
                  }
                />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRenew(false)}
                className="rounded-xl border border-[#e8dcc0] px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button className="rounded-xl bg-[#936408] px-4 py-2 text-sm font-semibold text-white">
                Save membership
              </button>
            </div>
          </form>
        </div>
      )}
      {showPlan && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <form
            onSubmit={submitPlan}
            className="w-full max-w-md rounded-2xl bg-[#fffdf7] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Update plan pricing</h2>
              <button type="button" onClick={() => setShowPlan(false)}>
                <X />
              </button>
            </div>
            <label className="mt-4 block text-xs font-semibold text-[#705b3a]">
              Plan
              <select
                required
                className={field}
                value={planForm.plan}
                onChange={(e) =>
                  setPlanForm((v) => ({ ...v, plan: e.target.value }))
                }
              >
                <option value="">Select plan</option>
                {["Morning", "Afternoon", "Full Day"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label className="mt-3 block text-xs font-semibold text-[#705b3a]">
              Monthly fee (₹)
              <input
                required
                min="0"
                type="number"
                className={field}
                value={planForm.fee}
                onChange={(e) =>
                  setPlanForm((v) => ({ ...v, fee: e.target.value }))
                }
              />
            </label>
            <label className="mt-3 block text-xs font-semibold text-[#705b3a]">
              Duration (months)
              <input
                required
                min="1"
                type="number"
                className={field}
                value={planForm.months}
                onChange={(e) =>
                  setPlanForm((v) => ({ ...v, months: e.target.value }))
                }
              />
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPlan(false)}
                className="rounded-xl border border-[#e8dcc0] px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button className="rounded-xl bg-[#936408] px-4 py-2 text-sm font-semibold text-white">
                Save plan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
