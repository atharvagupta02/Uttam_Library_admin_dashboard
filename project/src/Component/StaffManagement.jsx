import { useEffect, useMemo, useState } from "react";
import { api } from "../services/api";
import {
  UserPlus,
  ShieldCheck,
  KeyRound,
  UserX,
  UserCheck,
  Search,
  RefreshCw,
  X,
} from "lucide-react";

const input =
  "h-11 w-full rounded-xl border border-[#e8dcc0] bg-white px-3 text-sm outline-none focus:border-[#9a6a08]";
export default function StaffManagement() {
  const [staff, setStaff] = useState([]),
    [form, setForm] = useState({ name: "", username: "", password: "" }),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("All"),
    [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  async function load() {
    setError("");
    try {
      setStaff(await api("/admin/staff"));
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);
  const shown = useMemo(
    () =>
      staff.filter(
        (s) =>
          (filter === "All" ||
            (filter === "Active" ? !!s.is_active : !s.is_active)) &&
          `${s.name} ${s.username}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [staff, filter, query],
  );
  function openCreate() {
    setForm({ name: "", username: "", password: "" });
    setOpen(true);
    setError("");
  }
  async function create(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("/admin/staff", { method: "POST", body: JSON.stringify(form) });
      setOpen(false);
      setForm({ name: "", username: "", password: "" });
      setMessage("Staff login created successfully.");
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function toggle(s) {
    setError("");
    setMessage("");
    try {
      await api(`/admin/staff/${s.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !s.is_active }),
      });
      setMessage(
        `${s.name}'s access ${s.is_active ? "deactivated" : "activated"}.`,
      );
      await load();
    } catch (e) {
      setError(e.message);
    }
  }
  async function reset(s) {
    const password = window.prompt(
      `Enter a new password for ${s.name} (minimum 8 characters):`,
    );
    if (password === null) return;
    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }
    try {
      await api(`/admin/staff/${s.id}`, {
        method: "PATCH",
        body: JSON.stringify({ password }),
      });
      setMessage(`Password reset for ${s.name}.`);
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <div className="min-h-screen bg-[#faf8f2] p-4 text-[#302719] md:p-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-[#9a6a08]">
              Owner / Admin
            </p>
            <h1 className="mt-1 text-2xl font-bold">
              Staff access & permissions
            </h1>
            <p className="mt-2 text-sm text-[#806c4d]">
              Create staff logins, manage staff records, reset credentials and
              control access.
            </p>
          </div>
          <button
            onClick={load}
            className="inline-flex items-center gap-2 rounded-xl border border-[#e8dcc0] bg-white px-3 py-2.5 text-sm font-semibold"
          >
            <RefreshCw size={15} /> Refresh
          </button>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-[#936408] px-4 py-2.5 text-sm font-semibold text-white shadow-sm"
          >
            <UserPlus size={16} /> Create staff
          </button>
        </div>
        {error && (
          <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        {message && (
          <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
            {message}
          </p>
        )}
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-[#e8dcc0] bg-[#fffdf7] p-4">
            <p className="text-sm text-[#806c4d]">Total staff accounts</p>
            <p className="mt-2 text-2xl font-bold">{staff.length}</p>
          </div>
          <div className="rounded-2xl border border-[#e8dcc0] bg-[#fffdf7] p-4">
            <p className="text-sm text-[#806c4d]">Active</p>
            <p className="mt-2 text-2xl font-bold">
              {staff.filter((s) => s.is_active).length}
            </p>
          </div>
          <div className="col-span-2 rounded-2xl border border-[#e8dcc0] bg-[#fffdf7] p-4 md:col-span-1">
            <p className="text-sm text-[#806c4d]">Deactivated</p>
            <p className="mt-2 text-2xl font-bold">
              {staff.filter((s) => !s.is_active).length}
            </p>
          </div>
        </div>
        <section className="mt-5 overflow-hidden rounded-2xl border border-[#e8dcc0] bg-[#fffdf7] shadow-sm">
          <div className="flex flex-wrap items-center gap-3 border-b border-[#eee5d3] p-4">
            <div className="flex h-11 min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-[#e8dcc0] bg-white px-3">
              <Search size={16} className="text-[#806c4d]" />
              <input
                className="w-full outline-none"
                placeholder="Search staff name or username…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-1">
              {["All", "Active", "Deactivated"].map((x) => (
                <button
                  key={x}
                  onClick={() => setFilter(x)}
                  className={`rounded-full px-3 py-2 text-xs font-semibold ${filter === x ? "bg-[#936408] text-white" : "border border-[#e8dcc0] text-[#705b3a]"}`}
                >
                  {x}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-[#f7efd8] text-[#705b3a]">
                <tr>
                  {[
                    "Staff member",
                    "Username",
                    "Account status",
                    "Actions",
                  ].map((x) => (
                    <th key={x} className="px-4 py-3 font-semibold">
                      {x}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0e8d8]">
                {shown.map((s) => (
                  <tr key={s.id} className="hover:bg-[#fffaf0]">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 place-items-center rounded-full bg-[#f3e5bd] font-bold text-[#704713]">
                          {s.name?.charAt(0)?.toUpperCase() || "S"}
                        </span>
                        <div>
                          <p className="font-semibold">{s.name}</p>
                          <p className="text-xs text-[#806c4d]">
                            Staff ID #{s.id}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">@{s.username}</td>
                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-bold ${s.is_active ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
                      >
                        {s.is_active ? "Active" : "Deactivated"}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => reset(s)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#e8dcc0] px-3 py-2 text-xs font-semibold"
                        >
                          <KeyRound size={14} /> Reset password
                        </button>
                        <button
                          onClick={() => toggle(s)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#e8dcc0] px-3 py-2 text-xs font-semibold"
                        >
                          {s.is_active ? (
                            <>
                              <UserX size={14} /> Deactivate
                            </>
                          ) : (
                            <>
                              <UserCheck size={14} /> Activate
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!shown.length && (
              <p className="p-10 text-center text-sm text-[#806c4d]">
                No staff accounts found. Use Create staff to add a login.
              </p>
            )}
          </div>
          <p className="border-t border-[#eee5d3] px-4 py-3 text-xs text-[#806c4d]">
            Showing {shown.length} of {staff.length} staff accounts from the
            database.
          </p>
        </section>
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-[#f7efd8] p-4 text-xs leading-5 text-[#705b3a]">
          <ShieldCheck size={17} className="mt-0.5 shrink-0 text-[#9a6a08]" />
          Staff accounts can register students, manage attendance, record
          payments and renew memberships. Owner-only settings remain restricted.
        </div>
        {open && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
            <form
              onSubmit={create}
              autoComplete="off"
              className="w-full max-w-md rounded-2xl border border-[#e8dcc0] bg-[#fffdf7] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserPlus className="text-[#9a6a08]" />
                  <h2 className="text-lg font-bold">Create staff login</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                >
                  <X />
                </button>
              </div>
              <p className="mt-1 text-sm text-[#806c4d]">
                Enter the new staff member’s details. Fields are intentionally
                blank.
              </p>
              <label className="mt-4 block text-xs font-semibold text-[#705b3a]">
                Full name
                <input
                  required
                  autoComplete="off"
                  name="staff-full-name"
                  className={input + " mt-1"}
                  placeholder="Enter full name"
                  value={form.name}
                  onChange={(e) =>
                    setForm((v) => ({ ...v, name: e.target.value }))
                  }
                />
              </label>
              <label className="mt-3 block text-xs font-semibold text-[#705b3a]">
                Username
                <input
                  required
                  autoComplete="new-password"
                  name="staff-new-username"
                  className={input + " mt-1"}
                  placeholder="Create username"
                  value={form.username}
                  onChange={(e) =>
                    setForm((v) => ({ ...v, username: e.target.value }))
                  }
                />
              </label>
              <label className="mt-3 block text-xs font-semibold text-[#705b3a]">
                Temporary password
                <input
                  required
                  minLength={8}
                  type="password"
                  autoComplete="new-password"
                  name="staff-new-password"
                  className={input + " mt-1"}
                  placeholder="At least 8 characters"
                  value={form.password}
                  onChange={(e) =>
                    setForm((v) => ({ ...v, password: e.target.value }))
                  }
                />
              </label>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-xl border border-[#e8dcc0] px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#936408] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  <UserPlus size={15} />
                  {busy ? "Creating…" : "Create staff login"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
