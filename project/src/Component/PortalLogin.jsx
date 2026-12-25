import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import {
  api,
  getPortalToken,
  isTokenValid,
  setPortalToken,
} from "../services/api";

export default function PortalLogin({ role }) {
  const isStudent = role === "student";
  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const token = getPortalToken();
  const destination = isStudent ? "/student-portal" : "/staff";

  if (isTokenValid(token, role)) return <Navigate to={destination} replace />;

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const payload = isStudent
        ? { phone: identity.replace(/\D/g, "").slice(-10), password }
        : { username: identity.trim(), password };
      const result = await api(`/auth/${role}/login`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (!result?.token)
        throw new Error(
          "The server did not return a login token. Please contact the administrator.",
        );
      setPortalToken(result.token);
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || "Unable to sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const title = isStudent ? "Student portal" : "Staff portal";
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#faf5e8] px-4 py-8">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-[28px] border border-[#e8dcc0] bg-[#fffdf7] shadow-[0_24px_70px_rgba(70,48,12,0.12)] md:grid-cols-[.85fr_1.15fr]">
        <section className="flex flex-col justify-between bg-[#2e1c0a] p-8 text-[#fffdf7] md:min-h-[500px] md:p-10">
          <div>
            <div className="flex items-center gap-3">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#fffdf7] text-[#936408]">
                <BookOpen size={25} />
              </div>
              <div>
                <p className="font-bold">Uttam Library</p>
                <p className="text-[10px] tracking-[.16em] text-[#d8c69f]">
                  LIBRARY MANAGEMENT SYSTEM
                </p>
              </div>
            </div>
            <p className="mt-16 text-xs font-bold uppercase tracking-[.2em] text-[#e6c978]">
              {title}
            </p>
            <h1 className="mt-3 text-3xl font-bold leading-tight">
              Welcome to your library workspace.
            </h1>
            <p className="mt-4 text-sm leading-6 text-[#d8cdb8]">
              Sign in with the account created for you by the library.
            </p>
          </div>
          <div className="mt-10 flex items-center gap-3 border-t border-white/10 pt-5 text-xs leading-5 text-[#cdbf9f]">
            <ShieldCheck size={18} className="shrink-0 text-[#e6c978]" />
            Secure access to your Uttam Library account.
          </div>
        </section>
        <section className="flex items-center justify-center p-7 sm:p-10">
          <div className="w-full max-w-md">
            <p className="text-xs font-bold uppercase tracking-[.2em] text-[#9a6a08]">
              {isStudent ? "Student sign in" : "Staff sign in"}
            </p>
            <h2 className="mt-2 text-3xl font-bold text-[#2e1c0a]">Sign in</h2>
            <p className="mt-2 text-sm leading-6 text-[#7d6a50]">
              {isStudent
                ? "Use the 10-digit mobile number registered with the library and the password given by staff."
                : "Enter the staff username and password created by the administrator."}
            </p>
            <form
              onSubmit={submit}
              autoComplete="off"
              className="mt-8 space-y-5"
            >
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-[#4a3820]">
                  {isStudent ? "Registered mobile number" : "Username"}
                </span>
                <span className="flex h-12 items-center gap-3 rounded-xl border border-[#e8dcc0] bg-white px-3.5 focus-within:border-[#9a6a08] focus-within:ring-4 focus-within:ring-[#e8c35a]/20">
                  <UserRound size={18} className="shrink-0 text-[#9a8050]" />
                  <input
                    required
                    autoComplete="off"
                    inputMode={isStudent ? "numeric" : "text"}
                    maxLength={isStudent ? 10 : 80}
                    value={identity}
                    onChange={(e) =>
                      setIdentity(
                        isStudent
                          ? e.target.value.replace(/\D/g, "").slice(0, 10)
                          : e.target.value,
                      )
                    }
                    placeholder={
                      isStudent
                        ? "Enter registered mobile number"
                        : "Enter staff username"
                    }
                    className="h-full min-w-0 flex-1 bg-transparent text-sm text-[#2e1c0a] outline-none placeholder:text-[#b3a58d]"
                  />
                </span>
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-[#4a3820]">
                  Password
                </span>
                <span className="flex h-12 items-center gap-3 rounded-xl border border-[#e8dcc0] bg-white px-3.5 focus-within:border-[#9a6a08] focus-within:ring-4 focus-within:ring-[#e8c35a]/20">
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
                    className="text-xs font-semibold text-[#8a7654]"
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
                className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#a8750b] to-[#8d5d06] px-5 text-sm font-bold text-white shadow-[0_8px_18px_rgba(154,106,8,0.22)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? "Signing in…" : "Sign in securely"}
                {!busy && <ArrowRight size={17} />}
              </button>
            </form>
            <p className="mt-7 border-t border-[#eee5d3] pt-5 text-xs leading-5 text-[#8a7a60]">
              {isStudent
                ? "Don't have portal access? Ask library staff to enable your student login."
                : "Staff login credentials are provided by the library administrator."}
            </p>
            <div className="mt-4 flex gap-4 text-xs font-semibold text-[#936408]">
              <a href="/admin-login">Administrator login</a>
              {isStudent ? (
                <a href="/staff-login">Staff login</a>
              ) : (
                <a href="/student-login">Student login</a>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
