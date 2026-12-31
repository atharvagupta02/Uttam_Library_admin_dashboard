import { useState, useMemo, useEffect } from "react";
import {
  Plus,
  Search,
  Pencil,
  Eye,
  UserX,
  UserCheck,
  X,
  Phone,
  MapPin,
  CalendarDays,
  RefreshCw,
} from "lucide-react";
import { api } from "../services/api.js";
import ImportStudents from "./ImportStudents.jsx";
import SeatPicker from "./SeatPicker.jsx";
import { PhotoField, ViewPhoto } from "./StudentPhoto.jsx";

/* ---------- helpers ---------- */
const iso = (d) => d.toISOString().slice(0, 10);
const addMonths = (s, n) => {
  const d = new Date(s);
  d.setMonth(d.getMonth() + n);
  return iso(d);
};
const fmt = (s) =>
  new Date(s).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
const time12 = (t) => {
  const m = String(t || "").match(/^(\d{1,2}):(\d{2})/);
  if (!m) return "";
  const h = +m[1];
  return `${h % 12 || 12}:${m[2]} ${h >= 12 ? "PM" : "AM"}`;
};
const visitText = (m) =>
  m.visitFrom && m.visitTo
    ? `${time12(m.visitFrom)} – ${time12(m.visitTo)}`
    : "Not set";
const inr = (n) => "₹" + Number(n).toLocaleString("en-IN");
const TODAY = iso(new Date());
const PLANS = {
  Morning: "7 AM – 1 PM",
  Afternoon: "1 PM – 7 PM",
  "Full Day": "8 hours or more",
};

// deactivated -> Inactive, no paid period yet -> Payment pending, past end date -> Expired
const statusOf = (s) =>
  !s.isActive
    ? "Inactive"
    : s.unpaid && !s.hasPaid
      ? "Payment pending"
      : s.membership.end < TODAY
        ? "Expired"
        : "Active";
const STATUS_STYLE = {
  Active: "bg-[#e6efc9] text-[#4a6a14]",
  Expired: "bg-[#fde6c8] text-[#b3541a]",
  Inactive: "bg-[#ece6d8] text-[#6f6048]",
  "Payment pending": "bg-[#fdf0b8] text-[#7a5b00]",
};

const normalizeStudent = (row) => ({
  id: Number(row.id),
  name: row.name || "",
  thumb: row.photo_thumb || null,
  phone: row.phone || "",
  address: row.address || "",
  joined: String(row.joined_on || row.joined || TODAY).slice(0, 10),
  isActive: Boolean(Number(row.is_active ?? row.isActive ?? 1)),
  hasMembership: Boolean(row.plan),
  unpaid: row.membership_status === "pending",
  hasPaid: Boolean(Number(row.has_paid || 0)),
  membership: {
    plan: row.plan || "—",
    seat: row.seat_number || "—",
    seatId: row.seat_id || null,
    start: row.start_date ? String(row.start_date).slice(0, 10) : TODAY,
    end: row.end_date ? String(row.end_date).slice(0, 10) : TODAY,
    fee: Number(row.fee || 0),
    visitFrom: row.visit_from ? String(row.visit_from).slice(0, 5) : "",
    visitTo: row.visit_to ? String(row.visit_to).slice(0, 5) : "",
  },
  payments: [],
});

/* ---------- small UI ---------- */
const Badge = ({ s }) => (
  <span
    className={`rounded-lg px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[s]}`}
  >
    {s}
  </span>
);
const inputCls =
  "w-full rounded-lg border border-[#eadfc6] bg-white px-3 py-2 text-sm outline-none focus:border-[#9a6a08] focus:ring-2 focus:ring-[#e8c35a]/50";

function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/50 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${wide ? "max-w-2xl" : "max-w-lg"} rounded-2xl bg-[#fffdf7] p-6 shadow-2xl`}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#2e1c0a]">{title}</h2>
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

const Field = ({ label, error, children }) => (
  <label className="block text-[13px] font-medium text-[#7d6a50]">
    {label}
    {children}
    {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
  </label>
);

/* ---------- add / edit form ---------- */
function StudentForm({ initial, onSave, onClose }) {
  const editing = !!initial;
  const [f, setF] = useState(
    initial
      ? {
          name: initial.name,
          phone: initial.phone,
          address: initial.address,
          joined: initial.joined,
          ...initial.membership,
          ...(initial.hasMembership
            ? {}
            : { plan: "Full Day", end: addMonths(TODAY, 1), fee: 3000 }),
        }
      : {
          name: "",
          phone: "",
          address: "",
          joined: TODAY,
          plan: "Full Day",
          seat: "",
          seatId: null,
          start: TODAY,
          end: addMonths(TODAY, 1),
          fee: 3000,
          visitFrom: "",
          visitTo: "",
        },
  );
  const [err, setErr] = useState({});
  // for a student without a membership, only save one if these fields are touched
  const [touched, setTouched] = useState(false);
  const set = (k) => (e) => {
    if (["plan", "start", "end", "fee", "visitFrom", "visitTo"].includes(k))
      setTouched(true);
    setF({ ...f, [k]: e.target.value });
  };

  const submit = (e) => {
    e.preventDefault();
    const er = {};
    if (!f.name.trim()) er.name = "Name is required";
    if (!/^\d{10}$/.test(f.phone)) er.phone = "Enter a 10-digit phone number";
    if (!f.address.trim()) er.address = "Address is required";
    if (f.end < f.start) er.end = "End date must be after start date";
    setErr(er);
    if (Object.keys(er).length) return;
    onSave({
      photo: f.photo,
      name: f.name.trim(),
      phone: f.phone,
      address: f.address.trim(),
      joined: f.joined,
      skipMembership: editing && !initial.hasMembership && !touched,
      membership: {
        plan: f.plan,
        seatId: f.seatId,
        start: f.start,
        end: f.end,
        fee: +f.fee || 0,
        visitFrom: f.visitFrom || "",
        visitTo: f.visitTo || "",
      },
    });
  };

  return (
    <form onSubmit={submit} className="grid gap-3.5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <PhotoField
          studentId={initial?.id}
          value={f.photo}
          onChange={(photo) => setF((v) => ({ ...v, photo }))}
        />
      </div>
      <div className="sm:col-span-2">
        <Field label="Full name" error={err.name}>
          <input className={inputCls} value={f.name} onChange={set("name")} />
        </Field>
      </div>
      <Field label="Phone number" error={err.phone}>
        <input
          className={inputCls}
          inputMode="numeric"
          maxLength={10}
          value={f.phone}
          onChange={set("phone")}
        />
      </Field>
      <Field label="Joining date">
        <input
          type="date"
          className={inputCls}
          value={f.joined}
          onChange={set("joined")}
        />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Address" error={err.address}>
          <input
            className={inputCls}
            value={f.address}
            onChange={set("address")}
          />
        </Field>
      </div>
      <p className="sm:col-span-2 mt-1 border-t border-[#eadfc6] pt-3 text-sm font-bold text-[#2e1c0a]">
        Membership
      </p>
      <Field label="Plan">
        <select className={inputCls} value={f.plan} onChange={set("plan")}>
          {Object.entries(PLANS).map(([p, t]) => (
            <option key={p} value={p}>
              {p} ({t})
            </option>
          ))}
        </select>
      </Field>
      <Field label="Start date">
        <input
          type="date"
          className={inputCls}
          value={f.start}
          onChange={set("start")}
        />
      </Field>
      <Field label="End date" error={err.end}>
        <input
          type="date"
          className={inputCls}
          value={f.end}
          onChange={set("end")}
        />
      </Field>
      <div className="sm:col-span-2">
        <SeatPicker
          plan={f.plan}
          start={f.start}
          end={f.end}
          studentId={initial?.id}
          value={f.seatId}
          onChange={(seatId) => {
            setTouched(true);
            setF((v) => ({ ...v, seatId }));
          }}
        />
      </div>
      <Field label="Fee (₹)">
        <input
          type="number"
          min="0"
          className={inputCls}
          value={f.fee}
          onChange={set("fee")}
        />
      </Field>
      <Field label="Coming time (optional)">
        <input
          type="time"
          min="07:00"
          max="22:00"
          className={inputCls}
          value={f.visitFrom || ""}
          onChange={set("visitFrom")}
        />
      </Field>
      <Field label="Leaving time (optional)">
        <input
          type="time"
          min="07:00"
          max="22:00"
          className={inputCls}
          value={f.visitTo || ""}
          onChange={set("visitTo")}
        />
      </Field>
      <p className="sm:col-span-2 -mt-1 text-xs text-[#7d6a50]">
        Fill the time this student actually comes, e.g. 08:00 to 11:00. The
        library is open 7 AM – 11 PM; Morning and Afternoon plans allow up to 6
        hours.
      </p>
      <div className="sm:col-span-2 mt-2 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-[#eadfc6] px-4 py-2 text-sm font-medium hover:bg-[#fbf0cf]"
        >
          Cancel
        </button>
        <button className="rounded-lg bg-[#9a6a08] px-4 py-2 text-sm font-semibold text-white hover:bg-[#845a06]">
          {editing ? "Save changes" : "Add student"}
        </button>
      </div>
    </form>
  );
}

/* ---------- view record ---------- */
function StudentView({ s, onRenew, onEdit }) {
  const total = s.payments
    .filter((p) => p.status === "paid")
    .reduce((a, p) => a + p.amount, 0);
  return (
    <div className="space-y-5 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <ViewPhoto id={s.id}>
          <div className="grid h-14 w-14 place-items-center rounded-full bg-[#fbf0cf] text-lg font-bold text-[#9a6a08]">
            {s.name
              .split(" ")
              .map((w) => w[0])
              .slice(0, 2)
              .join("")}
          </div>
        </ViewPhoto>
        <div className="flex-1">
          <b className="block text-lg">{s.name}</b>
          <Badge s={statusOf(s)} />
        </div>
        <button
          onClick={onEdit}
          className="flex items-center gap-1.5 rounded-lg border border-[#eadfc6] px-3 py-2 font-medium hover:bg-[#fbf0cf]"
        >
          <Pencil size={15} />
          Edit
        </button>
        <button
          onClick={onRenew}
          disabled={!s.isActive || !s.hasMembership || s.unpaid}
          className="flex items-center gap-1.5 rounded-lg bg-[#9a6a08] px-3 py-2 font-semibold text-white hover:bg-[#845a06] disabled:opacity-40"
        >
          <RefreshCw size={15} />
          Renew 1 month ({inr(s.membership.fee)})
        </button>
      </div>

      <div className="grid gap-2.5 rounded-xl bg-[#faf5e8] p-4 sm:grid-cols-2 text-[#2e1c0a]">
        <p className="flex items-center gap-2">
          <Phone size={15} className="text-[#9a6a08]" />
          {s.phone}
        </p>
        <p className="flex items-center gap-2">
          <CalendarDays size={15} className="text-[#9a6a08]" />
          Joined {fmt(s.joined)}
        </p>
        <p className="flex items-start gap-2 sm:col-span-2">
          <MapPin size={15} className="mt-0.5 shrink-0 text-[#9a6a08]" />
          {s.address}
        </p>
      </div>

      <div>
        <h3 className="mb-2 font-bold">Current membership</h3>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            ["Plan", `${s.membership.plan}`],
            ["Seat", s.membership.seat],
            ["Valid from", fmt(s.membership.start)],
            ["Valid till", fmt(s.membership.end)],
            ["Visit time", visitText(s.membership)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-[#eadfc6] p-2.5">
              <small className="block text-[#7d6a50]">{k}</small>
              <b>{v}</b>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-2 flex justify-between font-bold">
          Payment history{" "}
          <span className="font-medium text-[#7d6a50]">
            Total paid: {inr(total)}
          </span>
        </h3>
        <div className="max-h-52 overflow-y-auto rounded-lg border border-[#eadfc6]">
          <table className="w-full">
            <thead>
              <tr className="sticky top-0 bg-[#f7efd8] text-left text-xs text-[#7d6a50]">
                <th className="px-3 py-2">Date</th>
                <th className="px-3">Details</th>
                <th className="px-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {s.payments.map((p, i) => (
                <tr key={i} className="border-t border-[#eadfc6]">
                  <td className="px-3 py-2">{fmt(p.date)}</td>
                  <td className="px-3">
                    {p.note}
                    {p.status && (
                      <small className="ml-2 text-[#7d6a50]">
                        ({p.status})
                      </small>
                    )}
                  </td>
                  <td className="px-3 text-right font-semibold">
                    {inr(p.amount)}
                  </td>
                </tr>
              ))}
              {!s.payments.length && (
                <tr>
                  <td
                    colSpan="3"
                    className="px-3 py-4 text-center text-[#7d6a50]"
                  >
                    No payment records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ---------- page ---------- */
export default function Students() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("All");
  const [modal, setModal] = useState(null); // {type:'add'|'edit'|'view'|'deactivate', id?}

  const loadStudents = async () => {
    setLoading(true);
    try {
      const rows = await api("/students");
      setList((Array.isArray(rows) ? rows : []).map(normalizeStudent));
      setError("");
    } catch (e) {
      setError(e.message || "Unable to load students.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, []);

  useEffect(() => {
    if (modal?.type !== "view" || !modal.id) return;
    let active = true;
    api(`/payments?studentId=${modal.id}`)
      .then((rows) => {
        if (!active) return;
        const payments = (Array.isArray(rows) ? rows : []).map((p) => ({
          date: p.paid_at || p.created_at,
          amount: Number(p.amount || 0),
          note: p.note || `${p.booking_type || "Payment"} · ${p.status || ""}`,
          status: p.status,
        }));
        setList((items) =>
          items.map((student) =>
            student.id === Number(modal.id)
              ? { ...student, payments }
              : student,
          ),
        );
      })
      .catch((e) => setError(e.message || "Unable to load payment history."));
    return () => {
      active = false;
    };
  }, [modal?.type, modal?.id]);
  const current = list.find((s) => s.id === modal?.id);
  const counts = useMemo(() => {
    const c = {
      All: list.length,
      Active: 0,
      "Payment pending": 0,
      Expired: 0,
      Inactive: 0,
    };
    list.forEach((s) => c[statusOf(s)]++);
    return c;
  }, [list]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return list.filter(
      (s) =>
        (filter === "All" || statusOf(s) === filter) &&
        (!t ||
          `${s.name} ${s.phone} ${s.address} ${s.membership.seat} ${s.membership.plan}`
            .toLowerCase()
            .includes(t)),
    );
  }, [list, q, filter]);

  // Returns an error message instead of throwing: the student is already saved.
  const savePhoto = async (id, photo) => {
    if (photo === undefined) return "";
    try {
      await api(`/students/${id}/photo`, {
        method: "PUT",
        body: JSON.stringify(photo || { photo: null }),
      });
      return "";
    } catch (e) {
      return `the photo was not saved: ${e.message}`;
    }
  };

  const add = async (d) => {
    setSaving(true);
    setError("");
    try {
      const created = await api("/students", {
        method: "POST",
        body: JSON.stringify({
          name: d.name,
          phone: d.phone,
          address: d.address,
          joined: d.joined,
          plan: d.membership.plan,
          seatId: d.membership.seatId,
          startDate: d.membership.start,
          endDate: d.membership.end,
          fee: d.membership.fee,
          visitFrom: d.membership.visitFrom,
          visitTo: d.membership.visitTo,
        }),
      });
      setModal(null);
      const photoError = await savePhoto(created.id, d.photo);
      await loadStudents();
      if (photoError) setError(`Student added, but ${photoError}`);
    } catch (e) {
      setError(e.message || "Unable to add student.");
    } finally {
      setSaving(false);
    }
  };

  const edit = async (d) => {
    setSaving(true);
    setError("");
    try {
      await api(`/students/${modal.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: d.name,
          phone: d.phone,
          address: d.address,
          ...(!d.skipMembership && {
            plan: d.membership.plan,
            seatId: d.membership.seatId,
            startDate: d.membership.start,
            endDate: d.membership.end,
            fee: d.membership.fee,
            visitFrom: d.membership.visitFrom,
            visitTo: d.membership.visitTo,
          }),
        }),
      });
      const photoError = await savePhoto(modal.id, d.photo);
      setModal({ type: "view", id: modal.id });
      await loadStudents();
      if (photoError) setError(`Details saved, but ${photoError}`);
    } catch (e) {
      setError(e.message || "Unable to update student.");
    } finally {
      setSaving(false);
    }
  };

  const renew = async () => {
    if (!current) return;
    const start =
      current.membership.end > TODAY ? current.membership.end : TODAY;
    setSaving(true);
    setError("");
    try {
      await api(`/students/${current.id}`, {
        method: "PUT",
        body: JSON.stringify({
          plan: current.membership.plan,
          seatId: current.membership.seatId,
          startDate: start,
          endDate: addMonths(start, 1),
          fee: current.membership.fee,
        }),
      });
      await loadStudents();
      setModal({ type: "view", id: current.id });
    } catch (e) {
      setError(e.message || "Unable to renew membership.");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async () => {
    if (!current) return;
    setSaving(true);
    setError("");
    try {
      await api(`/students/${current.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !current.isActive }),
      });
      setModal(null);
      await loadStudents();
    } catch (e) {
      setError(e.message || "Unable to update student status.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#faf5e8] p-4 text-sm text-[#2e1c0a] sm:p-7">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1">
          <h1 className="text-2xl font-bold">Students</h1>
          <p className="mt-1 text-[#7d6a50]">
            Add, edit, search and manage student records and memberships.
          </p>
        </div>
        <button
          onClick={() => setModal({ type: "import" })}
          className="flex items-center gap-2 rounded-xl border border-[#eadfc6] bg-[#fffdf7] px-4 py-2.5 font-semibold text-[#704713] shadow-sm hover:bg-[#F8F3E8]"
        >
          Import CSV
        </button>
        <button
          onClick={() => setModal({ type: "add" })}
          className="flex items-center gap-2 rounded-xl bg-[#9a6a08] px-4 py-2.5 font-semibold text-white shadow-sm hover:bg-[#845a06]"
        >
          <Plus size={18} />
          Add student
        </button>
      </div>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="mt-3 flex items-center justify-between text-xs text-[#7d6a50]">
        <span>
          {loading
            ? "Loading student records from database…"
            : "Student records loaded from the library database."}
        </span>
        <button
          onClick={loadStudents}
          disabled={loading}
          className="rounded-lg border border-[#eadfc6] bg-white px-3 py-1.5 font-semibold disabled:opacity-50"
        >
          Refresh
        </button>
      </div>

      <section className="mt-5 rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <label className="flex h-11 w-full items-center gap-2.5 rounded-xl border border-[#eadfc6] bg-white px-3.5 text-[#7d6a50] focus-within:ring-2 focus-within:ring-[#e8c35a]/60 sm:w-80">
            <Search size={18} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              type="search"
              placeholder="Search name, phone, seat, plan…"
              aria-label="Search students"
              className="min-w-0 flex-1 bg-transparent text-[#2e1c0a] outline-none"
            />
          </label>
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Filter by status"
          >
            {["All", "Active", "Payment pending", "Expired", "Inactive"].map(
              (k) => (
                <button
                  key={k}
                  onClick={() => setFilter(k)}
                  aria-pressed={filter === k}
                  className={`rounded-full border px-3.5 py-1.5 text-[13px] font-medium ${filter === k ? "border-[#9a6a08] bg-[#9a6a08] text-white" : "border-[#eadfc6] bg-white hover:bg-[#fbf0cf]"}`}
                >
                  {k} <span className="opacity-70">{counts[k]}</span>
                </button>
              ),
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse">
            <thead>
              <tr className="bg-[#f7efd8] text-left text-[12.5px] text-[#7d6a50]">
                {[
                  "Student",
                  "Phone",
                  "Plan / Seat",
                  "Valid till",
                  "Status",
                  "",
                ].map((h) => (
                  <th key={h} className="px-3 py-2.5 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-3 py-8 text-center text-[#7d6a50]"
                  >
                    {loading
                      ? "Loading students…"
                      : "No students found. Add a student or try a different search or filter."}
                  </td>
                </tr>
              )}
              {shown.map((s) => {
                const st = statusOf(s);
                return (
                  <tr
                    key={s.id}
                    className="border-b border-[#eadfc6] last:border-0 hover:bg-[#fbf6e6]"
                  >
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        {s.thumb ? (
                          <img
                            src={s.thumb}
                            alt=""
                            className="h-9 w-9 rounded-full object-cover"
                          />
                        ) : (
                          <div className="grid h-9 w-9 place-items-center rounded-full bg-[#fbf0cf] text-xs font-semibold text-[#9a6a08]">
                            {s.name
                              .split(" ")
                              .map((w) => w[0])
                              .slice(0, 2)
                              .join("")}
                          </div>
                        )}
                        <div>
                          <b>{s.name}</b>
                          <small className="block text-[11.5px] text-[#7d6a50]">
                            Joined {fmt(s.joined)}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td className="px-3">{s.phone}</td>
                    <td className="px-3">
                      {s.membership.plan}
                      <small className="block text-[11.5px] text-[#7d6a50]">
                        Seat {s.membership.seat}
                      </small>
                    </td>
                    <td
                      className={`px-3 ${st === "Expired" ? "font-semibold text-[#b3541a]" : ""}`}
                    >
                      {fmt(s.membership.end)}
                    </td>
                    <td className="px-3">
                      <Badge s={st} />
                    </td>
                    <td className="px-3">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => setModal({ type: "view", id: s.id })}
                          aria-label={`View ${s.name}`}
                          title="View"
                          className="grid h-9 w-9 place-items-center rounded-lg hover:bg-[#fbf0cf]"
                        >
                          <Eye size={17} />
                        </button>
                        <button
                          onClick={() => setModal({ type: "edit", id: s.id })}
                          aria-label={`Edit ${s.name}`}
                          title="Edit"
                          className="grid h-9 w-9 place-items-center rounded-lg hover:bg-[#fbf0cf]"
                        >
                          <Pencil size={17} />
                        </button>
                        <button
                          onClick={() =>
                            setModal({ type: "deactivate", id: s.id })
                          }
                          aria-label={`${s.isActive ? "Deactivate" : "Reactivate"} ${s.name}`}
                          title={s.isActive ? "Deactivate" : "Reactivate"}
                          className="grid h-9 w-9 place-items-center rounded-lg hover:bg-[#fbf0cf]"
                        >
                          {s.isActive ? (
                            <UserX size={17} />
                          ) : (
                            <UserCheck size={17} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-[#7d6a50]">
          Showing {shown.length} of {list.length} students
        </p>
      </section>

      {modal?.type === "import" && (
        <Modal
          title="Import students from CSV"
          onClose={() => setModal(null)}
          wide
        >
          <ImportStudents
            onClose={() => setModal(null)}
            onDone={loadStudents}
          />
        </Modal>
      )}
      {modal?.type === "add" && (
        <Modal title="Add student" onClose={() => setModal(null)} wide>
          <StudentForm onSave={add} onClose={() => setModal(null)} />
        </Modal>
      )}
      {modal?.type === "edit" && current && (
        <Modal
          title={`Edit ${current.name}`}
          onClose={() => setModal(null)}
          wide
        >
          <StudentForm
            initial={current}
            onSave={edit}
            onClose={() => setModal(null)}
          />
        </Modal>
      )}
      {modal?.type === "view" && current && (
        <Modal title="Student record" onClose={() => setModal(null)} wide>
          <StudentView
            s={current}
            onRenew={renew}
            onEdit={() => setModal({ type: "edit", id: current.id })}
          />
        </Modal>
      )}
      {modal?.type === "deactivate" && current && (
        <Modal
          title={
            current.isActive ? "Deactivate student?" : "Reactivate student?"
          }
          onClose={() => setModal(null)}
        >
          <p className="text-[#7d6a50]">
            {current.isActive
              ? `${current.name} will be marked Inactive. Their record and payment history are kept, and you can reactivate them any time.`
              : `${current.name} will be marked active again. Their membership status will follow the valid-till date.`}
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button
              onClick={() => setModal(null)}
              className="rounded-lg border border-[#eadfc6] px-4 py-2 font-medium hover:bg-[#fbf0cf]"
            >
              Cancel
            </button>
            <button
              onClick={toggle}
              className="rounded-lg bg-[#9a6a08] px-4 py-2 font-semibold text-white hover:bg-[#845a06]"
            >
              {current.isActive ? "Deactivate" : "Reactivate"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
