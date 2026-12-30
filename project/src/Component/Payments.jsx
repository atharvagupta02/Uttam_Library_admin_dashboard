import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  CreditCard,
  RefreshCw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import {
  api,
  getAdminToken,
  payBooking,
  readTokenPayload,
} from "../services/api";

const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const dateText = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";
const statusStyle = {
  paid: "bg-green-100 text-green-800",
  pending_verification: "bg-amber-100 text-amber-800",
  rejected: "bg-red-100 text-red-800",
  failed: "bg-red-100 text-red-800",
  refund_required: "bg-orange-100 text-orange-800",
  pending_payment: "bg-amber-100 text-amber-800",
  payment_failed: "bg-red-100 text-red-800",
  refunded: "bg-slate-100 text-slate-700",
};
const label = (value) =>
  String(value || "—")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (m) => m.toUpperCase());
const methodLabel = (row) =>
  row?.method === "Other" && /bank transfer/i.test(row?.note || "")
    ? "Bank Transfer"
    : row?.method || "—";

export default function Payments() {
  const [payments, setPayments] = useState([]);
  const [pendingBookings, setPendingBookings] = useState([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [busyId, setBusyId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [recording, setRecording] = useState(false);
  const isAdmin = readTokenPayload(getAdminToken())?.role === "admin";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rows, bookings] = await Promise.all([
        api("/payments"),
        api("/pending-bookings"),
      ]);
      setPayments(Array.isArray(rows) ? rows : []);
      setPendingBookings(Array.isArray(bookings) ? bookings : []);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  // Dismissing a booking alert never deletes its database record. All unpaid
  // bookings remain joined to the payment register until they are resolved.
  const allRows = useMemo(() => {
    const paymentRows = payments.map((payment) => ({
      ...payment,
      recordType: "payment",
      rowKey: `payment-${payment.id}`,
    }));
    const unpaidRows = pendingBookings.map((booking) => ({
      ...booking,
      id: null,
      method: "Not paid",
      recordType: "unpaid_booking",
      rowKey: `booking-${booking.booking_type}-${booking.booking_id}`,
      paid_at: null,
    }));
    return [...paymentRows, ...unpaidRows].sort(
      (a, b) =>
        new Date(b.created_at || b.paid_at || 0).getTime() -
        new Date(a.created_at || a.paid_at || 0).getTime(),
    );
  }, [payments, pendingBookings]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return allRows.filter((row) => {
      const matchesStatus = status === "All" || row.status === status;
      const text = [
        row.student_name,
        row.phone,
        row.method,
        row.note,
        row.booking_type,
        row.booking_id,
        row.resource_number,
        row.gateway_payment_id,
        row.gateway_order_id,
      ]
        .join(" ")
        .toLowerCase();
      return matchesStatus && (!term || text.includes(term));
    });
  }, [allRows, query, status]);

  const paidTotal = payments
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const pending = payments.filter((p) => p.status === "pending_verification");

  const openRecordPayment = (booking) => {
    setSelectedBooking(booking);
    setPaymentMethod("Cash");
    setReferenceNumber("");
    setPaymentNote("");
    setError("");
    setMessage("");
  };

  const submitBookingPayment = async (event) => {
    event.preventDefault();
    if (!selectedBooking) return;
    setRecording(true);
    setError("");
    setMessage("");
    try {
      if (paymentMethod === "Razorpay") {
        const booking = selectedBooking;
        setSelectedBooking(null);
        setMessage(
          "Razorpay checkout has opened. The booking will be confirmed only after Razorpay verifies the payment.",
        );
        await payBooking({
          bookingType: booking.booking_type,
          bookingId: booking.booking_id,
          name: booking.student_name,
          phone: booking.phone,
          onSuccess: async () => {
            setMessage(
              "Razorpay payment verified. The booking is now confirmed.",
            );
            await load();
          },
          onFailure: async (paymentError) => {
            setError(
              paymentError?.message ||
                "Razorpay payment could not be completed.",
            );
            await load();
          },
        });
        return;
      }

      const apiMethod =
        paymentMethod === "Bank Transfer" ? "Other" : paymentMethod;
      const result = await api("/payments/manual", {
        method: "POST",
        body: JSON.stringify({
          bookingType: selectedBooking.booking_type,
          bookingId: selectedBooking.booking_id,
          amount: Number(selectedBooking.amount),
          method: apiMethod,
          referenceNumber,
          note: paymentNote,
        }),
      });
      // Admin needs no second approval: approve the entry straight away.
      // If that fails, it stays in the list with Approve / Reject buttons.
      setSelectedBooking(null);
      const done =
        isAdmin && result.status === "pending_verification"
          ? await api("/payments/manual/verify", {
              method: "POST",
              body: JSON.stringify({
                paymentId: result.paymentId,
                approve: true,
              }),
            }).catch(async (e) => {
              await load();
              throw e;
            })
          : result;
      setMessage(
        done.message || "Payment recorded and sent to Admin for verification.",
      );
      await load();
    } catch (e) {
      setError(e.message || "The payment could not be recorded.");
    } finally {
      setRecording(false);
    }
  };

  const verify = async (paymentId, approve) => {
    setBusyId(paymentId);
    setError("");
    setMessage("");
    try {
      const result = await api("/payments/manual/verify", {
        method: "POST",
        body: JSON.stringify({ paymentId, approve }),
      });
      setMessage(
        result.message ||
          (approve
            ? "Payment verified."
            : "Payment rejected. The booking remains unpaid."),
      );
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#faf5e8] p-4 text-[#2e1c0a] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Payments</h1>
          <p className="mt-1 text-[#7d6a50]">
            Payment history, unpaid memberships and unpaid bookings from the
            library database.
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

      <div className="mt-5 grid gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-4">
          <p className="text-sm text-[#7d6a50]">Total collected</p>
          <p className="mt-1 text-2xl font-bold">{money(paidTotal)}</p>
          <p className="mt-1 text-xs text-[#7d6a50]">Verified payments only</p>
        </div>
        <div className="rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-4">
          <p className="text-sm text-[#7d6a50]">Payment records</p>
          <p className="mt-1 text-2xl font-bold">{payments.length}</p>
          <p className="mt-1 text-xs text-[#7d6a50]">Retrieved from MySQL</p>
        </div>
        <div className="rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-4">
          <p className="text-sm text-[#7d6a50]">Outstanding bookings</p>
          <p className="mt-1 text-2xl font-bold">{pendingBookings.length}</p>
          <p className="mt-1 text-xs text-[#7d6a50]">
            Unpaid / failed / refund attention
          </p>
        </div>
        <div className="rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-4">
          <p className="text-sm text-[#7d6a50]">Awaiting Admin verification</p>
          <p className="mt-1 text-2xl font-bold">{pending.length}</p>
          <p className="mt-1 text-xs text-[#7d6a50]">
            Not counted as collected yet
          </p>
        </div>
      </div>

      <section className="mt-5 rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-4 sm:p-5">
        <div className="mb-4">
          <h2 className="font-bold">All payments & outstanding bookings</h2>
          <p className="mt-1 text-sm text-[#7d6a50]">
            Unpaid bookings stay here even after you dismiss the booking alert.
            Use Record Payment to add an offline payment for Admin approval, or
            open Razorpay checkout.
          </p>
        </div>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <label className="flex h-10 min-w-[220px] flex-1 items-center gap-2 rounded-lg border border-[#eadfc6] bg-white px-3 text-[#7d6a50]">
            <Search size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-transparent text-sm text-[#2e1c0a] outline-none"
              placeholder="Search student, receipt, booking or payment ID"
            />
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border border-[#eadfc6] bg-white px-3 py-2 text-sm"
          >
            <option value="All">All statuses</option>
            <option value="paid">Paid</option>
            <option value="pending_payment">Pending payment</option>
            <option value="pending_verification">Pending verification</option>
            <option value="payment_failed">Payment failed</option>
            <option value="refund_required">Refund required</option>
            <option value="rejected">Rejected</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1020px] text-left text-sm">
            <thead className="bg-[#f7efd8] text-[#7d6a50]">
              <tr>
                <th className="p-3">Payment / Booking</th>
                <th className="p-3">Student</th>
                <th className="p-3">Booking</th>
                <th className="p-3">Method</th>
                <th className="p-3">Amount</th>
                <th className="p-3">Date</th>
                <th className="p-3">Status</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr
                  key={row.rowKey}
                  className="border-b border-[#eadfc6] last:border-0"
                >
                  <td className="p-3">
                    {row.recordType === "unpaid_booking" ? (
                      <>
                        <b>Booking #{row.booking_id}</b>
                        <small className="block text-xs text-[#7d6a50]">
                          No successful payment yet
                        </small>
                      </>
                    ) : (
                      <>
                        <b>Payment #{row.id}</b>
                        <small className="block text-xs text-[#7d6a50]">
                          {row.gateway_payment_id ||
                            row.gateway_order_id ||
                            row.note ||
                            "—"}
                        </small>
                      </>
                    )}
                  </td>
                  <td className="p-3">
                    <b>{row.student_name}</b>
                    <small className="block text-xs text-[#7d6a50]">
                      {row.phone}
                    </small>
                  </td>
                  <td className="p-3">
                    {label(row.booking_type)}
                    {row.resource_number ? ` · ${row.resource_number}` : ""}
                    {row.shift ? ` · ${row.shift}` : ""}
                    {row.plan ? ` · ${row.plan}` : ""}
                    <small className="block text-xs text-[#7d6a50]">
                      Booking #{row.booking_id || "—"}
                    </small>
                  </td>
                  <td className="p-3">
                    {row.recordType === "unpaid_booking"
                      ? "Not paid"
                      : methodLabel(row)}
                  </td>
                  <td className="p-3 font-semibold">{money(row.amount)}</td>
                  <td className="p-3">
                    {dateText(row.paid_at || row.created_at)}
                  </td>
                  <td className="p-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle[row.status] || "bg-slate-100 text-slate-700"}`}
                    >
                      {label(row.status)}
                    </span>
                  </td>
                  <td className="p-3">
                    {row.recordType === "unpaid_booking" &&
                    row.status !== "refund_required" ? (
                      <button
                        onClick={() => openRecordPayment(row)}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#9a6a08] px-3 py-2 text-xs font-semibold text-white hover:bg-[#815706]"
                      >
                        <CreditCard size={14} /> Record Payment
                      </button>
                    ) : row.recordType === "unpaid_booking" ? (
                      <span className="text-xs font-medium text-orange-700">
                        Refund review needed
                      </span>
                    ) : row.status === "pending_verification" && isAdmin ? (
                      <div className="flex gap-2">
                        <button
                          disabled={busyId === row.id}
                          onClick={() => verify(row.id, true)}
                          className="rounded-lg bg-[#9a6a08] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          Approve
                        </button>
                        <button
                          disabled={busyId === row.id}
                          onClick={() => verify(row.id, false)}
                          className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    ) : row.status === "pending_verification" ? (
                      <span className="text-xs font-medium text-amber-800">
                        Awaiting Admin
                      </span>
                    ) : (
                      <span className="text-xs text-[#7d6a50]">—</span>
                    )}
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan="8" className="p-8 text-center text-[#7d6a50]">
                    {loading
                      ? "Loading payment and booking records…"
                      : "No payment or outstanding booking records match this search."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold">Offline payment verification</h2>
            <p className="mt-1 text-sm text-[#7d6a50]">
              Staff can record cash, UPI or bank transfers. Admin must check the
              money or transaction reference before approving.
            </p>
          </div>
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
            <Clock3 className="mr-1 inline" size={13} /> {pending.length}{" "}
            pending
          </span>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-[#f7efd8] text-[#7d6a50]">
              <tr>
                <th className="p-3">Student</th>
                <th className="p-3">Payment for</th>
                <th className="p-3">Method</th>
                <th className="p-3">Amount</th>
                <th className="p-3">Recorded</th>
                <th className="p-3">Reference / note</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {pending.map((p) => (
                <tr key={p.id} className="border-b border-[#eadfc6]">
                  <td className="p-3 font-semibold">
                    {p.student_name}
                    <small className="block text-xs font-normal text-[#7d6a50]">
                      {p.phone}
                    </small>
                  </td>
                  <td className="p-3">
                    {label(p.booking_type)} {p.resource_number || ""}
                    {p.booking_id ? (
                      <small className="block text-xs text-[#7d6a50]">
                        Booking #{p.booking_id}
                      </small>
                    ) : null}
                  </td>
                  <td className="p-3">{methodLabel(p)}</td>
                  <td className="p-3 font-bold">{money(p.amount)}</td>
                  <td className="p-3">{dateText(p.created_at)}</td>
                  <td className="max-w-[200px] p-3">{p.note || "—"}</td>
                  <td className="p-3">
                    {isAdmin ? (
                      <div className="flex gap-2">
                        <button
                          disabled={busyId === p.id}
                          onClick={() => verify(p.id, true)}
                          className="flex items-center gap-1 rounded-lg bg-[#9a6a08] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          <CheckCircle2 size={14} /> Approve
                        </button>
                        <button
                          disabled={busyId === p.id}
                          onClick={() => verify(p.id, false)}
                          className="flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50"
                        >
                          <XCircle size={14} /> Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-amber-800">
                        Awaiting Admin
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {!pending.length && (
                <tr>
                  <td colSpan="7" className="p-6 text-center text-[#7d6a50]">
                    No offline payments are waiting for verification.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedBooking && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="record-booking-payment-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="record-booking-payment-title"
                  className="text-lg font-bold"
                >
                  Record Booking Payment
                </h2>
                <p className="mt-1 text-sm text-[#7d6a50]">
                  Enter how the student paid.
                  {!isAdmin && " Offline payments need Admin verification."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="rounded-lg p-2 text-[#7d6a50] hover:bg-[#f7efd8]"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="mt-4 rounded-xl bg-[#f7efd8] p-4 text-sm">
              <div className="font-semibold">
                {selectedBooking.student_name}
              </div>
              <div className="mt-1 text-[#7d6a50]">{selectedBooking.phone}</div>
              <div className="mt-2">
                {label(selectedBooking.booking_type)} ·{" "}
                {selectedBooking.resource_number || "—"}
                {selectedBooking.shift ? ` · ${selectedBooking.shift}` : ""}
              </div>
              <div className="mt-2 text-lg font-bold">
                Amount due: {money(selectedBooking.amount)}
              </div>
            </div>
            <form onSubmit={submitBookingPayment} className="mt-4 space-y-3">
              <label className="block text-sm font-semibold text-[#705b3a]">
                Payment method
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-[#eadfc6] bg-white px-3 text-sm font-normal text-[#2e1c0a] outline-none focus:border-[#9a6a08]"
                >
                  <option value="Cash">Cash received</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Razorpay">Razorpay online payment</option>
                </select>
              </label>
              {paymentMethod !== "Cash" && paymentMethod !== "Razorpay" && (
                <label className="block text-sm font-semibold text-[#705b3a]">
                  Transaction / UTR reference
                  <input
                    required
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-[#eadfc6] bg-white px-3 text-sm font-normal text-[#2e1c0a] outline-none focus:border-[#9a6a08]"
                    placeholder="Enter transaction reference"
                  />
                </label>
              )}
              {paymentMethod === "Cash" && (
                <label className="block text-sm font-semibold text-[#705b3a]">
                  Note (optional)
                  <input
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-[#eadfc6] bg-white px-3 text-sm font-normal text-[#2e1c0a] outline-none focus:border-[#9a6a08]"
                    placeholder="Cash received by / additional note"
                  />
                </label>
              )}
              <p className="rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                {paymentMethod === "Razorpay"
                  ? "Razorpay will confirm the payment automatically after successful signature and capture verification."
                  : isAdmin
                    ? "Save only after you have received the money. It is marked Paid immediately."
                    : "This entry will remain Pending Verification. Admin must approve it before the payment is marked Paid and the membership or booking is activated."}
              </p>
              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedBooking(null)}
                  className="rounded-lg border border-[#eadfc6] px-4 py-2.5 text-sm font-semibold text-[#705b3a]"
                >
                  Cancel
                </button>
                <button
                  disabled={recording}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#9a6a08] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  <CreditCard size={15} />{" "}
                  {recording
                    ? "Saving…"
                    : paymentMethod === "Razorpay"
                      ? "Continue to Razorpay"
                      : isAdmin
                        ? "Mark as paid"
                        : "Save for Admin verification"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
