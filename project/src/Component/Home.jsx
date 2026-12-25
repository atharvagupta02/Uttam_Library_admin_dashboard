import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Armchair,
  CalendarCheck,
  CreditCard,
  GraduationCap,
  IndianRupee,
  Lock,
  RefreshCw,
  UserPlus,
  AlertCircle,
  Wallet,
} from "lucide-react";
import { api } from "../services/api";

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const localIso = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const dateText = (value) =>
  value
    ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString(
        "en-IN",
        {
          day: "2-digit",
          month: "short",
          year: "numeric",
        },
      )
    : "—";
const dateTimeText = (value) =>
  value
    ? new Date(value).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

const Card = ({ className = "", children }) => (
  <section
    className={`min-w-0 rounded-2xl border border-[#eadbb8] bg-[#fffdf7] p-5 shadow-sm ${className}`}
  >
    {children}
  </section>
);
const H2 = ({ children, right }) => (
  <h2 className="mb-4 flex items-center justify-between gap-3 text-[17px] font-bold text-[#38250b]">
    {children}
    {right}
  </h2>
);

function Donut({ values, centerValue, centerLabel }) {
  const total = values.reduce((sum, item) => sum + Number(item.value || 0), 0);
  let cursor = 0;
  const segments = total
    ? values.map((item) => {
        const share = (Number(item.value || 0) / total) * 100;
        const part = `${item.color} ${cursor}% ${cursor + share}%`;
        cursor += share;
        return part;
      })
    : ["#eadbb8 0% 100%"];
  return (
    <div
      className="grid h-[150px] w-[150px] shrink-0 place-items-center rounded-full"
      style={{ background: `conic-gradient(${segments.join(",")})` }}
    >
      <div className="grid h-[98px] w-[98px] place-items-center rounded-full bg-[#fffdf7] text-center leading-tight">
        <span>
          <b className="block text-2xl text-[#38250b]">{centerValue}</b>
          <small className="text-xs text-[#806d4d]">{centerLabel}</small>
        </span>
      </div>
    </div>
  );
}

const activityIcon = {
  student: UserPlus,
  attendance: CalendarCheck,
  payment: IndianRupee,
  seat: Armchair,
  locker: Lock,
};

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);
    try {
      const result = await api("/dashboard");
      setData(result);
      setError("");
    } catch (e) {
      setError(e.message || "Dashboard data could not be loaded.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const recentStudents = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (data?.recentStudents || []).filter((student) =>
      `${student.name || ""} ${student.phone || ""} ${student.plan || ""} ${student.seat_number || ""}`
        .toLowerCase()
        .includes(term),
    );
  }, [data, query]);

  const attendanceDays = useMemo(() => {
    const byDate = new Map(
      (data?.attendanceWeek || []).map((row) => [
        String(row.day).slice(0, 10),
        Number(row.total || 0),
      ]),
    );
    const days = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      const key = localIso(d);
      days.push({
        key,
        label: d.toLocaleDateString("en-IN", { weekday: "short" }),
        value: byDate.get(key) || 0,
      });
    }
    return days;
  }, [data]);

  const activeMemberships = Number(data?.memberships?.active || 0);
  const membershipPlans = [
    {
      label: "Morning",
      value: Number(data?.memberships?.byPlan?.Morning || 0),
      color: "#8a5908",
      hours: "Morning plan",
    },
    {
      label: "Afternoon",
      value: Number(data?.memberships?.byPlan?.Afternoon || 0),
      color: "#c28a16",
      hours: "Afternoon plan",
    },
    {
      label: "Full Day",
      value: Number(data?.memberships?.byPlan?.["Full Day"] || 0),
      color: "#e6c875",
      hours: "Full-day plan",
    },
  ];
  const maxAttendance = Math.max(1, ...attendanceDays.map((day) => day.value));
  const todayLabel = new Date().toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const stats = [
    {
      label: "Total Students",
      value: data
        ? Number(data.students?.total || 0).toLocaleString("en-IN")
        : "—",
      note: data
        ? `${Number(data.students?.active || 0)} active · ${Number(data.students?.newThisMonth || 0)} joined this month`
        : "Loading live records",
      icon: GraduationCap,
      bg: "bg-[#fbf4df]",
      fg: "text-[#8a5908]",
    },
    {
      label: "Seats Occupied",
      value: data
        ? `${Number(data.seats?.occupied || 0)} / ${Number(data.seats?.active || 0)}`
        : "—",
      note: data
        ? `${Number(data.seats?.available || 0)} currently available`
        : "Loading live records",
      icon: Armchair,
      bg: "bg-[#fbf4df]",
      fg: "text-[#b77b0b]",
    },
    {
      label: "Active Memberships",
      value: data
        ? Number(data.memberships?.active || 0).toLocaleString("en-IN")
        : "—",
      note: "Current date-valid memberships",
      icon: CreditCard,
      bg: "bg-[#f8edcf]",
      fg: "text-[#8a5908]",
    },
    {
      label: "Lockers Assigned",
      value: data
        ? `${Number(data.lockers?.occupied || 0)} / ${Number(data.lockers?.active || 0)}`
        : "—",
      note: data
        ? `${Number(data.lockers?.available || 0)} currently available`
        : "Loading live records",
      icon: Lock,
      bg: "bg-[#f5e6bd]",
      fg: "text-[#7a4b08]",
    },
    {
      label: "Revenue This Month",
      value: data ? money(data.income?.total) : "—",
      note: "Verified paid transactions only",
      icon: IndianRupee,
      bg: "bg-[#f2dfaa]",
      fg: "text-[#6b3f08]",
    },
    {
      label: "Bookings Needing Attention",
      value: data
        ? Number(data.pendingBookings?.total || 0).toLocaleString("en-IN")
        : "—",
      note: "Pending, failed or refund follow-up",
      icon: Wallet,
      bg: "bg-[#f7ead7]",
      fg: "text-[#8a5908]",
    },
  ];

  return (
    <div className="min-w-0 bg-[#faf6eb] font-sans text-sm text-[#38250b]">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-[#9a6a08]">
            Library overview
          </p>
          <h1 className="mt-1 text-2xl font-bold">Dashboard</h1>
          <p className="mt-1 text-sm text-[#806d4d]">
            Live figures from your library database.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-xl border border-[#eadbb8] bg-[#fffdf7] px-3.5 py-2 text-sm font-medium text-[#806d4d]">
            {todayLabel}
          </span>
          <button
            onClick={() => load(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-[#eadbb8] bg-[#fffdf7] px-3.5 py-2 font-semibold text-[#7a4b08] hover:bg-[#f8edcf] disabled:opacity-60"
          >
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          <AlertCircle size={17} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="my-4 grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-3.5">
        {stats.map(({ label, value, note, icon: Icon, bg, fg }) => (
          <div
            key={label}
            className={`flex min-w-0 items-start gap-3.5 rounded-2xl border border-white p-4 shadow-sm ${bg}`}
          >
            <div
              className={`grid h-[46px] w-[46px] shrink-0 place-items-center rounded-xl bg-[#fffdf7]/75 ${fg}`}
            >
              <Icon size={22} />
            </div>
            <div className="min-w-0">
              <span className="text-[13px] text-[#806d4d]">{label}</span>
              <strong className="my-0.5 block break-words text-[25px] leading-tight">
                {value}
              </strong>
              <em className="text-[12px] not-italic text-[#806d4d]">{note}</em>
            </div>
          </div>
        ))}
      </div>

      <div className="mb-4 grid gap-4 xl:grid-cols-3">
        <Card>
          <H2>Seat Occupancy</H2>
          {loading && !data ? (
            <p className="py-10 text-center text-[#806d4d]">
              Loading live seat data…
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-5">
              <Donut
                values={[
                  { value: data?.seats?.occupied || 0, color: "#9a6508" },
                  { value: data?.seats?.available || 0, color: "#eadbb8" },
                ]}
                centerValue={data?.seats?.occupied || 0}
                centerLabel="Occupied"
              />
              <ul className="flex min-w-[150px] flex-1 flex-col gap-3">
                <li className="flex items-center gap-2">
                  <span className="h-[11px] w-[11px] rounded-full bg-[#9a6508]" />
                  Occupied{" "}
                  <b className="ml-auto">{data?.seats?.occupied || 0}</b>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-[11px] w-[11px] rounded-full bg-[#eadbb8]" />
                  Available{" "}
                  <b className="ml-auto">{data?.seats?.available || 0}</b>
                </li>
                <li className="border-t border-[#eadfca] pt-2.5 text-[#806d4d]">
                  Active seats: {data?.seats?.active || 0}
                </li>
              </ul>
            </div>
          )}
        </Card>

        <Card>
          <H2>
            Attendance Overview{" "}
            <span className="text-xs font-medium text-[#806d4d]">
              Last 7 days
            </span>
          </H2>
          <div className="relative flex h-[170px] items-end gap-2.5 border-b border-[#eadfca] pl-2">
            {attendanceDays.map((day, index) => (
              <div
                key={day.key}
                className="group relative flex h-full flex-1 flex-col justify-end"
              >
                <span className="mb-1 text-center text-[10px] font-semibold text-[#806d4d]">
                  {day.value || ""}
                </span>
                <div
                  title={`${day.label}: ${day.value} students`}
                  className={`min-h-[3px] rounded-t-md transition ${index === attendanceDays.length - 1 ? "bg-[#9a6508]" : "bg-[#d9b34f]"}`}
                  style={{ height: `${(day.value / maxAttendance) * 78}%` }}
                />
                <span className="mt-2 text-center text-[11px] text-[#806d4d]">
                  {day.label}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-[#806d4d]">
            Today:{" "}
            <b className="text-[#38250b]">
              {Number(data?.todayAttendance?.total || 0)}
            </b>{" "}
            students checked in.
          </p>
        </Card>

        <Card>
          <H2>Membership Distribution</H2>
          <div className="flex flex-wrap items-center gap-5">
            <Donut
              values={membershipPlans.map((item) => ({
                value: item.value,
                color: item.color,
              }))}
              centerValue={activeMemberships}
              centerLabel="Active"
            />
            <ul className="flex min-w-[150px] flex-1 flex-col gap-3">
              {membershipPlans.map((item) => (
                <li key={item.label} className="flex items-center gap-2">
                  <span
                    className="h-[11px] w-[11px] shrink-0 rounded-full"
                    style={{ background: item.color }}
                  />
                  <span>
                    {item.label}
                    <small className="block text-[#806d4d]">{item.hours}</small>
                  </span>
                  <b className="ml-auto">{item.value}</b>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.7fr_1fr]">
        <Card>
          <H2
            right={
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search recent students"
                className="w-48 rounded-lg border border-[#eadbb8] bg-white px-3 py-1.5 text-xs font-normal outline-none focus:border-[#9a6a08]"
              />
            }
          >
            Recent Students
          </H2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse">
              <thead>
                <tr className="bg-[#f7efd9] text-left text-[12px] text-[#806d4d]">
                  {["Student", "Membership", "Seat", "Status"].map(
                    (heading) => (
                      <th key={heading} className="px-3 py-2.5 font-semibold">
                        {heading}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {recentStudents.map((student) => (
                  <tr
                    key={student.id}
                    className="border-b border-[#eadfca] last:border-0"
                  >
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <div className="grid h-9 w-9 place-items-center rounded-full bg-[#fbf4df] text-xs font-semibold text-[#8a5908]">
                          {String(student.name || "?")
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((part) => part[0])
                            .join("")
                            .toUpperCase()}
                        </div>
                        <div>
                          <b>{student.name}</b>
                          <small className="block text-[11px] text-[#806d4d]">
                            Joined: {dateText(student.joined_on)}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td className="px-3">
                      <span className="whitespace-nowrap rounded-lg bg-[#f8edcf] px-2.5 py-0.5 text-xs font-medium text-[#8a5908]">
                        {student.plan || "No plan"}
                      </span>
                    </td>
                    <td className="px-3">{student.seat_number || "—"}</td>
                    <td className="px-3">
                      <span
                        className={`rounded-lg px-2.5 py-0.5 text-xs font-medium ${Number(student.is_active) ? "bg-[#e6efc9] text-[#466019]" : "bg-[#fbe5df] text-[#9e3b2e]"}`}
                      >
                        {Number(student.is_active) ? "Active" : "Inactive"}
                      </span>
                    </td>
                  </tr>
                ))}
                {!recentStudents.length && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-3 py-7 text-center text-[#806d4d]"
                    >
                      {loading
                        ? "Loading student records…"
                        : "No matching student records."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <H2>Recent Activity</H2>
          <ul>
            {(data?.activity || []).map((item, index) => {
              const Icon = activityIcon[item.activity_type] || CalendarCheck;
              return (
                <li
                  key={`${item.activity_type}-${item.activity_at}-${index}`}
                  className="flex items-start gap-3 border-b border-[#eadfca] py-3 last:border-0"
                >
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#f8edcf] text-[#8a5908]">
                    <Icon size={18} />
                  </div>
                  <p className="min-w-0 flex-1">
                    <b>{item.title}</b>
                    <small className="block text-[#806d4d]">
                      {item.detail}
                    </small>
                  </p>
                  <time className="shrink-0 self-start text-xs text-[#806d4d]">
                    {dateTimeText(item.activity_at)}
                  </time>
                </li>
              );
            })}
            {!data?.activity?.length && (
              <li className="py-8 text-center text-sm text-[#806d4d]">
                {loading
                  ? "Loading activity…"
                  : "No recent activity has been recorded yet."}
              </li>
            )}
          </ul>
        </Card>
      </div>
    </div>
  );
}
