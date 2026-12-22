import { useEffect, useState } from "react";
import { api } from "../services/api";

const input =
  "w-full rounded-lg border border-[#eadfc6] bg-white px-3 py-2 text-sm outline-none focus:border-[#9a6a08]";

function StudentScan() {
  const token = new URLSearchParams(window.location.search).get("token") || "";
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const send = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const r = await api("/attendance/otp", {
        method: "POST",
        body: JSON.stringify({ phone }),
      });
      setSent(true);
      setMessage(r.message);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const mark = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const r = await api("/attendance/mark", {
        method: "POST",
        body: JSON.stringify({ phone, otp, qrToken: token }),
      });
      setMessage(`${r.message} ${r.student}`);
      setOtp("");
      setSent(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mx-auto mt-10 max-w-md rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-6 text-[#2e1c0a] shadow-sm">
      <h1 className="text-2xl font-bold">Student attendance</h1>
      <p className="mt-1 text-sm text-[#7d6a50]">
        Enter your registered mobile number to mark check-in or check-out.
      </p>
      <label className="mt-5 block text-sm font-medium">
        Registered mobile number
        <input
          className={`${input} mt-1`}
          inputMode="numeric"
          maxLength={10}
          value={phone}
          onChange={(e) =>
            setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
          }
          placeholder="10-digit mobile number"
        />
      </label>
      {!sent ? (
        <button
          disabled={busy || phone.length !== 10}
          onClick={send}
          className="mt-3 w-full rounded-lg bg-[#9a6a08] px-4 py-2.5 font-semibold text-white disabled:opacity-50"
        >
          {busy ? "Sending OTP…" : "Send OTP"}
        </button>
      ) : (
        <form onSubmit={mark} className="mt-3 space-y-3">
          <label className="block text-sm font-medium">
            OTP
            <input
              required
              className={`${input} mt-1`}
              inputMode="numeric"
              value={otp}
              onChange={(e) =>
                setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="Enter OTP"
            />
          </label>
          <button
            disabled={busy || otp.length < 4}
            className="w-full rounded-lg bg-[#9a6a08] px-4 py-2.5 font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Verifying…" : "Verify and mark attendance"}
          </button>
        </form>
      )}
      {message && (
        <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">
          {message}
        </p>
      )}
      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export default function Attendance() {
  const scanning = window.location.pathname.endsWith("/scan");
  const [qr, setQr] = useState(null);
  const [records, setRecords] = useState([]);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState("");
  const load = async () => {
    try {
      const [q, r] = await Promise.all([
        api("/attendance/qr"),
        api(`/attendance/history?date=${date}`),
      ]);
      setQr(q);
      setRecords(r);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  };
  useEffect(() => {
    if (!scanning) load();
  }, [date]);
  if (scanning) return <StudentScan />;
  return (
    <div className="min-h-screen bg-[#faf5e8] p-4 text-[#2e1c0a] sm:p-7">
      <div>
        <h1 className="text-2xl font-bold">Student attendance</h1>
        <p className="mt-1 text-[#7d6a50]">
          Fixed QR code for library check-in and check-out.
        </p>
      </div>
      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error} — sign in from Admin Login if your session has expired.
        </p>
      )}
      <div className="mt-5 grid gap-4 lg:grid-cols-[340px_1fr]">
        <section className="rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-5">
          <h2 className="font-bold">Permanent library QR code</h2>
          <p className="mt-1 text-sm text-[#7d6a50]">
            Print this QR code and place it at the library entrance. The QR
            remains the same unless regenerated manually.
          </p>
          {qr && (
            <>
              <img
                src={qr.dataUrl}
                alt="Fixed Uttam Library attendance QR code"
                className="mx-auto mt-4 w-full max-w-[260px]"
              />
              <a
                href={qr.dataUrl}
                download="uttam-library-attendance-qr.png"
                className="mt-3 block rounded-lg bg-[#9a6a08] px-4 py-2 text-center text-sm font-semibold text-white"
              >
                Download QR code
              </a>
              <p className="mt-3 break-all text-xs text-[#7d6a50]">{qr.url}</p>
            </>
          )}
        </section>
        <section className="rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold">Attendance records</h2>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={input}
            />
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="bg-[#f7efd8] text-[#7d6a50]">
                <tr>
                  <th className="p-3">Student</th>
                  <th className="p-3">Mobile</th>
                  <th className="p-3">Check-in</th>
                  <th className="p-3">Check-out</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id} className="border-b border-[#eadfc6]">
                    <td className="p-3 font-medium">{r.student_name}</td>
                    <td className="p-3">{r.phone}</td>
                    <td className="p-3">
                      {r.check_in
                        ? new Date(r.check_in).toLocaleTimeString("en-IN")
                        : "—"}
                    </td>
                    <td className="p-3">
                      {r.check_out
                        ? new Date(r.check_out).toLocaleTimeString("en-IN")
                        : "Not checked out"}
                    </td>
                  </tr>
                ))}
                {!records.length && (
                  <tr>
                    <td colSpan="4" className="p-6 text-center text-[#7d6a50]">
                      No attendance records for this date.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
