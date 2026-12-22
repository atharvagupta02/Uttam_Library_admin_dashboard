import { useState, useMemo } from "react";
import {
  Home, User, Armchair, CalendarCheck, CreditCard, Wallet, Lock, BarChart3,
  Users, Settings, Search, Bell, Menu, Calendar, UserPlus, IndianRupee, GraduationCap,
} from "lucide-react";
import logo from "./photos/logo.PNG"; // put uttam-logo.png next to this file

/* ---------- data (replace with API data) ---------- */

const SETTINGS = [
  { label: "Users & Roles", icon: Users },
  { label: "Settings", icon: Settings },
];
const STATS = [
  { label: "Total Students", value: "312", note: "↑ +12 this month", icon: GraduationCap, bg: "bg-[#fbf4df]", fg: "text-[#8a5908]" },
  { label: "Seats (68)", value: "54 / 68", note: "79% Occupied", icon: Armchair, bg: "bg-[#fbf4df]", fg: "text-[#b77b0b]" },
  { label: "Active Memberships", value: "297", note: "↑ +8 renewals", icon: CreditCard, bg: "bg-[#f8edcf]", fg: "text-[#8a5908]" },
  { label: "Lockers", value: "26 / 40", note: "65% Allocated", icon: Lock, bg: "bg-[#f5e6bd]", fg: "text-[#7a4b08]", muted: true },
  { label: "This Month Revenue", value: "₹ 1,48,500", note: "↑ +12% vs last month", icon: IndianRupee, bg: "bg-[#f2dfaa]", fg: "text-[#6b3f08]" },
];
const DAYS = [["Thu", 130], ["Fri", 165], ["Sat", 195], ["Sun", 165], ["Mon", 225], ["Tue", 215], ["Wed", 255]];
const STUDENTS = [
  { ini: "RS", name: "Rahul Sharma", joined: "11 Dec 2026", plan: "Full Day", seat: "A-12" },
  { ini: "PK", name: "Priya Khandelwal", joined: "09 Dec 2026", plan: "Morning", seat: "B-05" },
  { ini: "AV", name: "Aman Verma", joined: "09 Dec 2026", plan: "Afternoon", seat: "C-10" },
  { ini: "SJ", name: "Simran Jain", joined: "08 Dec 2026", plan: "Full Day", seat: "A-08" },
];
const PLAN_STYLE = {
  "Full Day": "bg-[#f2dfaa] text-[#7a4b08]",
  Morning: "bg-[#f8edcf] text-[#8a5908]",
  Afternoon: "bg-[#f5e6bd] text-[#7a4b08]",
};
const ACTIVITY = [
  { icon: UserPlus, tone: "bg-[#f8edcf] text-[#8a5908]", title: "New student registered", sub: "Rahul Sharma joined (Full Day)", time: "10:24 AM" },
  { icon: CalendarCheck, tone: "bg-[#fbf4df] text-[#8a5908]", title: "Attendance check-in", sub: "134 students marked present", time: "10:00 AM" },
  { icon: IndianRupee, tone: "bg-[#f5e6bd] text-[#7a4b08]", title: "Payment received", sub: "₹3,000 – Membership Renewal (Priya K.)", time: "09:42 AM" },
  { icon: Lock, tone: "bg-[#f5e6bd] text-[#7a4b08]", title: "Locker allocated", sub: "Locker L-14 assigned to Aman Verma", time: "09:15 AM" },
];

/* ---------- small pieces ---------- */
const Card = ({ className = "", children }) => (
  <section className={`min-w-0 rounded-2xl border border-[#eadbb8] bg-[#fffdf7] p-5 shadow-sm ${className}`}>{children}</section>
);
const H2 = ({ children, right }) => (
  <h2 className="mb-4 flex items-center justify-between text-[17px] font-bold text-[#38250b]">{children}{right}</h2>
);

function Donut({ stops, value, label }) {
  let acc = 0;
  const bg = stops.map(([c, pct]) => { const s = `${c} ${acc}% ${acc + pct}%`; acc += pct; return s; }).join(",");
  return (
    <div className="grid h-[150px] w-[150px] shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(${bg})` }}>
      <div className="grid h-[98px] w-[98px] place-items-center rounded-full bg-[#fffdf7] text-center leading-tight">
        <span><b className="block text-2xl text-[#38250b]">{value}</b><small className="text-xs text-[#806d4d]">{label}</small></span>
      </div>
    </div>
  );
}

function Sidebar({ active, setActive, open, setOpen }) {
  const Item = ({ label, icon: Icon }) => (
    <button
      onClick={() => { setActive(label); setOpen(false); }}
      aria-current={active === label ? "page" : undefined}
      className={`flex w-full items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors
        ${active === label ? "bg-[#f2dfaa] text-[#7a4b08] shadow-[inset_3px_0_0_#c28a16]" : "text-[#806d4d] hover:bg-[#f8edcf]"}`}
    >
      <Icon size={20} strokeWidth={1.8} />{label}
    </button>
  );
  return (
    <>

    </>
  );
}

/* ---------- page ---------- */
export default function Dashboard() {
  const [active, setActive] = useState("Dashboard");
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [range, setRange] = useState(7);

  const students = useMemo(
    () => STUDENTS.filter((s) => `${s.name} ${s.plan} ${s.seat}`.toLowerCase().includes(q.toLowerCase())),
    [q]
  );
  const days = DAYS.slice(-range);

  return (
    <div className="flex min-h-screen bg-[#faf6eb] font-sans text-sm text-[#38250b]">
      <Sidebar active={active} setActive={setActive} open={open} setOpen={setOpen} />

      <main className="min-w-0 flex-1 p-4 pb-10 sm:p-7">

        <div className="ml-auto mt-3.5 flex w-fit items-center gap-2 rounded-xl border border-[#eadbb8] bg-[#fffdf7] px-3.5 py-2 font-medium">
          <Calendar size={18} /> Fri, 11 Dec 2026
        </div>

        {/* stat cards */}
        <div className="my-4 grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-3.5">
          {STATS.map(({ label, value, note, icon: Icon, bg, fg, muted }) => (
            <div key={label} className={`flex items-start gap-3.5 rounded-2xl border border-white p-4 shadow-sm ${bg}`}>
              <div className={`grid h-[46px] w-[46px] shrink-0 place-items-center rounded-xl bg-[#fffdf7]/75 ${fg}`}><Icon size={22} /></div>
              <div>
                <span className="text-[13px] text-[#806d4d]">{label}</span>
                <strong className="my-0.5 block text-[26px] leading-tight">{value}</strong>
                <em className={`text-[12.5px] font-medium not-italic ${muted ? "text-[#806d4d]" : "text-[#8a5908]"}`}>{note}</em>
              </div>
            </div>
          ))}
        </div>

        {/* charts */}
        <div className="mb-4 grid gap-4 xl:grid-cols-3">
          <Card>
            <H2>Seat Occupancy</H2>
            <div className="flex flex-wrap items-center gap-5">
              <Donut stops={[["#9a6508", 79.4], ["#eadbb8", 20.6]]} value="79%" label="Occupied" />
              <ul className="flex min-w-[150px] flex-1 flex-col gap-3">
                {[["#9a6508", "Occupied", 54], ["#eadbb8", "Available", 14], ["#d9b34f", "Reserved", 0]].map(([c, l, n]) => (
                  <li key={l} className="flex items-center gap-2">
                    <span className="h-[11px] w-[11px] rounded-full" style={{ background: c }} />{l}<b className="ml-auto">{n}</b>
                  </li>
                ))}
                <li className="border-t border-[#eadfca] pt-2.5 text-[#806d4d]">Total Seats: 68</li>
              </ul>
            </div>
          </Card>

          <Card>
            <H2 right={
              <select value={range} onChange={(e) => setRange(+e.target.value)} aria-label="Range"
                className="rounded-lg border border-[#eadbb8] bg-[#fffdf7] px-2 py-1.5 text-[12.5px] font-medium">
                <option value={7}>Last 7 Days</option><option value={3}>Last 3 Days</option>
              </select>}>Attendance Overview</H2>
            <div className="relative flex h-[170px] items-end gap-2.5 border-b border-[#eadfca] pl-9">
              <div className="absolute inset-y-0 left-0 flex flex-col justify-between text-[11px] text-[#806d4d]">
                {[300, 240, 180, 120, 60, 0].map((n) => <span key={n}>{n}</span>)}
              </div>
              {days.map(([d, v], i) => (
                <div key={d} tabIndex={0} title={`${d}: ${v}`}
                  className={`group relative min-h-[4px] flex-1 rounded-t-md transition hover:brightness-95 ${i === days.length - 1 ? "bg-[#9a6508]" : "bg-[#d9b34f]"}`}
                  style={{ height: `${(v / 300) * 100}%` }}>
                  <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 text-[11px] font-semibold opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">{v}</span>
                </div>
              ))}
            </div>
            <div className="mt-1.5 flex gap-2.5 pl-9 text-xs text-[#806d4d]">
              {days.map(([d]) => <span key={d} className="flex-1 text-center">{d}</span>)}
            </div>
          </Card>

          <Card>
            <H2>Membership Distribution</H2>
            <div className="flex flex-wrap items-center gap-5">
              <Donut stops={[["#8a5908", 39.7], ["#c28a16", 32.3], ["#e6c875", 28]]} value="297" label="Active" />
              <ul className="flex min-w-[150px] flex-1 flex-col gap-3">
                {[["#8a5908", "Morning", "7 AM – 1 PM", 118], ["#c28a16", "Afternoon", "1 PM – 7 PM", 96], ["#e6c875", "Full Day", "7 AM – 10 PM", 83]].map(([c, l, t, n]) => (
                  <li key={l} className="flex items-center gap-2">
                    <span className="h-[11px] w-[11px] rounded-full" style={{ background: c }} />
                    <span>{l}<br /><small className="text-[#806d4d]">{t}</small></span><b className="ml-auto">{n}</b>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        </div>

        {/* table + activity */}
        <div className="grid gap-4 xl:grid-cols-[1.7fr_1fr]">
          <Card>
            <H2 right={<a href="#students" className="text-[13.5px] font-semibold text-[#8a5908]">View All →</a>}>Recent Students</H2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] border-collapse">
                <thead>
                  <tr className="bg-[#f7efd9] text-left text-[12.5px] text-[#806d4d]">
                    {["Student", "Membership", "Seat", "Status"].map((h) => <th key={h} className="px-3 py-2.5 font-semibold">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {students.length === 0 && (
                    <tr><td colSpan={4} className="px-3 py-4 text-[#806d4d]">No students match that search. Try a name, seat or plan.</td></tr>
                  )}
                  {students.map((s) => (
                    <tr key={s.name} className="border-b border-[#eadfca] last:border-0">
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="grid h-9 w-9 place-items-center rounded-full bg-[#fbf4df] text-xs font-semibold text-[#8a5908]">{s.ini}</div>
                          <div><b>{s.name}</b><small className="block text-[11.5px] text-[#806d4d]">Joined: {s.joined}</small></div>
                        </div>
                      </td>
                      <td className="px-3"><span className={`whitespace-nowrap rounded-lg px-2.5 py-0.5 text-xs font-medium ${PLAN_STYLE[s.plan]}`}>{s.plan}</span></td>
                      <td className="px-3">{s.seat}</td>
                      <td className="px-3"><span className="rounded-lg bg-[#f2dfaa] px-2.5 py-0.5 text-xs font-medium text-[#7a4b08]">Active</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card>
            <H2>Today’s Activity</H2>
            <ul>
              {ACTIVITY.map(({ icon: Icon, tone, title, sub, time }) => (
                <li key={title} className="flex items-center gap-3 border-b border-[#eadfca] py-2.5 last:border-0">
                  <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${tone}`}><Icon size={18} /></div>
                  <p className="min-w-0 flex-1"><b>{title}</b><small className="block text-[#806d4d]">{sub}</small></p>
                  <time className="self-start text-xs text-[#806d4d]">{time}</time>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </main>
    </div>
  );
}
