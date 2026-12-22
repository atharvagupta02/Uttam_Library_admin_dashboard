import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock3, RefreshCw, Search, XCircle } from "lucide-react";
import { api } from "../services/api";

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
  refunded: "bg-slate-100 text-slate-700",
};
const label = (value) =>
  String(value || "—")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (m) => m.toUpperCase());

export default function Payments() {
  const [payments, setPayments] = useState([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [busyId, setBusyId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await api("/payments");
      setPayments(Array.isArray(rows) ? rows : []);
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

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return payments.filter((p) => {
      const matchesStatus = status === "All" || p.status === status;
      const text = [
        p.student_name,
        p.phone,
        p.method,
        p.booking_type,
        p.booking_id,
        p.resource_number,
        p.gateway_payment_id,
        p.gateway_order_id,
        p.note,
      ]
        .join(" ")
        .toLowerCase();
      return matchesStatus && (!term || text.includes(term));
    });
  }, [payments, query, status]);

  const paidTotal = payments
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const pending = payments.filter((p) => p.status === "pending_verification");

  const verify = async (paymentId, approve) => {
    setBusyId(paymentId);
    setError("");
    setMessage("");
    try {
      const result = await api("/payments/cash/verify", {
        method: "POST",
        body: JSON.stringify({ paymentId, approve }),
      });
      setMessage(
        approve
          ? result.message || "Cash payment verified and booking confirmed."
          : "Cash payment rejected. The booking remains unconfirmed and the resource is available.",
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
            Real payment history and cash-payment verification from the library
            database.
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

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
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
          <p className="text-sm text-[#7d6a50]">Cash awaiting verification</p>
          <p className="mt-1 text-2xl font-bold">{pending.length}</p>
          <p className="mt-1 text-xs text-[#7d6a50]">
            Bookings are not locked yet
          </p>
        </div>
      </div>

      <section className="mt-5 rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-4 sm:p-5">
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
            <option value="pending_verification">Pending verification</option>
            <option value="rejected">Rejected</option>
            <option value="failed">Failed</option>
            <option value="refund_required">Refund required</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-[#f7efd8] text-[#7d6a50]">
              <tr>
                <th className="p-3">Payment</th>
                <th className="p-3">Student</th>
                <th className="p-3">Booking</th>
                <th className="p-3">Method</th>
                <th className="p-3">Amount</th>
                <th className="p-3">Date</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr
                  key={p.id}
                  className="border-b border-[#eadfc6] last:border-0"
                >
                  <td className="p-3">
                    <b>#{p.id}</b>
                    <small className="block text-xs text-[#7d6a50]">
                      {p.gateway_payment_id || p.gateway_order_id || "—"}
                    </small>
                  </td>
                  <td className="p-3">
                    <b>{p.student_name}</b>
                    <small className="block text-xs text-[#7d6a50]">
                      {p.phone}
                    </small>
                  </td>
                  <td className="p-3">
                    {label(p.booking_type)}
                    {p.resource_number ? ` · ${p.resource_number}` : ""}
                    <small className="block text-xs text-[#7d6a50]">
                      Booking #{p.booking_id || "—"}
                      {p.shift ? ` · ${p.shift}` : ""}
                    </small>
                  </td>
                  <td className="p-3">{p.method}</td>
                  <td className="p-3 font-semibold">{money(p.amount)}</td>
                  <td className="p-3">{dateText(p.paid_at || p.created_at)}</td>
                  <td className="p-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle[p.status] || "bg-slate-100 text-slate-700"}`}
                    >
                      {label(p.status)}
                    </span>
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan="7" className="p-8 text-center text-[#7d6a50]">
                    {loading
                      ? "Loading payment history…"
                      : "No payment records found."}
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
            <h2 className="font-bold">Cash payment verification</h2>
            <p className="mt-1 text-sm text-[#7d6a50]">
              Approve only after receiving and checking the cash.
            </p>
          </div>
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
            <Clock3 className="mr-1 inline" size={13} />
            {pending.length} pending
          </span>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-[#f7efd8] text-[#7d6a50]">
              <tr>
                <th className="p-3">Student</th>
                <th className="p-3">Booking</th>
                <th className="p-3">Amount</th>
                <th className="p-3">Received on</th>
                <th className="p-3">Note</th>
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
                    <small className="block text-xs text-[#7d6a50]">
                      Booking #{p.booking_id}
                    </small>
                  </td>
                  <td className="p-3 font-bold">{money(p.amount)}</td>
                  <td className="p-3">{dateText(p.created_at)}</td>
                  <td className="max-w-[180px] p-3">{p.note || "—"}</td>
                  <td className="p-3">
                    <div className="flex gap-2">
                      <button
                        disabled={busyId === p.id}
                        onClick={() => verify(p.id, true)}
                        className="flex items-center gap-1 rounded-lg bg-[#9a6a08] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        <CheckCircle2 size={14} />
                        Approve
                      </button>
                      <button
                        disabled={busyId === p.id}
                        onClick={() => verify(p.id, false)}
                        className="flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50"
                      >
                        <XCircle size={14} />
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!pending.length && (
                <tr>
                  <td colSpan="6" className="p-6 text-center text-[#7d6a50]">
                    No cash payments are waiting for verification.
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
