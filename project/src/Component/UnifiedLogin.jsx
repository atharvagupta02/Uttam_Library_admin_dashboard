import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import logo from "./photos/logo.PNG";
import { api, setAdminToken, setPortalToken } from "../services/api";

export default function UnifiedLogin() {
  const navigate = useNavigate();
  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const value = identity.trim();
    const normalizedPhone = value.replace(/\D/g, "").slice(-10);
    const isPhone =
      /^[+\d\s().-]+$/.test(value) && normalizedPhone.length === 10;
    try {
      if (isPhone) {
        const result = await api("/auth/student/login", {
          method: "POST",
          body: JSON.stringify({ phone: normalizedPhone, password }),
        });
        if (!result?.token)
          throw new Error("The server did not return a login token.");
        setPortalToken(result.token);
        navigate("/student-portal", { replace: true });
        return;
      }

      // Usernames are checked against both privileged account types. Never guess
      // if the same credentials successfully authenticate more than one role.
      const attempts = await Promise.allSettled([
        api("/auth/admin/login", {
          method: "POST",
          body: JSON.stringify({ username: value, password }),
        }),
        api("/auth/staff/login", {
          method: "POST",
          body: JSON.stringify({ username: value, password }),
        }),
      ]);
      const successes = attempts
        .map((item, index) =>
          item.status === "fulfilled" && item.value?.token
            ? { role: index === 0 ? "admin" : "staff", result: item.value }
            : null,
        )
        .filter(Boolean);
      if (successes.length > 1)
        throw new Error(
          "This username and password match more than one account. Ask the administrator to make usernames unique.",
        );
      if (successes.length === 1) {
        const { role, result } = successes[0];
        if (role === "admin") {
          setAdminToken(result.token);
          navigate("/admin", { replace: true });
        } else {
          setPortalToken(result.token);
          navigate("/staff", { replace: true });
        }
        return;
      }
      const rejected = attempts.find(
        (item) =>
          item.status === "rejected" &&
          !/invalid .*username|invalid username or password/i.test(
            item.reason?.message || "",
          ),
      );
      if (rejected) throw rejected.reason;
      throw new Error(
        "Invalid username or password. Please check your details and try again.",
      );
    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Unable to reach the library server. Check your connection and try again."
          : err.message || "Unable to sign in. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#faf5e8] px-3 py-8 sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[#ead9b5]/35 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -right-20 h-96 w-96 rounded-full bg-[#d8c39a]/25 blur-3xl" />
      <div className="relative grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-[#e8dcc0] bg-[#fffdf7] shadow-[0_24px_70px_rgba(70,48,12,0.12)] lg:grid-cols-[.88fr_1.12fr]">
        <section className="relative isolate flex min-h-[260px] flex-col justify-between overflow-hidden bg-[#2e1c0a] p-7 text-[#fffdf7] sm:p-10 lg:min-h-[600px]">
          <div className="pointer-events-none absolute -right-20 -top-24 -z-10 h-72 w-72 rounded-full border border-[#c99a37]/25" />
          <div>
            <div className="flex items-center gap-3">
              <div className="grid h-14 w-14 place-items-center rounded-2xl border border-[#d5b45f]/40 bg-[#fffdf7] p-1.5 shadow-lg">
                <img
                  src={logo}
                  alt="Uttam Library logo"
                  className="h-full w-full rounded-xl object-contain"
                />
              </div>
              <div>
                <p className="text-lg font-bold tracking-wide">Uttam Library</p>
                <p className="mt-0.5 text-xs tracking-[0.18em] text-[#d8c69f]">
                  LIBRARY MANAGEMENT SYSTEM
                </p>
              </div>
            </div>
            <div className="mt-12 max-w-sm sm:mt-20">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#c99a37]/35 bg-[#9a6a08]/15 px-3 py-1.5 text-xs font-medium text-[#f1d99d]">
                <ShieldCheck size={14} /> Secure library access
              </span>
              <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight sm:text-[2.5rem]">
                One sign-in for your library workspace.
              </h1>
              <p className="mt-4 max-w-xs text-sm leading-6 text-[#d8cdb8]">
                Use your administrator or staff username, or your registered
                student mobile number.
              </p>
            </div>
          </div>
          <div className="mt-10 flex items-center gap-3 border-t border-white/10 pt-5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#9a6a08]/25 text-[#f1d99d]">
              <LockKeyhole size={17} />
            </div>
            <p className="text-xs leading-5 text-[#cdbf9f]">
              Secure access to your Uttam Library account.
              <span className="block text-[#9f906f]">
                Administrator, staff and student portals.
              </span>
            </p>
          </div>
        </section>
        <section className="flex items-center justify-center p-6 sm:p-10 lg:p-12">
          <div className="w-full max-w-md">
            <div className="mb-8">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9a6a08]">
                Welcome to Uttam Library
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#2e1c0a]">
                Sign in
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#7d6a50]">
                Enter your username or registered mobile number to continue.
              </p>
            </div>
            <form onSubmit={submit} autoComplete="off" className="space-y-5">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-[#4a3820]">
                  Username or registered mobile number
                </span>
                <span className="flex h-12 items-center gap-3 rounded-xl border border-[#e8dcc0] bg-white px-3.5 transition focus-within:border-[#9a6a08] focus-within:ring-4 focus-within:ring-[#e8c35a]/20">
                  <UserRound size={18} className="shrink-0 text-[#9a8050]" />
                  <input
                    required
                    autoComplete="username"
                    inputMode="text"
                    maxLength={80}
                    value={identity}
                    onChange={(e) => setIdentity(e.target.value)}
                    placeholder="Enter username or 10-digit mobile number"
                    className="h-full min-w-0 flex-1 bg-transparent text-sm text-[#2e1c0a] outline-none placeholder:text-[#b3a58d]"
                  />
                </span>
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-[#4a3820]">
                  Password
                </span>
                <span className="flex h-12 items-center gap-3 rounded-xl border border-[#e8dcc0] bg-white px-3.5 transition focus-within:border-[#9a6a08] focus-within:ring-4 focus-within:ring-[#e8c35a]/20">
                  <LockKeyhole size={18} className="shrink-0 text-[#9a8050]" />
                  <input
                    required
                    autoComplete="current-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="h-full min-w-0 flex-1 bg-transparent text-sm text-[#2e1c0a] outline-none placeholder:text-[#b3a58d]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#8a7654] hover:bg-[#faf5e8]"
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </span>
              </label>
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#e8c7bd] bg-[#fff3ef] px-4 py-3 text-sm leading-5 text-[#a33b2b]"
                >
                  {error}
                </div>
              )}
              <button
                type="submit"
                disabled={busy || !identity.trim() || !password}
                className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#a8750b] to-[#8d5d06] px-5 text-sm font-bold text-white shadow-[0_8px_18px_rgba(154,106,8,0.22)] transition hover:-translate-y-0.5 hover:from-[#936408] hover:to-[#754b04] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? "Signing in…" : "Sign in securely"}
                {!busy && (
                  <ArrowRight
                    size={17}
                    className="transition-transform group-hover:translate-x-1"
                  />
                )}
              </button>
            </form>
            <div className="mt-7 flex items-start gap-2.5 border-t border-[#eee5d3] pt-5 text-xs leading-5 text-[#8a7a60]">
              <ShieldCheck
                size={16}
                className="mt-0.5 shrink-0 text-[#9a6a08]"
              />
              <p>
                Administrators and staff use their usernames. Students use the
                mobile number registered with the library. Student portal access
                must first be enabled by library staff.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
