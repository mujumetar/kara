import { useEffect, useState } from "react";
import { X, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import API from "../../api";
import { useAppContext } from "../../context/AppContext";
import { Logo, btn, inputCls, labelCls } from "./shop";

export default function AuthModal() {
  const { isAuthModalOpen, setAuthModalOpen, fetchUser } = useAppContext();
  const [isLogin, setIsLogin] = useState(true);
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "" });
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setAuthModalOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, []);

  if (!isAuthModalOpen) return null;

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!form.email || !form.password || (!isLogin && !form.name)) return toast.error("Please fill all required fields");
    setLoading(true);
    try {
      if (!isLogin) {
        await API.post("/api/register", { name: form.name, email: form.email, password: form.password, phone: form.phone });
      }
      // Sign straight in after registering — no second step
      const res = await API.post("/api/login", { email: form.email, password: form.password });
      localStorage.setItem("token", res.data.token);
      await fetchUser();
      toast.success(isLogin ? "Welcome back!" : "Account created — welcome!");
      setAuthModalOpen(false);
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Something went wrong");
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

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-ink/50 backdrop-blur-[2px]" onClick={() => setAuthModalOpen(false)}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={isLogin ? "Sign in" : "Create account"}
        className="relative w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
        <button type="button" onClick={() => setAuthModalOpen(false)} aria-label="Close"
          className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100">
          <X className="w-5 h-5" />
        </button>
        <Logo />
        <h2 className="mt-5 text-xl font-extrabold text-ink">{isLogin ? "Sign in to continue" : "Create your account"}</h2>
        <p className="text-sm text-slate-500 mt-1">{isLogin ? "Track orders, save addresses and check out faster." : "It takes less than a minute."}</p>

        <div className="mt-5 space-y-3.5">
          {!isLogin && field("name", "Full name", { placeholder: "Your name", autoComplete: "name" })}
          {!isLogin && field("phone", "Mobile number (optional)", { placeholder: "10-digit mobile", inputMode: "tel", autoComplete: "tel" })}
          {field("email", "Email", { type: "email", placeholder: "you@example.com", autoComplete: "email" })}
          <div>
            <label htmlFor="auth-password" className={labelCls}>Password</label>
            <div className="relative">
              <input id="auth-password" type={show ? "text" : "password"} value={form.password} placeholder="••••••••"
                autoComplete={isLogin ? "current-password" : "new-password"}
                onChange={(e) => setForm({ ...form, password: e.target.value })} className={`${inputCls} pr-11`} />
              <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}
                className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-700">
                {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        <button type="submit" disabled={loading} className={`${btn.primary} w-full mt-6`}>
          {loading ? "Please wait…" : isLogin ? "Sign in" : "Create account"}
        </button>
        <p className="text-sm text-slate-600 text-center mt-4">
          {isLogin ? "New here? " : "Already have an account? "}
          <button type="button" onClick={() => setIsLogin(!isLogin)} className="font-bold text-brand-600">{isLogin ? "Create an account" : "Sign in"}</button>
        </p>
      </form>
    </div>
  );
}
