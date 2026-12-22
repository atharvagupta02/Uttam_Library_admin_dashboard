import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";

import {
  Home,
  Users,
  Armchair,
  CalendarCheck,
  CreditCard,
  Wallet,
  Lock,
  BarChart3,
  Bell,
  Menu,
  X,
  ChevronDown,
  User,
  Settings,
  LogOut,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";

import logo from "./photos/logo.PNG";
import { clearAdminToken } from "../services/api";

const LINKS = [
  { label: "Dashboard", icon: Home, path: "/" },
  { label: "Students", icon: Users, path: "/student" },
  { label: "Seats", icon: Armchair, path: "/seat" },
  { label: "Attendance", icon: CalendarCheck, path: "/attendance" },
  { label: "Memberships", icon: CreditCard, path: "/Membership" },
  { label: "Payments", icon: Wallet, path: "/Payments" },
  { label: "Lockers", icon: Lock, path: "/lockers" },
  { label: "Reports", icon: BarChart3, path: "/Reports" },
];

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();

  const [mobile, setMobile] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [profile, setProfile] = useState(false);
  const [bell, setBell] = useState(false);
  const [search, setSearch] = useState("");

  const active =
    LINKS.find((item) => item.path === location.pathname)?.label || "Dashboard";

  const go = (path) => {
    navigate(path);
    setMobile(false);
    setBell(false);
    setProfile(false);
  };

  const sidebarWidth = collapsed ? "w-[82px]" : "w-[260px]";

  const filteredLinks = LINKS.filter((item) =>
    item.label.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <>
      {/* MOBILE HEADER */}
      <header className="fixed left-0 right-0 top-0 z-50 flex h-16 items-center justify-between border-b border-[#EDE3D0] bg-[#FFFDF7] px-4 text-[#34200c] shadow-sm lg:hidden">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobile(!mobile)}
            className="rounded-lg p-2 text-[#66533A] hover:bg-[#F8F3E8]"
            aria-label="Toggle sidebar"
          >
            {mobile ? <X size={23} /> : <Menu size={23} />}
          </button>

          <img
            src={logo}
            alt="Uttam Library"
            className="h-10 w-10 rounded-full ring-2 ring-[#D6AC50]/40"
          />

          <div>
            <h2 className="font-bold text-[#704713]">Uttam Library</h2>
            <p className="text-[10px] text-[#8B7355]">
              Library Management System
            </p>
          </div>
        </div>

        <button
          onClick={() => setBell(!bell)}
          className="relative rounded-lg p-2 text-[#66533A] hover:bg-[#F8F3E8]"
          aria-label="Notifications"
        >
          <Bell size={21} />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" />
        </button>
      </header>

      {/* MOBILE NOTIFICATIONS */}
      {bell && (
        <div className="fixed right-3 top-20 z-[60] w-72 rounded-xl border border-[#EDE3D0] bg-white p-2 text-sm text-[#34200c] shadow-xl lg:hidden">
          <p className="px-3 py-2 font-bold">Notifications</p>
          {[
            ["Payment received", "₹3,000 from Priya K."],
            ["Membership expiring", "5 plans end this week"],
            ["Locker assigned", "Aman Verma - L14"],
          ].map(([title, description]) => (
            <div
              key={title}
              className="rounded-lg px-3 py-2 hover:bg-[#F8F3E8]"
            >
              <b className="block">{title}</b>
              <small className="text-[#8B7355]">{description}</small>
            </div>
          ))}
        </div>
      )}

      {/* SIDEBAR */}
      <aside
        className={`
          fixed left-0 top-0 z-40 flex h-screen flex-col
          border-r border-[#EDE3D0]
          bg-[#FFFDF7]
          text-[#34200c] shadow-sm
          transition-all duration-300
          ${sidebarWidth}
          ${mobile ? "translate-x-0" : "-translate-x-full"}
          lg:translate-x-0
        `}
      >
        {/* LOGO SECTION */}
        <div className="flex h-[85px] shrink-0 items-center justify-between border-b border-[#EDE3D0] px-4">
          <div className="flex items-center gap-3 overflow-hidden">
            <img
              src={logo}
              alt="Uttam Library"
              className="h-11 w-11 shrink-0 rounded-full ring-2 ring-[#D6AC50]/40"
            />

            {!collapsed && (
              <div className="whitespace-nowrap">
                <h2 className="text-[17px] font-bold text-[#704713]">
                  Uttam Library
                </h2>
                <p className="text-[10px] text-[#8B7355]">
                  Library Management System
                </p>
              </div>
            )}
          </div>

          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden rounded-lg p-2 text-[#8B7355] transition hover:bg-[#F8F3E8] hover:text-[#704713] lg:block"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen size={19} />
            ) : (
              <PanelLeftClose size={19} />
            )}
          </button>
        </div>

        {/* SEARCH */}
        {!collapsed && (
          <div className="px-4 pt-6">
            <div className="flex h-10 items-center gap-2 rounded-lg border border-[#EDE3D0] bg-[#F8F3E8] px-3">
              <Search size={17} className="shrink-0 text-[#8B7355]" />

              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search menu..."
                className="w-full bg-transparent text-sm text-[#34200c] outline-none placeholder:text-[#A18B69]"
              />
            </div>
          </div>
        )}

        {/* NAVIGATION */}
        <nav className="flex-1 space-y-2 overflow-y-auto px-3 py-6">
          {!collapsed && (
            <p className="mb-4 px-3 text-[10px] font-semibold uppercase tracking-[2px] text-[#A18B69]">
              Main Menu
            </p>
          )}

          {filteredLinks.map(({ label, icon: Icon, path }) => {
            const selected = active === label;

            return (
              <button
                key={label}
                onClick={() => go(path)}
                title={collapsed ? label : ""}
                aria-current={selected ? "page" : undefined}
                className={`
                  group relative flex w-full items-center gap-3
                  rounded-xl px-3 py-3 text-sm font-medium
                  transition-all duration-200
                  ${
                    selected
                      ? "bg-[#F3E5BD] text-[#704713] shadow-sm font-semibold"
                      : "text-[#66533A] hover:bg-[#F8F3E8] hover:text-[#34200c]"
                  }
                  ${collapsed ? "justify-center" : ""}
                `}
              >
                <Icon
                  size={20}
                  className="shrink-0"
                  strokeWidth={selected ? 2.3 : 1.9}
                />

                {!collapsed && <span>{label}</span>}

                {selected && !collapsed && (
                  <span className="ml-auto h-2 w-2 rounded-full bg-[#B68A35]" />
                )}
              </button>
            );
          })}

          {!collapsed && filteredLinks.length === 0 && (
            <p className="px-3 py-4 text-center text-sm text-[#A18B69]">
              No menu found
            </p>
          )}
        </nav>

        {/* NOTIFICATIONS */}
        <div className="relative shrink-0 border-t border-[#EDE3D0] px-3 py-3">
          <button
            onClick={() => {
              setBell(!bell);
              setProfile(false);
            }}
            className={`
              flex w-full items-center gap-3 rounded-xl px-3 py-3
              text-sm text-[#66533A] transition
              hover:bg-[#F8F3E8]
              ${collapsed ? "justify-center" : ""}
            `}
          >
            <span className="relative">
              <Bell size={20} />
              <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-red-500" />
            </span>

            {!collapsed && <span>Notifications</span>}
          </button>

          {bell && (
            <div className="absolute bottom-16 left-full z-50 ml-2 w-72 rounded-xl border border-[#EDE3D0] bg-white p-2 text-sm text-[#34200c] shadow-xl">
              <p className="px-3 py-2 font-bold">Notifications</p>

              {[
                ["Payment received", "₹3,000 from Priya K."],
                ["Membership expiring", "5 plans end this week"],
                ["Locker assigned", "Aman Verma - L14"],
              ].map(([title, description]) => (
                <div
                  key={title}
                  className="rounded-lg px-3 py-2 transition hover:bg-[#F8F3E8]"
                >
                  <b className="block">{title}</b>
                  <small className="text-[#8B7355]">{description}</small>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* PROFILE */}
        <div className="relative shrink-0 border-t border-[#EDE3D0] p-3">
          <button
            onClick={() => {
              setProfile(!profile);
              setBell(false);
            }}
            className={`
              flex w-full items-center gap-3 rounded-xl p-2
              transition hover:bg-[#F8F3E8]
              ${collapsed ? "justify-center" : ""}
            `}
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#F3E5BD] font-bold text-[#704713]">
              A
            </span>

            {!collapsed && (
              <>
                <span className="flex-1 text-left">
                  <b className="block text-sm text-[#34200c]">Admin</b>
                  <small className="text-[11px] text-[#8B7355]">
                    Librarian
                  </small>
                </span>

                <ChevronDown
                  size={16}
                  className={`text-[#8B7355] transition-transform ${
                    profile ? "rotate-180" : ""
                  }`}
                />
              </>
            )}
          </button>

          {profile && (
            <div className="absolute bottom-16 left-full z-50 ml-2 w-48 rounded-xl border border-[#EDE3D0] bg-white p-2 text-sm text-[#34200c] shadow-xl">
              {[
                [User, "My Profile"],
                [Settings, "Settings"],
                [LogOut, "Log Out"],
              ].map(([Icon, title]) => (
                <button
                  key={title}
                  onClick={() => {
                    setProfile(false);
                    if (title === "My Profile") navigate("/profile");
                    if (title === "Settings") navigate("/settings");
                    if (title === "Log Out") {
                      clearAdminToken();
                      navigate("/admin-login", { replace: true });
                    }
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[#66533A] transition hover:bg-[#F8F3E8] hover:text-[#704713]"
                >
                  <Icon size={17} />
                  {title}
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* MOBILE OVERLAY */}
      {mobile && (
        <div
          onClick={() => setMobile(false)}
          className="fixed inset-0 z-30 bg-black/30 lg:hidden"
        />
      )}
    </>
  );
}
