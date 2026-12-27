import { useEffect, useState } from "react";
import { api } from "../services/api";

const input =
  "w-full rounded-lg border border-[#eadfc6] bg-white px-3 py-2 text-sm outline-none focus:border-[#9a6a08]";

function StudentScan() {
  const token = new URLSearchParams(window.location.search).get("token") || "";
  const [phone, setPhone] = useState(
    () => localStorage.getItem("uttam_scan_phone") || "",
  );
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const mark = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api("/attendance/mark", {
        method: "POST",
        body: JSON.stringify({ phone, password, qrToken: token }),
      });
      localStorage.setItem("uttam_scan_phone", phone);
      setResult(r);
      setPassword("");
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mx-auto mt-10 max-w-md rounded-2xl border border-[#eadfc6] bg-[#fffdf7] p-6 text-[#2e1c0a] shadow-sm">
      <h1 className="text-2xl font-bold">Student attendance</h1>
      <p className="mt-1 text-sm text-[#7d6a50]">
        Enter your mobile number and portal password. First scan = Check-in,
        next scan = Check-out.
      </p>
      {!token ? (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          Invalid link. Please scan the QR code displayed at the library.
        </p>
      ) : result ? (
        <div
          className={`mt-5 rounded-xl p-5 text-center ${result.action === "check_in" ? "bg-[#e6efc9] text-[#3f5a10]" : "bg-[#fbf0cf] text-[#7a4b08]"}`}
        >
          <p className="text-lg font-bold">
            {result.action === "check_in" ? "Checked in ✔" : "Checked out ✔"}
          </p>
          <p className="mt-1">{result.student}</p>
          <p className="text-sm">
            {new Date().toLocaleTimeString("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
          <button
            type="button"
            onClick={() => setResult(null)}
            className="mt-3 text-sm underline"
          >
            Back
          </button>
        </div>
      ) : (
        <form onSubmit={mark} className="mt-5 space-y-3">
          <label className="block text-sm font-medium">
            Registered mobile number
            <input
              required
              className={`${input} mt-1`}
              inputMode="numeric"
              autoComplete="username"
              maxLength={10}
              value={phone}
              onChange={(e) =>
                setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
              }
              placeholder="10-digit mobile number"
            />
          </label>
          <label className="block text-sm font-medium">
            Portal password
            <input
              required
              type="password"
              className={`${input} mt-1`}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your student portal password"
            />
          </label>
          <button
            disabled={busy || phone.length !== 10 || !password}
            className="w-full rounded-lg bg-[#9a6a08] px-4 py-2.5 font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Please wait…" : "Mark attendance"}
          </button>
          <p className="text-xs text-[#7d6a50]">
            Forgot your password? Ask the library desk to reset it.
          </p>
        </form>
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
