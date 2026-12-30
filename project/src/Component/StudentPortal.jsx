import logo from "./photos/logo.PNG";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import NotificationBell from "./NotificationBell.jsx";
import { api, clearPortalToken } from "../services/api";
import {
  BookOpen,
  CalendarDays,
  CreditCard,
  LogOut,
  MapPin,
  ReceiptText,
  UserRound,
  Clock3,
  Download,
  LayoutDashboard,
  History,
  CircleUserRound,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  Menu,
  X,
  Armchair,
  ShieldCheck,
} from "lucide-react";

const visitTime = (v) => {
  const m = String(v || "").match(/^(\d{1,2}):(\d{2})/);
  if (!m) return "";
  const h = +m[1];
  return `${h % 12 || 12}:${m[2]} ${h >= 12 ? "PM" : "AM"}`;
};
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
const panel =
  "rounded-2xl border border-[#e8dcc0] bg-[#fffdf7] p-5 shadow-[0_5px_22px_rgba(74,52,18,.045)]";

export default function StudentPortal() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [mobileNav, setMobileNav] = useState(false);
  const [section, setSection] = useState("overview");
  const navigate = useNavigate();
  useEffect(() => {
    let alive = true;
    api("/portal/student/dashboard")
      .then((result) => {
        if (alive) setData(result);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);
  const current = useMemo(() => {
    const list = data?.memberships || [];
    const now = new Date().toISOString().slice(0, 10);
    return (
      list.find(
        (m) => m.status === "active" && String(m.end_date).slice(0, 10) >= now,
      ) ||
      list[0] ||
      null
    );
  }, [data]);
  const expired =
    current?.end_date &&
    new Date(`${String(current.end_date).slice(0, 10)}T23:59:59`) < new Date();
  const nav = [
    ["overview", "Overview", LayoutDashboard],
    ["profile", "My profile", UserRound],
    ["membership", "Membership", BookOpen],
    ["attendance", "Attendance", CalendarDays],
    ["payments", "Payments & receipts", CreditCard],
  ];
  function signOut() {
    clearPortalToken();
    navigate("/student-login", { replace: true });
  }
  function receipt(p) {
    const w = window.open("", "_blank", "width=720,height=800");
    if (!w) {
      setError("Allow pop-ups in your browser to print a receipt.");
      return;
    }
    const escapeHtml = (value) =>
      String(value ?? "").replace(
        /[&<>"']/g,
        (c) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[c],
      );
    w.document.write(
      `<html><head><title>Uttam Library Receipt</title><style>body{font-family:Arial;padding:40px;color:#302719}.card{border:1px solid #e8dcc0;border-radius:18px;padding:28px}.muted{color:#806c4d}h1{color:#936408}hr{border:0;border-top:1px solid #e8dcc0;margin:24px 0}</style></head><body><div class="card"><h1>Uttam Library</h1><p class="muted">PAYMENT RECEIPT</p><hr/><h2>${escapeHtml(data.student.name)}</h2><p>Mobile: ${escapeHtml(data.student.phone)}</p><p>Receipt: UL-${String(p.id).padStart(6, "0")}</p><p>Date: ${escapeHtml(date(p.paid_at || p.created_at))}</p><hr/><p>Payment for: ${escapeHtml(p.booking_type)}</p><p>Method: ${escapeHtml(p.method)}</p><h2>Amount paid: ${escapeHtml(money(p.amount))}</h2><p class="muted">This is a computer-generated receipt.</p></div><script>window.print()</script></body></html>`,
    );
    w.document.close();
  }
  const Stat = ({ label, value, Icon, note }) => (
    <div className={panel}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-[#806c4d]">{label}</span>
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f7efd8] text-[#936408]">
          <Icon size={19} />
        </span>
      </div>
      <p className="mt-4 text-xl font-bold">{value}</p>
      {note && <p className="mt-1 text-xs text-[#8a7654]">{note}</p>}
    </div>
  );
  if (loading)
    return (
      <div className="grid min-h-screen place-items-center bg-[#faf8f2] text-[#806c4d]">
        <div className="flex items-center gap-2 text-sm">
          <LoaderCircle size={18} className="animate-spin" /> Loading your
          library account…
        </div>
      </div>
    );
  if (error && !data)
    return (
      <div className="grid min-h-screen place-items-center bg-[#faf8f2] p-6">
        <div className="max-w-md rounded-2xl border border-red-200 bg-[#fffdf7] p-7 text-center shadow-sm">
          <AlertCircle size={28} className="mx-auto text-red-600" />
          <p className="mt-3 font-semibold text-red-700">{error}</p>
          <button
            onClick={signOut}
            className="mt-5 rounded-xl bg-[#936408] px-4 py-2.5 text-sm font-semibold text-white"
          >
            Back to login
          </button>
        </div>
      </div>
    );
  if (!data) return null;
  const attendance = data.attendance || [],
    payments = data.payments || [],
    memberships = data.memberships || [];

  return (
    <div className="min-h-screen bg-[#faf8f2] text-[#302719]">
      {mobileNav && (
        <button
          aria-label="Close menu"
          onClick={() => setMobileNav(false)}
          className="fixed inset-0 z-40 bg-[#241707]/35 lg:hidden"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[268px] flex-col border-r border-[#e8dcc0] bg-[#fffdf7] shadow-sm transition-transform duration-300 ${mobileNav ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="flex h-[86px] items-center gap-3 border-b border-[#eee5d3] px-5">
          <img
            src={logo}
            alt="Uttam Library"
            className="h-11 w-11 shrink-0 rounded-full ring-2 ring-[#D6AC50]/40"
          />
          <div>
            <p className="text-[16px] font-bold text-[#704713]">
              Uttam Library
            </p>
            <p className="text-[10px] tracking-wide text-[#8b7355]">
              STUDENT PORTAL
            </p>
          </div>
          <button
            onClick={() => setMobileNav(false)}
            className="ml-auto rounded-lg p-2 text-[#806c4d] lg:hidden"
          >
            <X size={18} />
          </button>
        </div>
        <div className="border-b border-[#eee5d3] px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-[#ead9ac] text-[#704713]">
              <CircleUserRound size={21} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{data.student.name}</p>
              <p className="text-[11px] text-[#8b7355]">Student account</p>
            </div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-5">
          {nav.map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => {
                setSection(id);
                setMobileNav(false);
              }}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-semibold transition ${section === id ? "bg-[#f3e5bd] text-[#704713] shadow-sm" : "text-[#66533a] hover:bg-[#f8f3e8]"}`}
            >
              <Icon size={19} />
              {label}
              {section === id && (
                <span className="ml-auto h-2 w-2 rounded-full bg-[#b68a35]" />
              )}
            </button>
          ))}
        </nav>
        <div className="border-t border-[#eee5d3] p-4">
          <button
            onClick={signOut}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#806c4d] transition hover:bg-[#f8f3e8] hover:text-[#704713]"
          >
            <LogOut size={18} /> Sign out
          </button>
        </div>
      </aside>
      <div className="min-h-screen lg:pl-[268px]">
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-[#e8dcc0] bg-[#fffdf7]/95 px-4 shadow-[0_2px_12px_rgba(74,52,18,.035)] backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileNav(true)}
              className="rounded-xl border border-[#e8dcc0] bg-white p-2.5 text-[#705b3a] lg:hidden"
            >
              <Menu size={19} />
            </button>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#9a6a08]">
                Uttam Library
              </p>
              <h1 className="text-lg font-bold">
                {nav.find((n) => n[0] === section)?.[1] || "Student portal"}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-right sm:block">
              <span className="block text-xs font-semibold">
                {data.student.name}
              </span>
              <span className="block text-[10px] text-[#8b7355]">Student</span>
            </span>
            <NotificationBell />
            <button
              onClick={signOut}
              title="Sign out"
              className="hidden rounded-xl border border-[#e8dcc0] bg-white p-2.5 text-[#705b3a] sm:inline-flex"
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] px-4 py-6 md:px-8 md:py-8">
          {error && (
            <div className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle size={17} />
              {error}
            </div>
          )}
          {section === "overview" && (
            <>
              <section className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-r from-[#2e1c0a] to-[#68450d] p-7 text-white shadow-lg md:p-9">
                <div className="relative z-10 max-w-2xl">
                  <p className="text-xs font-bold uppercase tracking-[.18em] text-[#e6d2a5]">
                    Your personal library account
                  </p>
                  <h2 className="mt-3 text-2xl font-bold md:text-3xl">
                    Welcome, {data.student.name.split(" ")[0]}.
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-[#e6d9c1]">
                    Your membership, seat, attendance and payment information —
                    all in one place.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold">
                      <ShieldCheck size={14} />
                      {expired
                        ? "Membership expired"
                        : current
                          ? "Membership active"
                          : "No active membership"}
                    </span>
                    {current?.end_date && (
                      <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs">
                        Valid until {date(current.end_date)}
                      </span>
                    )}
                  </div>
                </div>
                <BookOpen
                  className="absolute -bottom-8 -right-3 h-48 w-48 text-white/10"
                  strokeWidth={1}
                />
              </section>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat
                  label="Membership plan"
                  value={current?.plan || "Not assigned"}
                  Icon={BookOpen}
                  note="Current membership"
                />
                <Stat
                  label="Assigned seat"
                  value={current?.seat_number || "Not assigned"}
                  Icon={Armchair}
                  note={current?.lab_name || "Seat allocation"}
                />
                <Stat
                  label="Membership expiry"
                  value={date(current?.end_date)}
                  Icon={CalendarDays}
                  note={
                    expired
                      ? "Please contact the library to renew"
                      : "Membership validity"
                  }
                />
                <Stat
                  label="Visits recorded"
                  value={attendance.length}
                  Icon={Clock3}
                  note="Recent attendance history"
                />
              </div>
              <div className="mt-6 grid gap-5 xl:grid-cols-2">
                <section className={panel}>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold">Recent attendance</h3>
                      <p className="mt-1 text-xs text-[#8a7654]">
                        Your latest library visits
                      </p>
                    </div>
                    <button
                      onClick={() => setSection("attendance")}
                      className="text-xs font-bold text-[#936408]"
                    >
                      View all
                    </button>
                  </div>
                  <div className="mt-3 divide-y divide-[#eee5d3]">
                    {attendance.slice(0, 4).map((a, i) => (
                      <div
                        key={`${a.attendance_date}-${i}`}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <div>
                          <p className="text-sm font-semibold">
                            {date(a.attendance_date)}
                          </p>
                          <p className="text-xs text-[#8a7654]">
                            Check-in{" "}
                            {String(a.check_in || "").slice(11, 16) || "—"}
                          </p>
                        </div>
                        <span className="rounded-full bg-[#f7efd8] px-2.5 py-1 text-[10px] font-bold text-[#8b610e]">
                          {a.check_out ? "Completed" : "In library"}
                        </span>
                      </div>
                    ))}
                    {!attendance.length && (
                      <p className="py-7 text-sm text-[#8a7654]">
                        No attendance records yet.
                      </p>
                    )}
                  </div>
                </section>
                <section className={panel}>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold">Recent payments</h3>
                      <p className="mt-1 text-xs text-[#8a7654]">
                        Your payment history and receipts
                      </p>
                    </div>
                    <button
                      onClick={() => setSection("payments")}
                      className="text-xs font-bold text-[#936408]"
                    >
                      View all
                    </button>
                  </div>
                  <div className="mt-3 divide-y divide-[#eee5d3]">
                    {payments.slice(0, 4).map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <div>
                          <p className="text-sm font-semibold">
                            {money(p.amount)}
                          </p>
                          <p className="text-xs text-[#8a7654]">
                            {date(p.paid_at || p.created_at)} · {p.method}
                          </p>
                        </div>
                        <span className="rounded-full bg-[#f7efd8] px-2.5 py-1 text-[10px] font-bold capitalize text-[#8b610e]">
                          {p.status}
                        </span>
                      </div>
                    ))}
                    {!payments.length && (
                      <p className="py-7 text-sm text-[#8a7654]">
                        No payment records yet.
                      </p>
                    )}
                  </div>
                </section>
              </div>
            </>
          )}
          {section === "profile" && (
            <section className={`${panel} max-w-3xl`}>
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#f7efd8] text-[#936408]">
                  <UserRound size={21} />
                </span>
                <div>
                  <h2 className="text-lg font-bold">Personal profile</h2>
                  <p className="text-xs text-[#8a7654]">
                    Your registered library details
                  </p>
                </div>
              </div>
              <dl className="mt-5 divide-y divide-[#eee5d3]">
                {[
                  ["Full name", data.student.name],
                  ["Mobile number", data.student.phone],
                  ["Address", data.student.address || "Not provided"],
                  ["Joined library", date(data.student.joined_on)],
                  [
                    "Assigned locker",
                    data.locker?.locker_number || "Not assigned",
                  ],
                  ["Locker location", data.locker?.location || "—"],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    className="flex flex-wrap justify-between gap-2 py-3 text-sm"
                  >
                    <dt className="text-[#806c4d]">{k}</dt>
                    <dd className="font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 rounded-xl bg-[#faf5e9] p-3 text-xs leading-5 text-[#806c4d]">
                To update your personal details, please contact the library
                staff.
              </p>
            </section>
          )}
          {section === "membership" && (
            <section className={panel}>
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#f7efd8] text-[#936408]">
                  <BookOpen size={21} />
                </span>
                <div>
                  <h2 className="text-lg font-bold">Membership history</h2>
                  <p className="text-xs text-[#8a7654]">
                    Current and previous membership periods
                  </p>
                </div>
              </div>
              <div className="mt-5 grid gap-3 md:grid-cols-2">
                {memberships.map((m) => (
                  <article
                    key={m.id}
                    className="rounded-xl border border-[#eee5d3] bg-white p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <b>{m.plan}</b>
                      <span className="rounded-full bg-[#f7efd8] px-2.5 py-1 text-[10px] font-bold capitalize text-[#8b610e]">
                        {m.status}
                      </span>
                    </div>
                    <p className="mt-3 text-sm font-bold">{money(m.fee)}</p>
                    <p className="mt-1 text-xs text-[#806c4d]">
                      {date(m.start_date)} – {date(m.end_date)}
                    </p>
                    {m.visit_from && m.visit_to && (
                      <p className="mt-1 text-xs text-[#806c4d]">
                        Your timing: {visitTime(m.visit_from)} –{" "}
                        {visitTime(m.visit_to)}
                      </p>
                    )}
                    <p className="mt-2 text-xs text-[#806c4d]">
                      Seat: {m.seat_number || "Not assigned"}
                      {m.lab_name ? ` · ${m.lab_name}` : ""}
                    </p>
                  </article>
                ))}
                {!memberships.length && (
                  <p className="py-10 text-sm text-[#806c4d]">
                    No membership records are available.
                  </p>
                )}
              </div>
            </section>
          )}
          {section === "attendance" && (
            <section className={panel}>
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#f7efd8] text-[#936408]">
                  <CalendarDays size={21} />
                </span>
                <div>
                  <h2 className="text-lg font-bold">Attendance history</h2>
                  <p className="text-xs text-[#8a7654]">
                    Your recent check-ins and check-outs
                  </p>
                </div>
              </div>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead className="bg-[#faf5e9] text-[10px] uppercase tracking-wide text-[#8a7654]">
                    <tr>
                      <th className="rounded-l-lg px-3 py-3">Date</th>
                      <th className="px-3 py-3">Check-in</th>
                      <th className="px-3 py-3">Check-out</th>
                      <th className="rounded-r-lg px-3 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attendance.map((a, i) => (
                      <tr
                        key={`${a.attendance_date}-${i}`}
                        className="border-b border-[#eee5d3]"
                      >
                        <td className="px-3 py-3 font-semibold">
                          {date(a.attendance_date)}
                        </td>
                        <td className="px-3 py-3">
                          {String(a.check_in || "").slice(11, 16) || "—"}
                        </td>
                        <td className="px-3 py-3">
                          {a.check_out
                            ? String(a.check_out).slice(11, 16)
                            : "—"}
                        </td>
                        <td className="px-3 py-3">
                          <span className="rounded-full bg-[#f7efd8] px-2 py-1 text-[10px] font-bold text-[#8b610e]">
                            {a.check_out ? "Completed" : "In library"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!attendance.length && (
                  <p className="py-10 text-center text-sm text-[#806c4d]">
                    No attendance records yet.
                  </p>
                )}
              </div>
            </section>
          )}
          {section === "payments" && (
            <section className={panel}>
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#f7efd8] text-[#936408]">
                  <CreditCard size={21} />
                </span>
                <div>
                  <h2 className="text-lg font-bold">
                    Payment history & receipts
                  </h2>
                  <p className="text-xs text-[#8a7654]">
                    Download or print receipts for completed payments
                  </p>
                </div>
              </div>
              <div className="mt-5 space-y-3">
                {payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#eee5d3] bg-white p-4"
                  >
                    <div>
                      <p className="font-bold">
                        {money(p.amount)}{" "}
                        <span className="ml-1 text-xs font-medium capitalize text-[#806c4d]">
                          · {p.booking_type}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-[#806c4d]">
                        {date(p.paid_at || p.created_at)} · {p.method} ·{" "}
                        <span className="capitalize">{p.status}</span>
                      </p>
                      <p className="mt-1 text-[10px] text-[#9a896c]">
                        Receipt UL-{String(p.id).padStart(6, "0")}
                      </p>
                    </div>
                    {p.status === "paid" && (
                      <button
                        onClick={() => receipt(p)}
                        className="inline-flex items-center gap-2 rounded-xl border border-[#e8dcc0] px-3 py-2 text-xs font-bold text-[#705b3a] transition hover:bg-[#faf5e9]"
                      >
                        <Download size={14} /> Print receipt
                      </button>
                    )}
                  </div>
                ))}
                {!payments.length && (
                  <p className="py-10 text-center text-sm text-[#806c4d]">
                    No payment records yet.
                  </p>
                )}
              </div>
            </section>
          )}
          <p className="mt-8 text-center text-xs text-[#9a896c]">
            For membership changes or account assistance, please contact the
            library staff.
          </p>
        </main>
      </div>
    </div>
  );
}
