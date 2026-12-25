import { useEffect, useState } from "react";
import { api } from "../services/api";
import { Bell, Send, RefreshCw, CheckCheck } from "lucide-react";

const field =
  "h-11 w-full rounded-xl border border-[#e8dcc0] bg-white px-3 text-sm outline-none focus:border-[#9a6a08]";
const stamp = (v) =>
  v
    ? new Date(v).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "";
export default function Notifications() {
  const [items, setItems] = useState([]),
    [form, setForm] = useState({ title: "", message: "", audience: "all" }),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState("");
  async function load() {
    setLoading(true);
    setError("");
    try {
      setItems(await api("/notifications"));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function send(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await api("/admin/notifications", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setForm({ title: "", message: "", audience: "all" });
      setSuccess("Notification sent and saved.");
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function markRead(id) {
    try {
      await api(`/notifications/${id}/read`, { method: "POST" });
      setItems((v) => v.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <div className="min-h-screen bg-[#faf8f2] p-4 text-[#302719] md:p-7">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-[#9a6a08]">
            Communication
          </p>
          <h1 className="mt-1 text-2xl font-bold">Notifications</h1>
          <p className="mt-1 text-sm text-[#806c4d]">
            Send announcements to staff, students or everyone. Sent
            notifications remain available in their portal.
          </p>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-2 rounded-xl border border-[#e8dcc0] bg-white px-3 py-2 text-sm font-semibold"
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </div>
      {error && (
        <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {success && (
        <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          {success}
        </p>
      )}
      <div className="mt-6 grid gap-5 lg:grid-cols-[.85fr_1.15fr]">
        <section className="h-fit rounded-2xl border border-[#e8dcc0] bg-[#fffdf7] p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <Send className="text-[#9a6a08]" />
            <h2 className="font-bold">Send a notification</h2>
          </div>
          <form onSubmit={send} className="mt-4 space-y-3">
            <label className="block text-xs font-semibold text-[#705b3a]">
              Title
              <input
                required
                maxLength={140}
                className={field + " mt-1"}
                placeholder="e.g. Library timing update"
                value={form.title}
                onChange={(e) =>
                  setForm((v) => ({ ...v, title: e.target.value }))
                }
              />
            </label>
            <label className="block text-xs font-semibold text-[#705b3a]">
              Message
              <textarea
                required
                maxLength={2000}
                rows={5}
                className="mt-1 w-full rounded-xl border border-[#e8dcc0] bg-white p-3 text-sm outline-none focus:border-[#9a6a08]"
                placeholder="Write your announcement…"
                value={form.message}
                onChange={(e) =>
                  setForm((v) => ({ ...v, message: e.target.value }))
                }
              />
            </label>
            <label className="block text-xs font-semibold text-[#705b3a]">
              Send to
              <select
                className={field + " mt-1"}
                value={form.audience}
                onChange={(e) =>
                  setForm((v) => ({ ...v, audience: e.target.value }))
                }
              >
                <option value="all">All users</option>
                <option value="students">Students</option>
                <option value="staff">Staff</option>
              </select>
            </label>
            <button
              disabled={busy}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#936408] text-sm font-bold text-white disabled:opacity-50"
            >
              <Send size={16} />
              {busy ? "Sending…" : "Send notification"}
            </button>
            <p className="text-xs leading-5 text-[#806c4d]">
              This sends an in-app notification. It does not send SMS, WhatsApp
              or email.
            </p>
          </form>
        </section>
        <section className="rounded-2xl border border-[#e8dcc0] bg-[#fffdf7] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="text-[#9a6a08]" />
              <h2 className="font-bold">Notification history</h2>
            </div>
            <span className="text-xs text-[#806c4d]">
              {items.length} recent
            </span>
          </div>
          {loading ? (
            <p className="py-10 text-center text-sm text-[#806c4d]">
              Loading notifications…
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {items.map((n) => (
                <article
                  key={n.id}
                  className="rounded-xl border border-[#eee5d3] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{n.title}</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#705b3a]">
                        {n.message}
                      </p>
                    </div>
                    {!n.is_read && (
                      <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                        Unread
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3 text-xs text-[#8a7654]">
                    <span>
                      {n.audience === "all"
                        ? "All users"
                        : n.audience === "students"
                          ? "Students"
                          : n.audience === "staff"
                            ? "Staff"
                            : "Admin"}{" "}
                      · {stamp(n.created_at)}
                    </span>
                    {!n.is_read && (
                      <button
                        onClick={() => markRead(n.id)}
                        className="inline-flex items-center gap-1 font-semibold text-[#936408]"
                      >
                        <CheckCheck size={14} /> Mark read
                      </button>
                    )}
                  </div>
                </article>
              ))}
              {!items.length && (
                <p className="py-10 text-center text-sm text-[#806c4d]">
                  No notifications have been sent yet.
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
