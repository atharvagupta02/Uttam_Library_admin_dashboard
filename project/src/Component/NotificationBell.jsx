import { useEffect, useState } from "react";
import { Bell, CheckCheck, RefreshCw } from "lucide-react";
import { api } from "../services/api";

export default function NotificationBell({
  sidebar = false,
  collapsed = false,
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    api("/notifications")
      .then((rows) => {
        if (active) {
          setItems(Array.isArray(rows) ? rows : []);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setError(e.message || "Notifications could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, refreshKey]);

  async function read(id) {
    try {
      await api(`/notifications/${id}/read`, { method: "POST" });
      setItems((current) =>
        current.map((item) =>
          item.id === id ? { ...item, is_read: 1 } : item,
        ),
      );
    } catch (e) {
      setError(e.message || "Could not mark notification as read.");
    }
  }

  const unread = items.some((item) => !Number(item.is_read));

  return (
    <div className={`relative ${sidebar ? "w-full" : "inline-flex"}`}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={
          sidebar
            ? `flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-[#66533A] transition hover:bg-[#F8F3E8] ${collapsed ? "justify-center" : ""}`
            : "relative rounded-lg p-2 text-[#66533A] transition hover:bg-[#F8F3E8]"
        }
        aria-label="Notifications"
        aria-expanded={open}
      >
        <span className="relative inline-flex">
          <Bell size={20} />
          {unread && (
            <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-red-500" />
          )}
        </span>
        {sidebar && !collapsed && <span>Notifications</span>}
      </button>

      {open && (
        <section
          className={
            sidebar
              ? "absolute bottom-full left-0 z-[70] mb-2 w-[min(340px,calc(100vw-1.5rem))] rounded-2xl border border-[#EDE3D0] bg-white p-3 text-sm text-[#34200c] shadow-xl"
              : "absolute right-0 top-full z-[70] mt-2 w-[min(340px,calc(100vw-1.5rem))] rounded-2xl border border-[#EDE3D0] bg-white p-3 text-sm text-[#34200c] shadow-xl"
          }
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <b className="text-sm">Notifications</b>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setRefreshKey((value) => value + 1)}
                className="inline-flex items-center gap-1 text-xs text-[#936408]"
                aria-label="Refresh notifications"
              >
                <RefreshCw size={13} /> Refresh
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-xs text-[#936408]"
              >
                Close
              </button>
            </div>
          </div>
          {error && (
            <p
              role="alert"
              className="mb-2 rounded-lg bg-red-50 p-2 text-xs text-red-700"
            >
              {error}
            </p>
          )}
          <div className="max-h-[min(65vh,420px)] space-y-2 overflow-y-auto">
            {items.map((item) => (
              <article key={item.id} className="rounded-xl bg-[#faf8f2] p-3">
                <div className="flex items-start justify-between gap-2">
                  <b className="text-sm">{item.title}</b>
                  {!Number(item.is_read) && (
                    <span className="shrink-0 text-[10px] font-bold text-[#936408]">
                      NEW
                    </span>
                  )}
                </div>
                <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-[#705b3a]">
                  {item.message}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <small className="text-[10px] text-[#8a7654]">
                    {new Date(item.created_at).toLocaleDateString("en-IN")}
                  </small>
                  {!Number(item.is_read) && (
                    <button
                      type="button"
                      onClick={() => read(item.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#936408]"
                    >
                      <CheckCheck size={13} /> Mark read
                    </button>
                  )}
                </div>
              </article>
            ))}
            {loading && (
              <p className="py-5 text-center text-xs text-[#806c4d]">
                Loading notifications…
              </p>
            )}
            {!loading && !items.length && !error && (
              <p className="py-6 text-center text-xs text-[#806c4d]">
                No notifications yet.
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
