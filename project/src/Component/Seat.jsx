import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { api, payBooking } from "../services/api";

const input =
  "w-full rounded-lg border border-[#eadfc6] bg-white px-3 py-2 text-sm outline-none focus:border-[#9a6a08]";
const today = () => new Date().toISOString().slice(0, 10);
const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

export default function Seats() {
  const [seats, setSeats] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [students, setStudents] = useState([]);
  const [date, setDate] = useState(today());
  const [studentId, setStudentId] = useState("");
  const [seatId, setSeatId] = useState("");
  const [shift, setShift] = useState("Morning");
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState("");
  const [amount, setAmount] = useState("");
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const [seatData, studentData] = await Promise.all([
        api(`/seats?date=${date}`),
        api("/students"),
      ]);
      setSeats((seatData.seats || []).filter((s) => Number(s.is_active) === 1));
      setBookings(seatData.bookings || []);
      setStudents(studentData || []);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, [date]);

  useEffect(() => {
    load();
  }, [load]);

  const bookedForSeat = useMemo(() => {
    const map = new Map();
    for (const b of bookings) {
      const list = map.get(Number(b.seat_id)) || [];
      list.push(b);
      map.set(Number(b.seat_id), list);
    }
    return map;
  }, [bookings]);

  const selectedStudent = students.find(
    (s) => Number(s.id) === Number(studentId),
  );
  const selectedSeat = seats.find((s) => Number(s.id) === Number(seatId));

  // Which seats are free for the chosen shift across the whole date range.
  const [freeIds, setFreeIds] = useState(null);
  useEffect(() => {
    setFreeIds(null);
    if (!startDate || !endDate || endDate < startDate) return;
    let live = true;
    const params = new URLSearchParams({ plan: shift, startDate, endDate });
    api(`/seats/availability?${params}`)
      .then(
        (rows) =>
          live &&
          setFreeIds(
            new Set(
              rows.filter((r) => Number(r.available)).map((r) => Number(r.id)),
            ),
          ),
      )
      .catch((e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [shift, startDate, endDate, bookings]);
  const isLocked = (id) => freeIds !== null && !freeIds.has(Number(id));

  const overlaps = (existing, wanted) =>
    existing === "Full Day" || wanted === "Full Day" || existing === wanted;
  const seatConflicts = selectedSeat ? isLocked(selectedSeat.id) : false;

  const createBooking = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    setPending(null);
    try {
      const result = await api("/seat-bookings", {
        method: "POST",
        body: JSON.stringify({
          studentId: Number(studentId),
          seatId: Number(seatId),
          shift,
          startDate,
          endDate,
          amount: Number(amount),
        }),
      });
      setPending({
        bookingId: result.bookingId,
        student: selectedStudent,
        seat: selectedSeat,
        amount: Number(amount),
        shift,
      });
      // Start a fresh form. The view date stays, so the new lock is visible below.
      setStudentId("");
      setSeatId("");
      setShift("Morning");
      setStartDate(today());
      setEndDate("");
      setAmount("");
      setMessage(
        `Booking #${result.bookingId} created. The seat is now locked. It stays in Payments as unpaid until payment is confirmed.`,
      );
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const cancelBooking = async (booking) => {
    if (!window.confirm(`Cancel ${booking.student_name}'s unpaid booking?`))
      return;
    setError("");
    setMessage("");
    try {
      const result = await api(`/seat-bookings/${booking.id}/cancel`, {
        method: "POST",
      });
      if (pending?.bookingId === booking.id) setPending(null);
      setMessage(result.message);
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  const payOnline = async () => {
    if (!pending) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await payBooking({
        bookingType: "seat",
        bookingId: pending.bookingId,
        name: pending.student?.name,
        phone: pending.student?.phone,
        onSuccess: async (result) => {
          setMessage(
            result.status === "refund_required"
              ? "Payment was received but this seat became unavailable. Please arrange a refund."
              : "Payment successful. Seat booking confirmed.",
          );
          setPending(null);
          await load();
        },
        onFailure: (e) =>
          setError(
            e.message ||
              "Payment could not be completed. The seat stays locked and unpaid.",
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
      const result = await api("/payments/cash", {
        method: "POST",
        body: JSON.stringify({
          bookingType: "seat",
          bookingId: pending.bookingId,
          amount: pending.amount,
          note: "Cash received; awaiting admin verification.",
        }),
      });
      setMessage(
        result.message ||
          "Cash payment submitted for verification. The seat stays locked while it waits for approval.",
      );
      setPending(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const groups = useMemo(() => {
    const grouped = new Map();
    for (const seat of seats) {
      const name = seat.lab_name || "Library";
      if (!grouped.has(name)) grouped.set(name, []);
      grouped.get(name).push(seat);
    }
    return [...grouped.entries()];
  }, [seats]);

  return (
    <div className="min-h-screen bg-[#faf5e8] p-4 text-[#2e1c0a] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Seats</h1>
          <p className="mt-1 text-[#7d6a50]">
            Manage seat availability, shifts and payment-confirmed bookings.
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
        <div className="mb-4 flex items-center gap-2">
          <CalendarDays size={18} />
          <h2 className="font-bold">Create seat booking</h2>
        </div>
        <form
          onSubmit={createBooking}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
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
            Seat
            <select
              required
              className={`${input} mt-1`}
              value={seatId}
              onChange={(e) => setSeatId(e.target.value)}
            >
              <option value="">Select seat</option>
              {seats.map((s) => (
                <option key={s.id} value={s.id} disabled={isLocked(s.id)}>
                  {s.seat_number} — {s.lab_name}
                  {isLocked(s.id) ? " (locked)" : ""}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-[#7d6a50]">
              {freeIds
                ? `${freeIds.size} of ${seats.length} seats free for these dates`
                : "Choose both dates to see which seats are free"}
            </span>
          </label>
          <label className="text-sm">
            Shift
            <select
              className={`${input} mt-1`}
              value={shift}
              onChange={(e) => setShift(e.target.value)}
            >
              <option>Morning</option>
              <option>Afternoon</option>
              <option>Full Day</option>
            </select>
          </label>
          <label className="text-sm">
            Start date
            <input
              required
              type="date"
              min={today()}
              className={`${input} mt-1`}
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setDate(e.target.value);
              }}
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
          <div className="sm:col-span-2 lg:col-span-3">
            {seatConflicts && (
              <p className="mb-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-800">
                Seat {selectedSeat.seat_number} is locked for this shift during
                these dates. Choose another seat or shift.
              </p>
            )}
            <button
              disabled={
                busy ||
                !selectedStudent ||
                !selectedSeat ||
                !endDate ||
                Number(amount) <= 0 ||
                endDate < startDate ||
                seatConflicts
              }
              className="rounded-lg bg-[#9a6a08] px-5 py-2.5 font-semibold text-white disabled:opacity-50"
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
                {pending.student?.name} · Seat {pending.seat?.seat_number} ·{" "}
                {pending.shift} · {money(pending.amount)}. The seat is locked;
                payment is pending.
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
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold">Seat availability</h2>
            <p className="text-sm text-[#7d6a50]">
              Seats taken by memberships and confirmed bookings on the selected
              date.
            </p>
          </div>
          <label className="text-sm">
            View date
            <input
              type="date"
              className={`${input} mt-1`}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
        </div>
        {groups.map(([lab, list]) => (
          <div key={lab} className="mb-5 last:mb-0">
            <h3 className="mb-2 text-sm font-bold text-[#7d6a50]">{lab}</h3>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9">
              {list.map((s) => {
                const activeBookings = bookedForSeat.get(Number(s.id)) || [];
                const holds = activeBookings.filter((b) =>
                  overlaps(b.shift, shift),
                );
                const occupied = holds.length > 0;
                const unpaid = holds.some((b) => b.status !== "confirmed");
                return (
                  <div
                    key={s.id}
                    className={`rounded-xl border p-3 text-center ${occupied ? "border-[#d9b440] bg-[#f0d27a]" : "border-[#b9cf7e] bg-[#e6efc9]"}`}
                  >
                    <b>{s.seat_number}</b>
                    <p className="mt-1 text-[11px]">
                      {unpaid
                        ? "Locked, unpaid"
                        : occupied
                          ? "Booked"
                          : activeBookings.length
                            ? `Free (${activeBookings[0].shift} taken)`
                            : "Available"}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        {!seats.length && (
          <p className="py-8 text-center text-sm text-[#7d6a50]">
            No seats found in the database.
          </p>
        )}
      </section>

      <section className="mt-5 rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-5">
        <h2 className="font-bold">Locked seats for {date}</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="bg-[#f7efd8] text-[#7d6a50]">
              <tr>
                <th className="p-3">Seat</th>
                <th className="p-3">Student</th>
                <th className="p-3">Shift</th>
                <th className="p-3">From</th>
                <th className="p-3">To</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => (
                <tr
                  key={`${b.source}-${b.id}`}
                  className="border-b border-[#eadfc6]"
                >
                  <td className="p-3 font-semibold">
                    {seats.find((s) => Number(s.id) === Number(b.seat_id))
                      ?.seat_number || b.seat_id}
                  </td>
                  <td className="p-3">{b.student_name}</td>
                  <td className="p-3">{b.shift}</td>
                  <td className="p-3">{String(b.start_date).slice(0, 10)}</td>
                  <td className="p-3">{String(b.end_date).slice(0, 10)}</td>
                  <td className="p-3">
                    <span className="rounded-full bg-green-100 px-2 py-1 text-xs font-semibold text-green-800">
                      <CheckCircle2 className="mr-1 inline" size={12} />
                      {b.status === "confirmed" ? "Confirmed" : "Unpaid"}
                    </span>
                    {b.source === "booking" && b.status !== "confirmed" && (
                      <button
                        type="button"
                        onClick={() => cancelBooking(b)}
                        className="ml-2 text-xs font-semibold text-red-700 underline"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {!bookings.length && (
                <tr>
                  <td colSpan="6" className="p-6 text-center text-[#7d6a50]">
                    No seats are locked for this date.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
