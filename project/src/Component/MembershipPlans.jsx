import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, payBooking, getAdminToken } from "../services/api";
import SeatPicker from "./SeatPicker.jsx";

const REGISTRATION_FEE = 100; // once, at admission
const LOCKER_FEE = 100; // per month

// Change prices and timings here. shift = the seat-locking shift the backend understands.
const slot = (label, from, to, text, shift) => ({
  label,
  from,
  to,
  text,
  shift,
});
const PLANS = [
  {
    hours: 6,
    price: 700,
    slots: [
      slot("Morning", "07:00", "13:00", "7 AM to 1 PM", "Morning"),
      slot("Evening", "13:00", "19:00", "1 PM to 7 PM", "Afternoon"),
    ],
  },
  {
    hours: 8,
    price: 850,
    slots: [
      slot("Morning", "07:00", "15:00", "7 AM to 3 PM", "Full Day"),
      slot("Evening", "15:00", "23:00", "3 PM to 11 PM", "Full Day"),
    ],
  },
  {
    hours: 10,
    price: 1050,
    slots: [slot("Day", "07:00", "17:00", "7 AM to 5 PM", "Full Day")],
  },
  {
    hours: 12,
    price: 1150,
    slots: [slot("Day", "07:00", "19:00", "7 AM to 7 PM", "Full Day")],
  },
  // Set the 24-hour price here; payment stays off while it is null.
  {
    hours: 24,
    price: null,
    slots: [slot("All day", "00:00", "23:59", "Open 24 hours", "Full Day")],
  },
];

const money = (v) => `₹${Number(v).toLocaleString("en-IN")}`;
const today = () => new Date().toLocaleDateString("en-CA");
const nextMonth = (d) => {
  const x = new Date(`${d}T00:00:00`);
  x.setMonth(x.getMonth() + 1);
  return x.toLocaleDateString("en-CA");
};
const field =
  "mt-1 h-11 w-full rounded-xl border border-[#e8dcc0] bg-white px-3 text-sm outline-none focus:border-[#9a6a08] focus:ring-4 focus:ring-[#e8c35a]/15";
const card = "rounded-2xl border border-[#e8dcc0] bg-[#fffdf7] p-5 shadow-sm";

export default function MembershipPlans() {
  const [students, setStudents] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [choice, setChoice] = useState(null);
  const [studentId, setStudentId] = useState("");
  const [start, setStart] = useState(today());
  const [seatId, setSeatId] = useState("");
  const [admission, setAdmission] = useState(false);
  const [locker, setLocker] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = () =>
    Promise.all([api("/students"), api("/memberships")])
      .then(([s, m]) => {
        setStudents(s);
        setMemberships(m);
      })
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  const student = students.find((s) => String(s.id) === studentId);
  const pending = memberships.find(
    (m) => String(m.student_id) === studentId && m.status === "pending",
  );
  const total = choice
    ? choice.price +
      (admission ? REGISTRATION_FEE : 0) +
      (locker ? LOCKER_FEE : 0)
    : 0;

  function pickStudent(id) {
    setStudentId(id);
    setSeatId("");
    setMessage("");
    setError("");
    setAdmission(
      Boolean(id) &&
        !memberships.some(
          (m) =>
            String(m.student_id) === id &&
            ["active", "expired"].includes(m.status),
        ),
    );
  }

  // Drops the unpaid membership so the plan and seat can be chosen again.
  async function changePlan() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api(`/portal/memberships/${pending.id}/cancel`, { method: "POST" });
      await load();
      setSeatId("");
      setAdmission(
        !memberships.some(
          (m) =>
            String(m.student_id) === studentId &&
            ["active", "expired"].includes(m.status),
        ),
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function pay() {
    setBusy(true);
    setError("");
    setMessage("");
    const done = async (text, isError) => {
      (isError ? setError : setMessage)(text);
      setBusy(false);
      await load();
    };
    try {
      let bookingId = pending?.id;
      if (!bookingId) {
        const created = await api("/portal/memberships/renew", {
          method: "POST",
          body: JSON.stringify({
            studentId: Number(studentId),
            plan: choice.slot.shift,
            seatId: seatId ? Number(seatId) : null,
            startDate: start,
            endDate: nextMonth(start),
            fee: total,
            visitFrom: choice.slot.from,
            visitTo: choice.slot.to,
          }),
        });
        bookingId = created.id;
      }
      await payBooking({
        bookingType: "membership",
        bookingId,
        name: student.name,
        phone: student.phone,
        onSuccess: (r) =>
          r.bookingStatus === "refund_required"
            ? done(
                "Payment received, but the seat was taken. A refund is needed.",
                true,
              )
            : done("Payment successful. The membership is now active."),
        onFailure: (e) => done(e.message, true),
      });
    } catch (e) {
      done(e.message, true);
    }
  }

  return (
    <div className="p-4 text-[#302719] md:p-7">
      {!getAdminToken() && (
        <Link to="/staff" className="text-sm font-semibold text-[#936408]">
          Back to staff portal
        </Link>
      )}
      <h1 className="mt-2 text-2xl font-bold">Membership Plans</h1>
      <p className="mt-1 text-sm text-[#806c4d]">
        Choose study hours and timing. Registration {money(REGISTRATION_FEE)}{" "}
        once at admission, locker {money(LOCKER_FEE)} per month.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {PLANS.map((p) => (
          <div key={p.hours} className={card}>
            <h2 className="text-lg font-bold">{p.hours} hours</h2>
            <p className="mt-2 text-2xl font-bold text-[#704713]">
              {p.price ? money(p.price) : "Price soon"}
            </p>
            <p className="text-xs text-[#806c4d]">per month</p>
            {p.slots.map((s) => {
              const on =
                choice?.hours === p.hours && choice.slot.label === s.label;
              return (
                <button
                  key={s.label}
                  aria-pressed={on}
                  disabled={busy || !p.price}
                  onClick={() => {
                    setChoice({ hours: p.hours, price: p.price, slot: s });
                    setSeatId("");
                  }}
                  className={`mt-3 w-full rounded-xl border px-3 py-2 text-left text-sm font-semibold ${on ? "border-[#936408] bg-[#936408] text-white" : "border-[#e8dcc0] bg-white text-[#705b3a] hover:bg-[#faf5e9]"}`}
                >
                  {s.label}
                  <span className="block text-xs font-normal">{s.text}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <section className={`${card} mt-6 max-w-2xl`}>
        <h2 className="text-lg font-bold">Payment</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-[#705b3a]">
            Student
            <select
              className={field}
              value={studentId}
              disabled={busy}
              onChange={(e) => pickStudent(e.target.value)}
            >
              <option value="">Select student</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.phone})
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-[#705b3a]">
            Starts on
            <input
              type="date"
              className={field}
              value={start}
              disabled={busy}
              onChange={(e) => e.target.value && setStart(e.target.value)}
            />
          </label>
        </div>

        {pending ? (
          <div className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-700">
            <p>
              This student has an unpaid membership of {money(pending.fee)}
              {pending.seat_number
                ? `, seat ${pending.seat_number}`
                : ", no seat selected"}
              . Pay it, or change it.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={changePlan}
              className="mt-2 font-semibold underline"
            >
              Change plan or seat
            </button>
          </div>
        ) : (
          <>
            {[
              [
                admission,
                setAdmission,
                `New admission, add registration fee ${money(REGISTRATION_FEE)}`,
              ],
              [
                locker,
                setLocker,
                `Add locker for one month ${money(LOCKER_FEE)}`,
              ],
            ].map(([checked, set, label]) => (
              <label
                key={label}
                className="mt-3 flex items-center gap-2 text-sm"
              >
                <input
                  type="checkbox"
                  className="accent-[#936408]"
                  checked={checked}
                  disabled={busy}
                  onChange={(e) => set(e.target.checked)}
                />
                {label}
              </label>
            ))}
            {!(choice && studentId) && (
              <p className="mt-4 text-sm text-[#806c4d]">
                Choose a plan above and a student to see the free seats.
              </p>
            )}
            {choice && studentId && (
              <div className="mt-4">
                <SeatPicker
                  plan={choice.slot.shift}
                  start={start}
                  end={nextMonth(start)}
                  studentId={studentId}
                  value={seatId}
                  onChange={(id) => setSeatId(id || "")}
                />
              </div>
            )}
          </>
        )}

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        {message && (
          <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
            {message}
          </p>
        )}

        <button
          onClick={pay}
          disabled={busy || !studentId || (!pending && !choice)}
          className="mt-4 w-full rounded-xl bg-[#936408] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          {busy
            ? "Processing payment…"
            : pending
              ? `Pay ${money(pending.fee)} online`
              : choice
                ? `Pay ${money(total)} online`
                : "Select a plan"}
        </button>
      </section>
    </div>
  );
}
