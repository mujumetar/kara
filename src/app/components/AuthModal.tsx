import { useEffect, useState } from "react";
import { X, Eye, EyeOff, ArrowLeft, MailCheck } from "lucide-react";
import { toast } from "sonner";
import API from "../../api";
import { useAppContext } from "../../context/AppContext";
import { Logo, btn, inputCls, labelCls } from "./shop";

type Mode = "login" | "register" | "forgot" | "reset";

const COPY: Record<Mode, { title: string; sub: string; cta: string }> = {
  login: { title: "Sign in to continue", sub: "Track orders, save addresses and check out faster.", cta: "Sign in" },
  register: { title: "Create your account", sub: "It takes less than a minute.", cta: "Create account" },
  forgot: { title: "Forgot your password?", sub: "Enter your email and we'll send you a 6-digit code.", cta: "Send code" },
  reset: { title: "Set a new password", sub: "", cta: "Save & sign in" },
};

export default function AuthModal() {
  const { isAuthModalOpen, setAuthModalOpen, signIn } = useAppContext();
  const [mode, setMode] = useState<Mode>("login");
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "", code: "" });
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setAuthModalOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, []);

  if (!isAuthModalOpen) return null;

  const go = (m: Mode) => { setMode(m); setForm((f) => ({ ...f, password: "", code: "" })); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "login") {
        const { data } = await API.post("/api/login", { email: form.email, password: form.password });
        await signIn(data.token);
        toast.success("Welcome back!");
        setAuthModalOpen(false);
      } else if (mode === "register") {
        const { data } = await API.post("/api/register", { name: form.name, email: form.email, password: form.password, phone: form.phone });
        await signIn(data.token);
        toast.success("Account created — welcome!");
        setAuthModalOpen(false);
      } else if (mode === "forgot") {
        await API.post("/api/auth/forgot", { email: form.email });
        toast.success("If that email has an account, a code is on its way.");
        go("reset");
      } else {
        const { data } = await API.post("/api/auth/reset", { email: form.email, code: form.code, password: form.password });
        await signIn(data.token);
        toast.success("Password updated — you're signed in.");
        setAuthModalOpen(false);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const field = (k: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`auth-${k}`} className={labelCls}>{label}</label>
      <input id={`auth-${k}`} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className={inputCls} {...props} />
    </div>
  );

  const passwordField = (label: string, autoComplete: string) => (
    <div>
      <div className="flex items-center justify-between">
        <label htmlFor="auth-password" className={labelCls}>{label}</label>
        {mode === "login" && <button type="button" onClick={() => go("forgot")} className="text-xs font-bold text-brand-600 mb-1.5">Forgot password?</button>}
      </div>
      <div className="relative">
        <input id="auth-password" type={show ? "text" : "password"} value={form.password} placeholder={mode === "login" ? "••••••••" : "At least 6 characters"}
          autoComplete={autoComplete} required minLength={mode === "login" ? undefined : 6}
          onChange={(e) => setForm({ ...form, password: e.target.value })} className={`${inputCls} pr-11`} />
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}
          className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-700">
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );

  const c = COPY[mode];

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-ink/50 backdrop-blur-[2px]" onClick={() => setAuthModalOpen(false)}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={c.title}
        className="relative w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
        <button type="button" onClick={() => setAuthModalOpen(false)} aria-label="Close"
          className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100">
          <X className="w-5 h-5" />
        </button>
        {(mode === "forgot" || mode === "reset") ? (
          <button type="button" onClick={() => go("login")} className="flex items-center gap-1 text-sm font-semibold text-slate-600 hover:text-ink">
            <ArrowLeft className="w-4 h-4" /> Back to sign in
          </button>
        ) : <Logo />}

        <h2 className="mt-5 text-xl font-extrabold text-ink">{c.title}</h2>
        {mode === "reset" ? (
          <p className="text-sm text-slate-500 mt-1 flex items-start gap-1.5"><MailCheck className="w-4 h-4 mt-0.5 text-emerald-600 shrink-0" /> Enter the 6-digit code we emailed to <b className="text-ink">{form.email}</b>.</p>
        ) : <p className="text-sm text-slate-500 mt-1">{c.sub}</p>}

        <div className="mt-5 space-y-3.5">
          {mode === "register" && field("name", "Full name", { placeholder: "Your name", autoComplete: "name", required: true })}
          {mode === "register" && field("phone", "Mobile number", { placeholder: "10-digit mobile", inputMode: "tel", autoComplete: "tel" })}
          {mode !== "reset" && field("email", "Email", { type: "email", placeholder: "you@example.com", autoComplete: "email", required: true })}
          {mode === "reset" && field("code", "6-digit code", { inputMode: "numeric", autoComplete: "one-time-code", maxLength: 6, pattern: "\\d{6}", placeholder: "123456", required: true })}
          {mode === "login" && passwordField("Password", "current-password")}
          {(mode === "register" || mode === "reset") && passwordField(mode === "reset" ? "New password" : "Password", "new-password")}
        </div>

        <button type="submit" disabled={loading} className={`${btn.primary} w-full mt-6`}>{loading ? "Please wait…" : c.cta}</button>

        {mode === "reset" && (
          <button type="button" onClick={() => go("forgot")} className="w-full text-sm font-semibold text-slate-600 mt-3">Didn't get it? Send a new code</button>
        )}
        {(mode === "login" || mode === "register") && (
          <p className="text-sm text-slate-600 text-center mt-4">
            {mode === "login" ? "New here? " : "Already have an account? "}
            <button type="button" onClick={() => go(mode === "login" ? "register" : "login")} className="font-bold text-brand-600">
              {mode === "login" ? "Create an account" : "Sign in"}
            </button>
          </p>
        )}
      </form>
    </div>
  );
}
