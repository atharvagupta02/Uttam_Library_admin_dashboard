import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import NotificationBell from "./NotificationBell.jsx";
import {
  api,
  clearPortalToken,
  getPortalToken,
  readTokenPayload,
} from "../services/api";
import SeatPicker from "./SeatPicker.jsx";
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  CreditCard,
  RefreshCw,
  LogOut,
  Search,
  UserPlus,
  CheckCircle2,
  KeyRound,
  Pencil,
  X,
  Menu,
  BookOpen,
  IndianRupee,
  Clock3,
  Armchair,
  ChevronRight,
  QrCode,
  ReceiptText,
  CircleUserRound,
  AlertCircle,
  LoaderCircle,
  Eye,
  EyeOff,
} from "lucide-react";

import logo from "./photos/logo.PNG";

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
  "h-11 w-full rounded-xl border border-[#e8dcc0] bg-white px-3 text-sm text-[#392b19] outline-none transition focus:border-[#9a6a08] focus:ring-4 focus:ring-[#e8c35a]/15";
const btn =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#936408] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#754b04] disabled:cursor-not-allowed disabled:opacity-50";
const softBtn =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#e8dcc0] bg-white px-3 py-2.5 text-sm font-semibold text-[#705b3a] transition hover:bg-[#faf5e9] disabled:opacity-50";
const panel =
  "rounded-2xl border border-[#e8dcc0] bg-[#fffdf7] p-5 shadow-[0_5px_22px_rgba(74,52,18,.045)]";

export default function StaffPortal() {
  const [tab, setTab] = useState("overview");
  const [stats, setStats] = useState(null);
  const [students, setStudents] = useState([]);
  const [seats, setSeats] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [payments, setPayments] = useState([]);
  const [pendingBookings, setPendingBookings] = useState([]);
  const [bookingPayment, setBookingPayment] = useState(null);
  const [bookingPayMethod, setBookingPayMethod] = useState("Cash");
  const [bookingPayReference, setBookingPayReference] = useState("");
  const [bookingPayNote, setBookingPayNote] = useState("");
  const [memberships, setMemberships] = useState([]);
  const [plans, setPlans] = useState([]);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [qr, setQr] = useState(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [searchReady, setSearchReady] = useState(false);
  const [editStudent, setEditStudent] = useState(null);
  const [accessStudent, setAccessStudent] = useState(null);
  const [accessPassword, setAccessPassword] = useState("");
  const [showAccessPassword, setShowAccessPassword] = useState(false);
  const [studentForm, setStudentForm] = useState({
    name: "",
    phone: "",
    address: "",
    plan: "Full Day",
    seatId: "",
    startDate: today(),
    endDate: "",
    fee: "",
    visitFrom: "",
    visitTo: "",
  });
  const [att, setAtt] = useState({ studentId: "", action: "check_in" });
  const [pay, setPay] = useState({
    studentId: "",
    amount: "",
    method: "Cash",
    bookingType: "membership",
    note: "",
  });
  const [renew, setRenew] = useState({
    studentId: "",
    plan: "Full Day",
    seatId: "",
    startDate: today(),
    endDate: "",
    fee: "",
  });
  const navigate = useNavigate();
  const staff = readTokenPayload(getPortalToken()) || {};

  async function load(showLoader = false) {
    if (showLoader) setLoading(true);
    const jobs = await Promise.allSettled([
      api("/portal/staff/dashboard"),
      api("/students"),
      api("/seats"),
      api("/memberships"),
      api("/payments"),
      api("/attendance/history"),
      api("/membership-plans"),
      api("/pending-bookings"),
    ]);
    const [d, s, st, m, p, a, pl, pb] = jobs;
    if (d.status === "fulfilled") setStats(d.value);
    if (s.status === "fulfilled")
      setStudents(Array.isArray(s.value) ? s.value : []);
    if (st.status === "fulfilled") setSeats(st.value.seats || []);
    if (m.status === "fulfilled")
      setMemberships(Array.isArray(m.value) ? m.value : []);
    if (p.status === "fulfilled")
      setPayments(Array.isArray(p.value) ? p.value : []);
    if (pb.status === "fulfilled")
      setPendingBookings(Array.isArray(pb.value) ? pb.value : []);
    if (a.status === "fulfilled")
      setAttendance(Array.isArray(a.value) ? a.value : []);
    if (pl.status === "fulfilled") {
      setPlans(Array.isArray(pl.value) ? pl.value : []);
      setStudentForm((v) => ({
        ...v,
        fee:
          v.fee || String(pl.value.find((x) => x.plan === v.plan)?.fee ?? ""),
      }));
      setRenew((v) => ({
        ...v,
        fee:
          v.fee || String(pl.value.find((x) => x.plan === v.plan)?.fee ?? ""),
      }));
    }
    const failed = jobs.find((x) => x.status === "rejected");
    if (failed)
      setError(
        failed.reason?.message ||
          "Some dashboard information could not be loaded. Available sections remain usable.",
      );
    else setError("");
    setLoading(false);
  }
  useEffect(() => {
    load(true);
  }, []);

  const filtered = useMemo(
    () =>
      students.filter((s) =>
        `${s.name || ""} ${s.phone || ""}`
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      ),
    [students, query],
  );
  const nav = [
    ["overview", "Overview", LayoutDashboard],
    ["students", "Students", Users],
    ["attendance", "Attendance", CalendarCheck],
    ["payments", "Payments", CreditCard],
    ["memberships", "Renewals", RefreshCw],
  ];
  const currentTitle = nav.find((n) => n[0] === tab)?.[1] || "Overview";

  async function act(fn) {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await fn();
      setMessage(result?.message || "Changes saved successfully.");
      await load(false);
      return result;
    } catch (e) {
      setError(e.message || "The action could not be completed.");
    } finally {
      setSaving(false);
    }
  }
  async function createStudent(e) {
    e.preventDefault();
    await act(async () => {
      const r = await api("/students", {
        method: "POST",
        body: JSON.stringify({
          ...studentForm,
          joined: studentForm.startDate,
          fee: Number(studentForm.fee || 0),
          seatId: studentForm.seatId || null,
        }),
      });
      setStudentForm({
        name: "",
        phone: "",
        address: "",
        plan: "Full Day",
        seatId: "",
        startDate: today(),
        endDate: "",
        fee: String(plans.find((x) => x.plan === "Full Day")?.fee ?? ""),
        visitFrom: "",
        visitTo: "",
      });
      return r;
    });
  }
  async function saveStudent(e) {
    e.preventDefault();
    if (!editStudent) return;
    await act(async () => {
      const r = await api(`/students/${editStudent.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: editStudent.name.trim(),
          phone: editStudent.phone.trim(),
          address: editStudent.address,
        }),
      });
      setEditStudent(null);
      return r;
    });
  }
  async function setAccess(e) {
    e.preventDefault();
    if (!accessStudent || accessPassword.length < 8) {
      setError("Enter a portal password with at least 8 characters.");
      return;
    }
    const result = await act(() =>
      api(`/portal/students/${accessStudent.id}/access`, {
        method: "POST",
        body: JSON.stringify({ password: accessPassword }),
      }),
    );
    if (result) {
      setAccessStudent(null);
      setAccessPassword("");
      setShowAccessPassword(false);
    }
  }
  async function showQr() {
    await act(async () => {
      const result = await api("/attendance/qr");
      setQr(result.dataUrl);
      return { message: "Attendance QR code is ready." };
    });
  }
  async function mark(e) {
    e.preventDefault();
    await act(() =>
      api("/portal/attendance/manual", {
        method: "POST",
        body: JSON.stringify(att),
      }),
    );
  }
  async function record(e) {
    e.preventDefault();
    await act(() =>
      api("/portal/payments/record", {
        method: "POST",
        body: JSON.stringify({ ...pay, amount: Number(pay.amount) }),
      }),
    );
  }
  async function recordBookingPayment(e) {
    e.preventDefault();
    if (!bookingPayment) return;
    const apiMethod =
      bookingPayMethod === "Bank Transfer" ? "Other" : bookingPayMethod;
    const result = await act(() =>
      api("/payments/manual", {
        method: "POST",
        body: JSON.stringify({
          bookingType: bookingPayment.booking_type,
          bookingId: bookingPayment.booking_id,
          amount: Number(bookingPayment.amount),
          method: apiMethod,
          referenceNumber: bookingPayReference,
          note: bookingPayNote,
        }),
      }),
    );
    if (result) setBookingPayment(null);
  }
  async function renewMembership(e) {
    e.preventDefault();
    await act(() =>
      api("/portal/memberships/renew", {
        method: "POST",
        body: JSON.stringify({
          ...renew,
          fee: Number(renew.fee),
          seatId: renew.seatId || null,
        }),
      }),
    );
  }
  function printReceipt(p) {
    const w = window.open("", "_blank", "width=720,height=800");
    if (!w) {
      setError("Allow pop-ups to print the receipt.");
      return;
    }
    const receipt = `UL-${String(p.id).padStart(6, "0")}`;
    w.document.write(
      `<html><head><title>${receipt}</title><style>body{font-family:Arial;padding:40px;color:#302719}.card{border:1px solid #e8dcc0;border-radius:18px;padding:28px}h1{color:#936408}small{color:#806c4d}</style></head><body><div class="card"><h1>Uttam Library</h1><small>PAYMENT RECEIPT</small><hr/><h2>${p.student_name || "Student"}</h2><p>Mobile: ${p.phone || "—"}</p><p>Receipt: ${receipt}</p><p>Date: ${date(p.paid_at || p.created_at)}</p><p>Payment for: ${p.booking_type}</p><p>Method: ${p.method}</p><h2>Amount paid: ${money(p.amount)}</h2><small>Computer-generated receipt.</small></div><script>window.print()</script></body></html>`,
    );
    w.document.close();
  }
  function signOut() {
    clearPortalToken();
    navigate("/staff-login", { replace: true });
  }
  const Stat = ({ label, value, Icon, hint }) => (
    <div className={panel}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-[#806c4d]">{label}</p>
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f7efd8] text-[#936408]">
          <Icon size={19} />
        </span>
      </div>
      <p className="mt-4 text-2xl font-bold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-xs text-[#9a896c]">{hint}</p>}
    </div>
  );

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
              LIBRARY MANAGEMENT
            </p>
          </div>
          <button
            onClick={() => setMobileNav(false)}
            className="ml-auto rounded-lg p-2 text-[#806c4d] lg:hidden"
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-5 pb-2 pt-6">
          <p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#a18b69]">
            Staff workspace
          </p>
          <p className="mt-1 text-xs text-[#8b7355]">
            Manage daily library operations
          </p>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {nav.map(([id, label, Icon]) => (
            <div key={id} className="space-y-1">
              <button
                onClick={() => {
                  setTab(id);
                  setMobileNav(false);
                }}
                className={`group flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-semibold transition ${tab === id ? "bg-[#f3e5bd] text-[#704713] shadow-sm" : "text-[#66533a] hover:bg-[#f8f3e8]"}`}
              >
                <Icon size={19} />
                <span>{label}</span>
                {tab === id && (
                  <span className="ml-auto h-2 w-2 rounded-full bg-[#b68a35]" />
                )}
              </button>
              {id === "overview" && (
                <button
                  onClick={() => navigate("/membership-plans")}
                  className="group flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-semibold text-[#66533a] transition hover:bg-[#f8f3e8]"
                >
                  <ReceiptText size={19} />
                  <span>Membership Plans</span>
                </button>
              )}
            </div>
          ))}
        </nav>
        <div className="border-t border-[#eee5d3] p-4">
          <div className="mb-3 flex items-center gap-3 rounded-xl bg-[#faf5e9] p-3">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-[#ead9ac] text-[#704713]">
              <CircleUserRound size={21} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">
                {staff.name || "Staff member"}
              </p>
              <p className="truncate text-[11px] text-[#8b7355]">
                {staff.username || "Staff account"}
              </p>
            </div>
          </div>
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
                Staff workspace
              </p>
              <h1 className="text-lg font-bold">{currentTitle}</h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-right sm:block">
              <span className="block text-xs font-semibold">
                {staff.name || "Staff"}
              </span>
              <span className="block text-[10px] text-[#8b7355]">
                Library staff
              </span>
            </span>
            <NotificationBell />
            <button
              onClick={signOut}
              title="Sign out"
              className="hidden rounded-xl border border-[#e8dcc0] bg-white p-2.5 text-[#705b3a] transition hover:bg-[#faf5e9] sm:inline-flex"
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-[1500px] px-4 py-6 md:px-8 md:py-8">
          {message && (
            <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              <CheckCircle2 size={17} />
              {message}
              <button onClick={() => setMessage("")} className="ml-auto">
                <X size={15} />
              </button>
            </div>
          )}
          {error && (
            <div className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle size={17} className="mt-0.5 shrink-0" />
              <span>{error}</span>
              <button onClick={() => setError("")} className="ml-auto">
                <X size={15} />
              </button>
            </div>
          )}
          {loading && (
            <div className="mb-4 flex items-center gap-2 text-xs text-[#8b7355]">
              <LoaderCircle size={15} className="animate-spin" /> Loading
              dashboard data…
            </div>
          )}

          {tab === "overview" && (
            <>
              <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-sm text-[#8a7654]">
                    {new Date().toLocaleDateString("en-IN", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </p>
                  <h2 className="mt-1 text-2xl font-bold tracking-tight">
                    Good day, {String(staff.name || "Team").split(" ")[0]}.
                  </h2>
                  <p className="mt-1 text-sm text-[#8a7654]">
                    Here’s your library operations at a glance.
                  </p>
                </div>
                <button onClick={() => load(true)} className={softBtn}>
                  <RefreshCw size={15} /> Refresh data
                </button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat
                  label="Active students"
                  value={stats?.students?.active ?? "—"}
                  Icon={Users}
                  hint={`${stats?.students?.total ?? students.length} registered records`}
                />
                <Stat
                  label="Today's attendance"
                  value={stats?.todayAttendance?.total ?? "—"}
                  Icon={CalendarCheck}
                  hint="Check-ins recorded today"
                />
                <Stat
                  label="Pending payments"
                  value={stats?.pendingPayments?.total ?? "—"}
                  Icon={CreditCard}
                  hint="Awaiting verification"
                />
                <Stat
                  label="Collected today"
                  value={money(stats?.incomeToday?.total)}
                  Icon={IndianRupee}
                  hint="Successful payments"
                />
              </div>
              <div className="mt-6 grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
                <section className={panel}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold">Quick actions</h3>
                      <p className="mt-1 text-xs text-[#8a7654]">
                        Jump directly into a common task.
                      </p>
                    </div>
                    <span className="rounded-xl bg-[#f7efd8] p-2 text-[#936408]">
                      <ChevronRight size={18} />
                    </span>
                  </div>
                  <div className="mt-5 grid gap-3 sm:grid-cols-3">
                    <button
                      onClick={() => setTab("students")}
                      className="rounded-xl border border-[#eee5d3] bg-white p-4 text-left transition hover:border-[#d8bd7e] hover:bg-[#fffaf0]"
                    >
                      <UserPlus className="text-[#936408]" size={20} />
                      <p className="mt-3 text-sm font-bold">Register student</p>
                      <p className="mt-1 text-xs text-[#8a7654]">
                        Add a student and membership
                      </p>
                    </button>
                    <button
                      onClick={() => setTab("attendance")}
                      className="rounded-xl border border-[#eee5d3] bg-white p-4 text-left transition hover:border-[#d8bd7e] hover:bg-[#fffaf0]"
                    >
                      <CalendarCheck className="text-[#936408]" size={20} />
                      <p className="mt-3 text-sm font-bold">Mark attendance</p>
                      <p className="mt-1 text-xs text-[#8a7654]">
                        Check in or check out
                      </p>
                    </button>
                    <button
                      onClick={() => setTab("payments")}
                      className="rounded-xl border border-[#eee5d3] bg-white p-4 text-left transition hover:border-[#d8bd7e] hover:bg-[#fffaf0]"
                    >
                      <CreditCard className="text-[#936408]" size={20} />
                      <p className="mt-3 text-sm font-bold">Record payment</p>
                      <p className="mt-1 text-xs text-[#8a7654]">
                        Create a payment receipt
                      </p>
                    </button>
                  </div>
                </section>
                <section className={panel}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold">Recent students</h3>
                    <button
                      onClick={() => setTab("students")}
                      className="text-xs font-bold text-[#936408]"
                    >
                      View directory
                    </button>
                  </div>
                  <div className="mt-3 divide-y divide-[#eee5d3]">
                    {students.slice(0, 5).map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {s.name}
                          </p>
                          <p className="text-xs text-[#8a7654]">{s.phone}</p>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#f7efd8] px-2.5 py-1 text-[10px] font-bold text-[#8b610e]">
                          {s.plan || "Student"}
                        </span>
                      </div>
                    ))}
                    {!students.length && (
                      <p className="py-7 text-center text-sm text-[#8a7654]">
                        No student records available.
                      </p>
                    )}
                  </div>
                </section>
              </div>
            </>
          )}

          {tab === "students" && (
            <div className="grid items-start gap-5 2xl:grid-cols-[390px_minmax(0,1fr)]">
              <section className={panel}>
                <div className="mb-5">
                  <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#9a6a08]">
                    New record
                  </p>
                  <h2 className="mt-1 text-lg font-bold">Register a student</h2>
                  <p className="mt-1 text-xs leading-5 text-[#8a7654]">
                    The student and first membership are saved to the shared
                    library database.
                  </p>
                </div>
                <form onSubmit={createStudent} className="space-y-3">
                  <label className="block text-xs font-semibold text-[#705b3a]">
                    Full name
                    <input
                      required
                      className={`${field} mt-1`}
                      value={studentForm.name}
                      onChange={(e) =>
                        setStudentForm((v) => ({ ...v, name: e.target.value }))
                      }
                      placeholder="Student full name"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#705b3a]">
                    Mobile number
                    <input
                      required
                      inputMode="numeric"
                      maxLength={10}
                      className={`${field} mt-1`}
                      value={studentForm.phone}
                      onChange={(e) =>
                        setStudentForm((v) => ({
                          ...v,
                          phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                        }))
                      }
                      placeholder="10-digit mobile number"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#705b3a]">
                    Address
                    <input
                      className={`${field} mt-1`}
                      value={studentForm.address}
                      onChange={(e) =>
                        setStudentForm((v) => ({
                          ...v,
                          address: e.target.value,
                        }))
                      }
                      placeholder="Optional address"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-semibold text-[#705b3a]">
                      Membership plan
                      <select
                        required
                        className={`${field} mt-1`}
                        value={studentForm.plan}
                        onChange={(e) =>
                          setStudentForm((v) => ({
                            ...v,
                            plan: e.target.value,
                            fee: String(
                              plans.find((p) => p.plan === e.target.value)
                                ?.fee ?? v.fee,
                            ),
                          }))
                        }
                      >
                        {plans.map((x) => (
                          <option key={x.plan} value={x.plan}>
                            {x.plan}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="col-span-2">
                      <SeatPicker
                        plan={studentForm.plan}
                        start={studentForm.startDate}
                        end={studentForm.endDate}
                        studentId={studentForm.studentId}
                        value={studentForm.seatId}
                        onChange={(seatId) =>
                          setStudentForm((v) => ({
                            ...v,
                            seatId: seatId || "",
                          }))
                        }
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-semibold text-[#705b3a]">
                      Coming time (optional)
                      <input
                        type="time"
                        min="07:00"
                        max="22:00"
                        className={`${field} mt-1`}
                        value={studentForm.visitFrom}
                        onChange={(e) =>
                          setStudentForm((v) => ({
                            ...v,
                            visitFrom: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label className="text-xs font-semibold text-[#705b3a]">
                      Leaving time (optional)
                      <input
                        type="time"
                        min="07:00"
                        max="22:00"
                        className={`${field} mt-1`}
                        value={studentForm.visitTo}
                        onChange={(e) =>
                          setStudentForm((v) => ({
                            ...v,
                            visitTo: e.target.value,
                          }))
                        }
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-semibold text-[#705b3a]">
                      Start date
                      <input
                        required
                        type="date"
                        className={`${field} mt-1`}
                        value={studentForm.startDate}
                        onChange={(e) =>
                          setStudentForm((v) => ({
                            ...v,
                            startDate: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label className="text-xs font-semibold text-[#705b3a]">
                      Expiry date
                      <input
                        required
                        min={studentForm.startDate}
                        type="date"
                        className={`${field} mt-1`}
                        value={studentForm.endDate}
                        onChange={(e) =>
                          setStudentForm((v) => ({
                            ...v,
                            endDate: e.target.value,
                          }))
                        }
                      />
                    </label>
                  </div>
                  <label className="block text-xs font-semibold text-[#705b3a]">
                    Membership fee (₹)
                    <input
                      required
                      min="0"
                      type="number"
                      className={`${field} mt-1`}
                      value={studentForm.fee}
                      onChange={(e) =>
                        setStudentForm((v) => ({ ...v, fee: e.target.value }))
                      }
                    />
                  </label>
                  <button disabled={saving} className={`${btn} w-full`}>
                    {saving ? (
                      <LoaderCircle size={16} className="animate-spin" />
                    ) : (
                      <UserPlus size={16} />
                    )}{" "}
                    Create student
                  </button>
                </form>
              </section>
              <section className={panel}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">Student directory</h2>
                    <p className="mt-1 text-xs text-[#8a7654]">
                      {students.length} records · shared live data
                    </p>
                  </div>
                  <div className="relative w-full sm:w-72">
                    <Search
                      size={16}
                      className="absolute left-3 top-3 text-[#9b896b]"
                    />
                    <input
                      type="search"
                      name="staff_directory_filter_2026"
                      autoComplete="new-password"
                      autoCorrect="off"
                      spellCheck={false}
                      data-lpignore="true"
                      data-1p-ignore="true"
                      readOnly={!searchReady}
                      onFocus={() => setSearchReady(true)}
                      className={`${field} pl-9`}
                      placeholder="Search by name or mobile"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>
                </div>
                <div className="mt-4 overflow-hidden rounded-xl border border-[#eee5d3]">
                  <div className="hidden grid-cols-[1.2fr_1fr_.7fr_.8fr_1fr] gap-3 bg-[#faf5e9] px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-[#8a7654] md:grid">
                    <span>Student</span>
                    <span>Membership</span>
                    <span>Seat</span>
                    <span>Expiry</span>
                    <span>Portal access</span>
                  </div>
                  <div className="divide-y divide-[#eee5d3]">
                    {filtered.map((s) => (
                      <div
                        key={s.id}
                        className="grid gap-3 px-4 py-4 md:grid-cols-[1.2fr_1fr_.7fr_.8fr_1fr] md:items-center"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">{s.name}</p>
                          <p className="mt-0.5 text-xs text-[#8a7654]">
                            {s.phone} · ID #{s.id}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold">
                            {s.plan || "No plan"}
                          </p>
                          <p className="text-[10px] text-[#8a7654]">
                            {Number(s.is_active) ? "Active" : "Inactive"}
                          </p>
                        </div>
                        <p className="text-xs text-[#705b3a]">
                          {s.seat_number
                            ? `Seat ${s.seat_number}`
                            : "Not assigned"}
                        </p>
                        <p className="text-xs text-[#705b3a]">
                          {date(s.end_date)}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold ${Number(s.portal_enabled) ? "bg-[#e6efc9] text-[#49631c]" : "bg-[#fff1d5] text-[#8b5a08]"}`}
                          >
                            {Number(s.portal_enabled)
                              ? "Portal enabled"
                              : "Not enabled"}
                          </span>
                          <button
                            onClick={() => {
                              setEditStudent({
                                id: s.id,
                                name: s.name || "",
                                phone: s.phone || "",
                                address: s.address || "",
                              });
                            }}
                            className={softBtn}
                          >
                            <Pencil size={14} /> Edit
                          </button>
                          <button
                            onClick={() => {
                              setAccessStudent({
                                id: s.id,
                                name: s.name,
                                phone: s.phone,
                                enabled: Number(s.portal_enabled) === 1,
                              });
                              setAccessPassword("");
                              setShowAccessPassword(false);
                            }}
                            disabled={saving || !Number(s.is_active)}
                            title="Set or reset the student's portal password"
                            className={btn}
                          >
                            <KeyRound size={14} />{" "}
                            {Number(s.portal_enabled)
                              ? "Reset password"
                              : "Set password"}
                          </button>
                        </div>
                      </div>
                    ))}
                    {!filtered.length && (
                      <div className="px-4 py-12 text-center">
                        <Users size={26} className="mx-auto text-[#c4b18b]" />
                        <p className="mt-2 text-sm font-semibold">
                          No students found
                        </p>
                        <p className="mt-1 text-xs text-[#8a7654]">
                          Try another name or mobile number.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            </div>
          )}

          {tab === "attendance" && (
            <div className="grid items-start gap-5 xl:grid-cols-2">
              <section className={panel}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">Attendance desk</h2>
                    <p className="mt-1 text-xs text-[#8a7654]">
                      Record a manual check-in or check-out.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={showQr}
                    disabled={saving}
                    className={softBtn}
                  >
                    <QrCode size={15} /> Generate QR
                  </button>
                </div>
                {qr && (
                  <div className="my-5 rounded-xl border border-[#eee5d3] bg-white p-4 text-center">
                    <img
                      src={qr}
                      alt="Library attendance QR code"
                      className="mx-auto h-44 w-44"
                    />
                    <p className="mt-2 text-xs text-[#806c4d]">
                      Students can scan this code to continue the attendance
                      flow.
                    </p>
                  </div>
                )}
                <form onSubmit={mark} className="mt-5 space-y-4">
                  <label className="block text-xs font-semibold text-[#705b3a]">
                    Select student
                    <select
                      required
                      className={`${field} mt-1`}
                      value={att.studentId}
                      onChange={(e) =>
                        setAtt((v) => ({ ...v, studentId: e.target.value }))
                      }
                    >
                      <option value="">Choose a student</option>
                      {students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} · {s.phone}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-[#705b3a]">
                    Attendance action
                    <select
                      className={`${field} mt-1`}
                      value={att.action}
                      onChange={(e) =>
                        setAtt((v) => ({ ...v, action: e.target.value }))
                      }
                    >
                      <option value="check_in">Check in</option>
                      <option value="check_out">Check out</option>
                    </select>
                  </label>
                  <button disabled={saving} className={btn}>
                    {saving ? (
                      <LoaderCircle size={16} className="animate-spin" />
                    ) : (
                      <CalendarCheck size={16} />
                    )}{" "}
                    Save attendance
                  </button>
                </form>
              </section>
              <section className={panel}>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold">Recent attendance</h2>
                    <p className="mt-1 text-xs text-[#8a7654]">
                      Latest recorded visits
                    </p>
                  </div>
                  <span className="rounded-lg bg-[#f7efd8] px-3 py-1.5 text-xs font-bold text-[#8b610e]">
                    {attendance.length} records
                  </span>
                </div>
                <div className="mt-4 divide-y divide-[#eee5d3]">
                  {attendance.slice(0, 18).map((a) => (
                    <div
                      key={
                        a.id ||
                        `${a.student_id}-${a.attendance_date}-${a.check_in}`
                      }
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#f7efd8] text-[#936408]">
                          <Clock3 size={17} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {a.student_name || "Student"}
                          </p>
                          <p className="text-xs text-[#8a7654]">
                            {date(a.attendance_date)}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-semibold">
                          {String(a.check_in || "").slice(11, 16) || "—"}
                        </p>
                        <p className="text-[10px] text-[#8a7654]">
                          {a.check_out
                            ? `Out ${String(a.check_out).slice(11, 16)}`
                            : "Currently in"}
                        </p>
                      </div>
                    </div>
                  ))}
                  {!attendance.length && (
                    <p className="py-10 text-center text-sm text-[#8a7654]">
                      No attendance records yet.
                    </p>
                  )}
                </div>
              </section>
            </div>
          )}

          {tab === "payments" && (
            <div className="space-y-5">
              <section className={panel}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">
                      Memberships and bookings awaiting payment
                    </h2>
                    <p className="mt-1 text-xs leading-5 text-[#8a7654]">
                      Record cash, UPI or bank transfer received from a student.
                      Every offline entry stays pending until Admin verifies it.
                    </p>
                  </div>
                  <span className="rounded-full bg-[#f7efd8] px-3 py-1 text-xs font-bold text-[#8b610e]">
                    {pendingBookings.length} unpaid
                  </span>
                </div>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-sm">
                    <thead className="bg-[#faf5e9] text-[10px] uppercase tracking-wide text-[#8a7654]">
                      <tr>
                        <th className="rounded-l-lg px-3 py-3">Student</th>
                        <th className="px-3 py-3">Booking</th>
                        <th className="px-3 py-3">Amount</th>
                        <th className="px-3 py-3">Period</th>
                        <th className="px-3 py-3">Status</th>
                        <th className="rounded-r-lg px-3 py-3">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendingBookings.map((booking) => (
                        <tr
                          key={`${booking.booking_type}-${booking.booking_id}`}
                          className="border-b border-[#eee5d3]"
                        >
                          <td className="px-3 py-3">
                            <p className="font-semibold">
                              {booking.student_name}
                            </p>
                            <p className="text-[10px] text-[#8a7654]">
                              {booking.phone}
                            </p>
                          </td>
                          <td className="px-3 py-3">
                            <span className="capitalize">
                              {booking.booking_type}
                            </span>{" "}
                            · {booking.resource_number || "—"}
                            {booking.shift ? (
                              <p className="text-[10px] text-[#8a7654]">
                                {booking.shift}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-3 py-3 font-semibold">
                            {money(booking.amount)}
                          </td>
                          <td className="px-3 py-3 text-xs">
                            {date(booking.start_date)} –{" "}
                            {date(booking.end_date)}
                          </td>
                          <td className="px-3 py-3">
                            <span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-800">
                              {booking.status === "payment_failed"
                                ? "Payment failed"
                                : booking.status === "refund_required"
                                  ? "Refund review"
                                  : "Pending payment"}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            {booking.status !== "refund_required" ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setBookingPayment(booking);
                                  setBookingPayMethod("Cash");
                                  setBookingPayReference("");
                                  setBookingPayNote("");
                                }}
                                className="rounded-lg bg-[#936408] px-3 py-2 text-xs font-semibold text-white"
                              >
                                Record payment
                              </button>
                            ) : (
                              <span className="text-xs text-orange-700">
                                Contact Admin
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {!pendingBookings.length && (
                        <tr>
                          <td
                            colSpan="6"
                            className="px-3 py-8 text-center text-sm text-[#8a7654]"
                          >
                            Nothing is awaiting payment.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
              <div className="grid items-start gap-5 2xl:grid-cols-[390px_minmax(0,1fr)]">
                <section className={panel}>
                  <h2 className="text-lg font-bold">Record a payment</h2>
                  <p className="mt-1 text-xs leading-5 text-[#8a7654]">
                    Offline payments are saved for Admin verification. They
                    appear as Paid only after Admin approves the entry.
                  </p>
                  <form onSubmit={record} className="mt-5 space-y-3">
                    <label className="block text-xs font-semibold text-[#705b3a]">
                      Student
                      <select
                        required
                        className={`${field} mt-1`}
                        value={pay.studentId}
                        onChange={(e) =>
                          setPay((v) => ({ ...v, studentId: e.target.value }))
                        }
                      >
                        <option value="">Choose student</option>
                        {students.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} · {s.phone}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-semibold text-[#705b3a]">
                      Amount (₹)
                      <input
                        required
                        min="1"
                        type="number"
                        className={`${field} mt-1`}
                        value={pay.amount}
                        onChange={(e) =>
                          setPay((v) => ({ ...v, amount: e.target.value }))
                        }
                        placeholder="Enter amount"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="text-xs font-semibold text-[#705b3a]">
                        Payment type
                        <select
                          className={`${field} mt-1`}
                          value={pay.bookingType}
                          onChange={(e) =>
                            setPay((v) => ({
                              ...v,
                              bookingType: e.target.value,
                            }))
                          }
                        >
                          {["membership", "registration", "other"].map((x) => (
                            <option key={x} value={x}>
                              {x[0].toUpperCase() + x.slice(1)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-xs font-semibold text-[#705b3a]">
                        Method
                        <select
                          className={`${field} mt-1`}
                          value={pay.method}
                          onChange={(e) =>
                            setPay((v) => ({ ...v, method: e.target.value }))
                          }
                        >
                          {[
                            { value: "Cash", label: "Cash" },
                            { value: "UPI", label: "UPI" },
                            { value: "Other", label: "Bank Transfer" },
                          ].map((x) => (
                            <option key={x.value} value={x.value}>
                              {x.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <label className="block text-xs font-semibold text-[#705b3a]">
                      Transaction reference / note
                      <input
                        required={pay.method !== "Cash"}
                        className={`${field} mt-1`}
                        value={pay.note}
                        onChange={(e) =>
                          setPay((v) => ({ ...v, note: e.target.value }))
                        }
                        placeholder={
                          pay.method === "Cash"
                            ? "Optional cash note"
                            : "Enter UPI transaction ID or bank reference"
                        }
                      />
                    </label>
                    <button disabled={saving} className={`${btn} w-full`}>
                      {saving ? (
                        <LoaderCircle size={16} className="animate-spin" />
                      ) : (
                        <CreditCard size={16} />
                      )}{" "}
                      Record payment
                    </button>
                  </form>
                </section>
                <section className={panel}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold">Payment history</h2>
                      <p className="mt-1 text-xs text-[#8a7654]">
                        Recent transactions and printable receipts
                      </p>
                    </div>
                    <span className="rounded-lg bg-[#f7efd8] px-3 py-1.5 text-xs font-bold text-[#8b610e]">
                      {payments.length} records
                    </span>
                  </div>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[620px] text-left text-sm">
                      <thead className="bg-[#faf5e9] text-[10px] uppercase tracking-wide text-[#8a7654]">
                        <tr>
                          <th className="rounded-l-lg px-3 py-3">Student</th>
                          <th className="px-3 py-3">Amount</th>
                          <th className="px-3 py-3">Method</th>
                          <th className="px-3 py-3">Status</th>
                          <th className="rounded-r-lg px-3 py-3">Receipt</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payments.slice(0, 40).map((p) => (
                          <tr key={p.id} className="border-b border-[#eee5d3]">
                            <td className="px-3 py-3">
                              <p className="font-semibold">{p.student_name}</p>
                              <p className="text-[10px] text-[#8a7654]">
                                {date(p.paid_at || p.created_at)}
                              </p>
                            </td>
                            <td className="px-3 py-3 font-semibold">
                              {money(p.amount)}
                            </td>
                            <td className="px-3 py-3 text-xs">{p.method}</td>
                            <td className="px-3 py-3">
                              <span className="rounded-full bg-[#f7efd8] px-2 py-1 text-[10px] font-bold capitalize text-[#8b610e]">
                                {p.status}
                              </span>
                            </td>
                            <td className="px-3 py-3">
                              {p.status === "paid" ? (
                                <button
                                  onClick={() => printReceipt(p)}
                                  className="inline-flex items-center gap-1 text-xs font-bold text-[#936408] hover:underline"
                                >
                                  <ReceiptText size={14} /> Print
                                </button>
                              ) : (
                                "—"
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!payments.length && (
                      <p className="py-10 text-center text-sm text-[#8a7654]">
                        No payment records yet.
                      </p>
                    )}
                  </div>
                </section>
              </div>
              {bookingPayment && (
                <div
                  className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="staff-booking-payment-title"
                >
                  <div className="w-full max-w-lg rounded-2xl border border-[#e8dcc0] bg-[#fffdf7] p-5 shadow-2xl">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2
                          id="staff-booking-payment-title"
                          className="text-lg font-bold"
                        >
                          Record booking payment
                        </h2>
                        <p className="mt-1 text-xs text-[#8a7654]">
                          Admin approval is required before the booking is
                          confirmed.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setBookingPayment(null)}
                        className="rounded-lg px-2 py-1 text-[#8a7654]"
                      >
                        ✕
                      </button>
                    </div>
                    <div className="mt-4 rounded-xl bg-[#f7efd8] p-3 text-sm">
                      <p className="font-semibold">
                        {bookingPayment.student_name} · {bookingPayment.phone}
                      </p>
                      <p className="mt-1">
                        <span className="capitalize">
                          {bookingPayment.booking_type}
                        </span>{" "}
                        · {bookingPayment.resource_number || "—"}
                      </p>
                      <p className="mt-1 text-lg font-bold">
                        {money(bookingPayment.amount)}
                      </p>
                    </div>
                    <form
                      onSubmit={recordBookingPayment}
                      className="mt-4 space-y-3"
                    >
                      <label className="block text-xs font-semibold text-[#705b3a]">
                        Payment method
                        <select
                          className={`${field} mt-1`}
                          value={bookingPayMethod}
                          onChange={(e) => setBookingPayMethod(e.target.value)}
                        >
                          <option value="Cash">Cash received</option>
                          <option value="UPI">UPI</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                        </select>
                      </label>
                      {bookingPayMethod !== "Cash" && (
                        <label className="block text-xs font-semibold text-[#705b3a]">
                          Transaction / UTR reference
                          <input
                            required
                            className={`${field} mt-1`}
                            value={bookingPayReference}
                            onChange={(e) =>
                              setBookingPayReference(e.target.value)
                            }
                            placeholder="Enter transaction reference"
                          />
                        </label>
                      )}
                      {bookingPayMethod === "Cash" && (
                        <label className="block text-xs font-semibold text-[#705b3a]">
                          Note (optional)
                          <input
                            className={`${field} mt-1`}
                            value={bookingPayNote}
                            onChange={(e) => setBookingPayNote(e.target.value)}
                            placeholder="Cash received by / note"
                          />
                        </label>
                      )}
                      <p className="rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                        The payment will be sent to Admin for verification. The
                        membership or booking is activated after approval.
                      </p>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setBookingPayment(null)}
                          className={softBtn}
                        >
                          Cancel
                        </button>
                        <button disabled={saving} className={btn}>
                          {saving ? "Saving…" : "Send for Admin approval"}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "memberships" && (
            <div className="grid items-start gap-5 2xl:grid-cols-[390px_minmax(0,1fr)]">
              <section className={panel}>
                <h2 className="text-lg font-bold">Renew membership</h2>
                <p className="mt-1 text-xs leading-5 text-[#8a7654]">
                  Add a new membership period while keeping the student's
                  previous history.
                </p>
                <form onSubmit={renewMembership} className="mt-5 space-y-3">
                  <label className="block text-xs font-semibold text-[#705b3a]">
                    Student
                    <select
                      required
                      className={`${field} mt-1`}
                      value={renew.studentId}
                      onChange={(e) =>
                        setRenew((v) => ({ ...v, studentId: e.target.value }))
                      }
                    >
                      <option value="">Choose student</option>
                      {students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} · {s.phone}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-[#705b3a]">
                    Plan
                    <select
                      required
                      className={`${field} mt-1`}
                      value={renew.plan}
                      onChange={(e) =>
                        setRenew((v) => ({
                          ...v,
                          plan: e.target.value,
                          fee: String(
                            plans.find((p) => p.plan === e.target.value)?.fee ??
                              v.fee,
                          ),
                        }))
                      }
                    >
                      {plans.map((x) => (
                        <option key={x.plan} value={x.plan}>
                          {x.plan}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div>
                    <SeatPicker
                      plan={renew.plan}
                      start={renew.startDate}
                      end={renew.endDate}
                      studentId={renew.studentId}
                      value={renew.seatId}
                      onChange={(seatId) =>
                        setRenew((v) => ({ ...v, seatId: seatId || "" }))
                      }
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-semibold text-[#705b3a]">
                      Start date
                      <input
                        required
                        type="date"
                        className={`${field} mt-1`}
                        value={renew.startDate}
                        onChange={(e) =>
                          setRenew((v) => ({ ...v, startDate: e.target.value }))
                        }
                      />
                    </label>
                    <label className="text-xs font-semibold text-[#705b3a]">
                      Expiry date
                      <input
                        required
                        min={renew.startDate}
                        type="date"
                        className={`${field} mt-1`}
                        value={renew.endDate}
                        onChange={(e) =>
                          setRenew((v) => ({ ...v, endDate: e.target.value }))
                        }
                      />
                    </label>
                  </div>
                  <label className="block text-xs font-semibold text-[#705b3a]">
                    Fee (₹)
                    <input
                      required
                      min="0"
                      type="number"
                      className={`${field} mt-1`}
                      value={renew.fee}
                      onChange={(e) =>
                        setRenew((v) => ({ ...v, fee: e.target.value }))
                      }
                    />
                  </label>
                  <button disabled={saving} className={`${btn} w-full`}>
                    {saving ? (
                      <LoaderCircle size={16} className="animate-spin" />
                    ) : (
                      <RefreshCw size={16} />
                    )}{" "}
                    Save renewal
                  </button>
                </form>
              </section>
              <section className={panel}>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">Membership history</h2>
                    <p className="mt-1 text-xs text-[#8a7654]">
                      Latest memberships across the library
                    </p>
                  </div>
                  <span className="rounded-lg bg-[#f7efd8] px-3 py-1.5 text-xs font-bold text-[#8b610e]">
                    {memberships.length} records
                  </span>
                </div>
                <div className="mt-4 divide-y divide-[#eee5d3]">
                  {memberships.slice(0, 50).map((m) => (
                    <div
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#f7efd8] text-[#936408]">
                          <Armchair size={18} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">
                            {m.student_name} · {m.plan}
                          </p>
                          <p className="text-xs text-[#8a7654]">
                            {date(m.start_date)} – {date(m.end_date)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold">{money(m.fee)}</p>
                        <p className="text-[10px] capitalize text-[#8a7654]">
                          {m.status}
                        </p>
                      </div>
                    </div>
                  ))}
                  {!memberships.length && (
                    <p className="py-10 text-center text-sm text-[#8a7654]">
                      No membership history available.
                    </p>
                  )}
                </div>
              </section>
            </div>
          )}
        </main>
      </div>

      {accessStudent && (
        <div
          className="fixed inset-0 z-[80] grid place-items-center bg-[#241707]/45 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setAccessStudent(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-access-title"
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[#e8dcc0] bg-[#fffdf7] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#eee5d3] px-5 py-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#9a6a08]">
                  Student portal
                </p>
                <h2
                  id="student-access-title"
                  className="mt-1 text-lg font-bold"
                >
                  {accessStudent.enabled
                    ? "Reset student password"
                    : "Enable student portal"}
                </h2>
                <p className="mt-1 text-xs text-[#806c4d]">
                  {accessStudent.name} · {accessStudent.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAccessStudent(null)}
                className="rounded-lg p-2 text-[#806c4d] hover:bg-[#f8f3e8]"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={setAccess} className="space-y-4 p-5">
              <div className="rounded-xl border border-[#eadbb8] bg-[#faf5e9] p-3 text-xs leading-5 text-[#705b3a]">
                The student signs in using the registered 10-digit mobile number
                and this password. Passwords are securely hashed before saving.
              </div>
              <label className="block text-xs font-semibold text-[#705b3a]">
                {accessStudent.enabled ? "New password" : "Create password"}
                <span className="mt-1 flex h-11 items-center gap-2 rounded-xl border border-[#e8dcc0] bg-white px-3 focus-within:border-[#9a6a08]">
                  <input
                    required
                    minLength={8}
                    autoComplete="new-password"
                    type={showAccessPassword ? "text" : "password"}
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                    placeholder="At least 8 characters"
                    value={accessPassword}
                    onChange={(e) => setAccessPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAccessPassword((v) => !v)}
                    className="rounded-md p-1 text-[#806c4d]"
                    aria-label={
                      showAccessPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showAccessPassword ? (
                      <EyeOff size={17} />
                    ) : (
                      <Eye size={17} />
                    )}
                  </button>
                </span>
              </label>
              <p className="text-[11px] text-[#8a7654]">
                Minimum 8 characters. Give the password to the student securely.
              </p>
              <div className="flex justify-end gap-2 border-t border-[#eee5d3] pt-4">
                <button
                  type="button"
                  onClick={() => setAccessStudent(null)}
                  className={softBtn}
                >
                  Cancel
                </button>
                <button
                  disabled={saving || accessPassword.length < 8}
                  className={btn}
                >
                  {saving ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <KeyRound size={16} />
                  )}
                  {saving
                    ? "Saving…"
                    : accessStudent.enabled
                      ? "Reset password"
                      : "Enable portal"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {editStudent && (
        <div
          className="fixed inset-0 z-[70] grid place-items-center bg-[#241707]/45 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditStudent(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-student-title"
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#e8dcc0] bg-[#fffdf7] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#eee5d3] px-5 py-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#9a6a08]">
                  Student directory
                </p>
                <h2 id="edit-student-title" className="mt-1 text-lg font-bold">
                  Edit student details
                </h2>
              </div>
              <button
                onClick={() => setEditStudent(null)}
                className="rounded-lg p-2 text-[#806c4d] hover:bg-[#f8f3e8]"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveStudent} className="space-y-4 p-5">
              <label className="block text-xs font-semibold text-[#705b3a]">
                Student name
                <input
                  required
                  autoFocus
                  className={`${field} mt-1`}
                  value={editStudent.name}
                  onChange={(e) =>
                    setEditStudent((v) => ({ ...v, name: e.target.value }))
                  }
                />
              </label>
              <label className="block text-xs font-semibold text-[#705b3a]">
                Mobile number
                <input
                  required
                  inputMode="numeric"
                  maxLength={10}
                  className={`${field} mt-1`}
                  value={editStudent.phone}
                  onChange={(e) =>
                    setEditStudent((v) => ({
                      ...v,
                      phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                    }))
                  }
                />
              </label>
              <label className="block text-xs font-semibold text-[#705b3a]">
                Address
                <input
                  className={`${field} mt-1`}
                  value={editStudent.address}
                  onChange={(e) =>
                    setEditStudent((v) => ({ ...v, address: e.target.value }))
                  }
                />
              </label>
              <div className="flex justify-end gap-2 border-t border-[#eee5d3] pt-4">
                <button
                  type="button"
                  onClick={() => setEditStudent(null)}
                  className={softBtn}
                >
                  Cancel
                </button>
                <button
                  disabled={
                    saving ||
                    !editStudent.name.trim() ||
                    editStudent.phone.length !== 10
                  }
                  className={btn}
                >
                  {saving ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <CheckCircle2 size={16} />
                  )}{" "}
                  Save changes
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
