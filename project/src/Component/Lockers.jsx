import { useCallback, useEffect, useState } from "react";
import { CreditCard, IndianRupee, RefreshCw, ShieldCheck } from "lucide-react";
import { api, payBooking } from "../services/api";

const input =
  "w-full rounded-lg border border-[#eadfc6] bg-white px-3 py-2 text-sm outline-none focus:border-[#9a6a08]";
const today = () => new Date().toISOString().slice(0, 10);
const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

export default function Lockers() {
  const [lockers, setLockers] = useState([]);
  const [students, setStudents] = useState([]);
  const [studentId, setStudentId] = useState("");
  const [lockerId, setLockerId] = useState("");
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState("");
  const [amount, setAmount] = useState("");
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const [l, s] = await Promise.all([api("/lockers"), api("/students")]);
      setLockers((l || []).filter((locker) => Number(locker.is_active) === 1));
      setStudents(s || []);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const selectedStudent = students.find(
    (s) => Number(s.id) === Number(studentId),
  );
  const selectedLocker = lockers.find((l) => Number(l.id) === Number(lockerId));

  const book = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    setPending(null);
    try {
      const r = await api("/locker-bookings", {
        method: "POST",
        body: JSON.stringify({
          studentId: Number(studentId),
          lockerId: Number(lockerId),
          startDate,
          endDate,
          amount: Number(amount),
        }),
      });
      setPending({
        bookingId: r.bookingId,
        student: selectedStudent,
        locker: selectedLocker,
        amount: Number(amount),
      });
      setMessage(
        `Locker booking #${r.bookingId} created. It is saved as unpaid and will remain in Payments until payment is confirmed. The locker remains available until payment is verified.`,
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const payOnline = async () => {
    if (!pending) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await payBooking({
        bookingType: "locker",
        bookingId: pending.bookingId,
        name: pending.student?.name,
        phone: pending.student?.phone,
        onSuccess: async (result) => {
          setMessage(
            result.status === "refund_required"
              ? "Payment received but locker became unavailable. Please arrange a refund."
              : "Payment successful. Locker booking confirmed.",
          );
          setPending(null);
          await load();
        },
        onFailure: (e) =>
          setError(
            e.message ||
              "Payment failed or was cancelled. The locker remains available.",
          ),
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const recordCash = async () => {
    if (!pending) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const r = await api("/payments/cash", {
        method: "POST",
        body: JSON.stringify({
          bookingType: "locker",
          bookingId: pending.bookingId,
          amount: pending.amount,
          note: "Cash received; awaiting admin verification.",
        }),
      });
      setMessage(
        r.message ||
          "Cash payment submitted for admin verification. Locker is not locked yet.",
      );
      setPending(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#faf5e8] p-4 text-[#2e1c0a] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Lockers</h1>
          <p className="mt-1 text-[#7d6a50]">
            Manage locker inventory and payment-confirmed bookings.
          </p>
        </div>
        <button
          onClick={load}
          className="flex items-center gap-2 rounded-lg border border-[#eadfc6] bg-[#fffdf7] px-3 py-2 text-sm font-semibold"
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>
      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">
          {message}
        </p>
      )}
      <section className="mt-5 rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-5">
        <h2 className="font-bold">Create locker booking</h2>
        <form
          onSubmit={book}
          className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          <label className="text-sm">
            Student
            <select
              required
              className={`${input} mt-1`}
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
            >
              <option value="">Select student</option>
              {students
                .filter((s) => Number(s.is_active) === 1)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {s.phone}
                  </option>
                ))}
            </select>
          </label>
          <label className="text-sm">
            Locker
            <select
              required
              className={`${input} mt-1`}
              value={lockerId}
              onChange={(e) => setLockerId(e.target.value)}
            >
              <option value="">Select locker</option>
              {lockers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.locker_number}
                  {l.student_name
                    ? ` — occupied by ${l.student_name}`
                    : " — available"}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Amount (₹)
            <input
              required
              type="number"
              min="1"
              step="0.01"
              className={`${input} mt-1`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Enter booking amount"
            />
          </label>
          <label className="text-sm">
            Start date
            <input
              required
              type="date"
              min={today()}
              className={`${input} mt-1`}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>
          <label className="text-sm">
            End date
            <input
              required
              type="date"
              min={startDate}
              className={`${input} mt-1`}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </label>
          <div className="flex items-end">
            <button
              disabled={
                busy ||
                !selectedStudent ||
                !selectedLocker ||
                !endDate ||
                Number(amount) <= 0 ||
                endDate < startDate
              }
              className="w-full rounded-lg bg-[#9a6a08] px-4 py-2.5 font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Creating…" : "Create booking"}
            </button>
          </div>
        </form>
      </section>
      {pending && (
        <section className="mt-5 rounded-2xl border border-[#d9b440] bg-[#fff8df] p-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5" />
            <div className="flex-1">
              <h2 className="font-bold">
                Booking #{pending.bookingId} is awaiting payment
              </h2>
              <p className="mt-1 text-sm text-[#7d6a50]">
                {pending.student?.name} · Locker {pending.locker?.locker_number}{" "}
                · {money(pending.amount)}. Locker remains available until
                payment is verified.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  disabled={busy}
                  onClick={payOnline}
                  className="flex items-center gap-2 rounded-lg bg-[#9a6a08] px-4 py-2 text-sm font-semibold text-white"
                >
                  <CreditCard size={16} />
                  Pay with Razorpay
                </button>
                <button
                  disabled={busy}
                  onClick={recordCash}
                  className="flex items-center gap-2 rounded-lg border border-[#9a6a08] px-4 py-2 text-sm font-semibold text-[#704b06]"
                >
                  <IndianRupee size={16} />
                  Record cash received
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    const bookingId = pending.bookingId;
                    setPending(null);
                    setMessage(
                      `Booking #${bookingId} is still saved as unpaid. Find it in Payments → All payments & outstanding bookings.`,
                    );
                  }}
                  className="rounded-lg border border-[#eadfc6] px-4 py-2 text-sm"
                >
                  Hide alert
                </button>
              </div>
            </div>
          </div>
        </section>
      )}
      <section className="mt-5 rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-5">
        <h2 className="font-bold">Locker inventory</h2>
        <p className="mt-1 text-sm text-[#7d6a50]">
          Current confirmed occupancy.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
          {lockers.map((l) => (
            <div
              key={l.id}
              className={`rounded-xl border p-3 ${l.student_name ? "border-[#d9b440] bg-[#f0d27a]" : "border-[#b9cf7e] bg-[#e6efc9]"}`}
            >
              <b>{l.locker_number}</b>
              <p className="mt-1 text-xs">{l.student_name || "Available"}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
