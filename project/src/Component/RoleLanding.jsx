import React from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  ShieldCheck,
  Users,
  GraduationCap,
  ArrowRight,
  LibraryBig,
} from "lucide-react";
import logo from "./photos/logo.PNG";

const roles = [
  {
    title: "Administrator",
    description:
      "Manage library operations, memberships, staff, payments and reports.",
    action: "Administrator login",
    path: "/admin-login",
    Icon: ShieldCheck,
  },
  {
    title: "Staff",
    description:
      "Manage student services, attendance, payments and membership renewals.",
    action: "Staff login",
    path: "/staff-login",
    Icon: Users,
  },
  {
    title: "Student",
    description:
      "View your profile, membership, attendance and payment records.",
    action: "Student login",
    path: "/student-login",
    Icon: GraduationCap,
  },
];

export default function RoleLanding() {
  const navigate = useNavigate();
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#faf8f2] px-4 py-10 text-[#34200c] sm:px-6 lg:py-16">
      <div className="pointer-events-none absolute -left-28 -top-28 h-80 w-80 rounded-full bg-[#ead9b5]/35 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-20 h-96 w-96 rounded-full bg-[#d8c39a]/25 blur-3xl" />
      <div className="relative mx-auto flex min-h-[calc(100vh-5rem)] max-w-6xl flex-col">
        <header className="flex items-center justify-center gap-3 sm:justify-start">
          <img
            src={logo}
            alt="Uttam Library"
            className="h-12 w-12 rounded-full border border-[#dfcda8] object-cover shadow-sm"
          />
          <div>
            <p className="text-lg font-bold tracking-tight text-[#704713]">
              Uttam Library
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-[.19em] text-[#9a8050]">
              Library Management System
            </p>
          </div>
        </header>
        <main className="flex flex-1 flex-col justify-center py-12">
          <div className="mx-auto mb-10 max-w-2xl text-center">
            <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl border border-[#e7d8b8] bg-[#fffdf7] text-[#9a6a08] shadow-sm">
              <LibraryBig size={27} />
            </div>
            <p className="text-xs font-bold uppercase tracking-[.24em] text-[#9a6a08]">
              A better way to learn
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#34200c] sm:text-5xl">
              Welcome to Uttam Library
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-[#806e54] sm:text-base">
              Choose your account type to continue to your secure library
              workspace.
            </p>
          </div>
          <div className="mx-auto grid w-full max-w-5xl gap-5 md:grid-cols-3">
            {roles.map(({ title, description, action, path, Icon }) => (
              <button
                key={title}
                type="button"
                onClick={() => navigate(path)}
                className="group flex min-h-[265px] flex-col rounded-2xl border border-[#e8dcc0] bg-[#fffdf7] p-6 text-left shadow-[0_8px_28px_rgba(70,48,12,0.06)] transition duration-200 hover:-translate-y-1 hover:border-[#c9aa6a] hover:shadow-[0_18px_40px_rgba(70,48,12,0.12)] focus:outline-none focus:ring-4 focus:ring-[#e8c35a]/25"
              >
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-[#f4ead2] text-[#8d641b] transition group-hover:bg-[#ead9b5]">
                  <Icon size={24} />
                </span>
                <span className="mt-6 text-xl font-bold text-[#4a3217]">
                  {title}
                </span>
                <span className="mt-2 flex-1 text-sm leading-6 text-[#806e54]">
                  {description}
                </span>
                <span className="mt-6 flex items-center justify-between border-t border-[#eee5d3] pt-4 text-sm font-bold text-[#8d641b]">
                  {action}
                  <ArrowRight
                    size={17}
                    className="transition group-hover:translate-x-1"
                  />
                </span>
              </button>
            ))}
          </div>
        </main>
        <footer className="border-t border-[#e9dfcb] pt-5 text-center text-xs text-[#9a8b72]">
          © {new Date().getFullYear()} Uttam Library. Secure access for
          administrators, staff and students.
        </footer>
      </div>
    </div>
  );
}
