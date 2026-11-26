import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MapPin, Plus, CheckCircle2, Wallet, Banknote, ShieldCheck, Lock } from "lucide-react";
import { toast } from "sonner";
import { useAppContext } from "../../context/AppContext";
import API from "../../api";
import { payWithRazorpay } from "../../lib/razorpay";
import { Img, EmptyState, btn, inr, inputCls, labelCls } from "../components/shop";

const EMPTY_ADDR = { fullName: "", phone: "", addressLine: "", city: "", state: "", pincode: "", country: "India" };
type Addr = typeof EMPTY_ADDR;

export default function Checkout() {
  const { cart, user, setAuthModalOpen, fetchCart, fetchUser, settings } = useAppContext();
  const navigate = useNavigate();
  const addresses: Addr[] = (user?.addresses || []) as Addr[];
  const [addrIdx, setAddrIdx] = useState(0);
  const [adding, setAdding] = useState(false);
  const [addr, setAddr] = useState<Addr>({ ...EMPTY_ADDR, fullName: user?.name || "", phone: user?.phone || "" });
  const [phone, setPhone] = useState("");
  const [method, setMethod] = useState<"online" | "cod">(settings.onlineEnabled ? "online" : "cod");
  const [placing, setPlacing] = useState(false);

  useEffect(() => { if (!settings.onlineEnabled) setMethod("cod"); else if (!settings.codEnabled) setMethod("online"); }, [settings]);
  useEffect(() => { if (user) setAddr((a) => ({ ...a, fullName: a.fullName || user.name || "", phone: a.phone || user.phone || "" })); }, [user?._id]);

  const subtotal = cart.reduce((a, i) => a + (i.price || 0) * (i.quantity || 1), 0);
  const codFee = method === "cod" ? settings.codFee || 0 : 0;
  const total = subtotal + codFee;
  const useNew = adding || addresses.length === 0;
  const selected = useNew ? null : addresses[addrIdx];
  const needsPhone = !!selected && !/\d{10}/.test(String(selected.phone || "").replace(/\D/g, "")) && !/\d{10}/.test(String(user?.phone || "").replace(/\D/g, ""));

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-10">
        <EmptyState icon={Lock} title="Sign in to check out" body="We'll save your address for faster checkout next time."
          action={<button onClick={() => setAuthModalOpen(true)} className={btn.primary}>Sign in</button>} />
      </div>
    );
  }
  if (!cart.length && !placing) {
    return (
      <div className="max-w-xl mx-auto px-4 py-10">
        <EmptyState title="Nothing to check out" body="Your cart is empty." action={<Link to="/products" className={btn.primary}>Shop products</Link>} />
      </div>
    );
  }

  const validate = (a: Addr) => {
    if (!a.fullName.trim() || !a.addressLine.trim() || !a.city.trim()) return "Please complete your name, address and city";
    if (!/^\d{6}$/.test(a.pincode.trim())) return "Enter a valid 6-digit pincode";
    if (!/^\d{10}$/.test(String(a.phone || "").replace(/\D/g, "").slice(-10))) return "Enter a 10-digit mobile number for delivery updates";
    return "";
  };

  const placeOrder = async () => {
    const address: Addr = useNew ? addr : { ...EMPTY_ADDR, ...selected!, phone: needsPhone ? phone : selected!.phone || user.phone || "" };
    const problem = validate(address);
    if (problem) { toast.error(problem); return; }

    setPlacing(true);
    try {
      const { data } = await API.post("/api/checkout", { address, paymentMethod: method });
      fetchUser(); // the server saved this address

      if (data.paymentMethod === "cod") {
        await fetchCart();
        navigate(`/orders/${data.orderId}?placed=1`, { replace: true });
        return;
      }

      const result = await payWithRazorpay(data);
      if (result.status === "paid") {
        await fetchCart();
        navigate(`/orders/${result.orderId}?placed=1`, { replace: true });
      } else if (result.status === "failed") {
        toast.error(result.reason, { description: "If money was deducted, your order will update automatically." });
        navigate(`/orders/${result.orderId}`);
      } else {
        toast("Payment not completed", { description: "Your items are still in your cart. You can pay again whenever you're ready." });
        setPlacing(false);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || "Checkout failed");
      setPlacing(false);
    }
  };

  const ctaLabel = placing ? "Please wait…" : method === "cod" ? `Place order · ${inr(total)}` : `Pay ${inr(total)}`;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-8 pb-28 lg:pb-8">
      <h1 className="text-xl sm:text-2xl font-extrabold text-ink mb-4">Checkout</h1>

      <div className="grid lg:grid-cols-[1fr_340px] gap-4 lg:gap-6 items-start">
        <div className="space-y-4">
          {/* Address */}
          <section className="bg-white border border-line rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-ink flex items-center gap-2"><MapPin className="w-4 h-4 text-brand-500" /> Delivery address</h2>
              {addresses.length > 0 && (
                <button onClick={() => setAdding(!adding)} className="text-sm font-bold text-brand-600 flex items-center gap-1">
                  {adding ? "Use a saved address" : <><Plus className="w-4 h-4" /> New address</>}
                </button>
              )}
            </div>

            {!useNew && (
              <div className="space-y-2">
                {addresses.map((a, i) => (
                  <label key={i} className={`flex gap-3 p-3 rounded-xl border-2 cursor-pointer transition-colors ${addrIdx === i ? "border-brand-500 bg-brand-50/50" : "border-line hover:border-slate-300"}`}>
                    <input type="radio" name="addr" checked={addrIdx === i} onChange={() => setAddrIdx(i)} className="mt-1 accent-[#d6246e]" />
                    <div className="text-sm">
                      <p className="font-bold text-ink">{a.fullName} {a.phone && <span className="font-medium text-slate-500">· {a.phone}</span>}</p>
                      <p className="text-slate-600 mt-0.5">{a.addressLine}</p>
                      <p className="text-slate-600">{[a.city, a.state].filter(Boolean).join(", ")} – {a.pincode}</p>
                    </div>
                  </label>
                ))}
                {needsPhone && (
                  <div className="pt-2">
                    <label className={labelCls} htmlFor="co-phone">Mobile number for delivery</label>
                    <input id="co-phone" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="10-digit mobile" className={inputCls} />
                  </div>
                )}
              </div>
            )}

            {useNew && (
              <div className="grid sm:grid-cols-2 gap-3">
                {([
                  ["fullName", "Full name", "As on ID", "", "name"],
                  ["phone", "Mobile number", "10-digit mobile", "", "tel"],
                  ["addressLine", "Address", "House no, street, area, landmark", "sm:col-span-2", "street-address"],
                  ["city", "City", "City", "", "address-level2"],
                  ["state", "State", "State", "", "address-level1"],
                  ["pincode", "Pincode", "6 digits", "", "postal-code"],
                ] as const).map(([k, l, ph, span, ac]) => (
                  <div key={k} className={span}>
                    <label className={labelCls} htmlFor={`addr-${k}`}>{l}</label>
                    <input id={`addr-${k}`} value={addr[k]} placeholder={ph} autoComplete={ac}
                      inputMode={k === "pincode" ? "numeric" : k === "phone" ? "tel" : undefined}
                      onChange={(e) => setAddr({ ...addr, [k]: e.target.value })} className={inputCls} />
                  </div>
                ))}
                <p className="sm:col-span-2 text-xs text-slate-500">We'll save this address for next time.</p>
              </div>
            )}
          </section>

          {/* Payment */}
          <section className="bg-white border border-line rounded-2xl p-4 sm:p-5">
            <h2 className="text-sm font-bold text-ink mb-3">Payment method</h2>
            <div className="space-y-2">
              {settings.onlineEnabled && (
                <PayOption id="online" current={method} onChange={setMethod} Icon={Wallet} title="Pay online" sub="UPI, cards, net banking & wallets — secured by Razorpay" />
              )}
              {settings.codEnabled && (
                <PayOption id="cod" current={method} onChange={setMethod} Icon={Banknote} title="Cash on delivery"
                  sub={settings.codFee ? `Pay when it arrives · ${inr(settings.codFee)} COD charge` : "Pay when your order arrives"} />
              )}
            </div>
            {settings.razorpayMode === "test" && method === "online" && (
              <p className="mt-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">Test mode: no real money is charged. Use Razorpay test cards/UPI.</p>
            )}
          </section>
        </div>

        <aside className="bg-white border border-line rounded-2xl p-4 sm:p-5 lg:sticky lg:top-36">
          <h2 className="text-sm font-bold text-ink mb-3">Order summary</h2>
          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {cart.map((i) => (
              <div key={i.key || i.productId} className="flex gap-3">
                <div className="w-12 h-14 rounded-md overflow-hidden bg-slate-50 shrink-0"><Img src={i.image} alt={i.title} className="w-full h-full object-cover" /></div>
                <div className="flex-1 min-w-0 text-xs">
                  <p className="text-slate-700 line-clamp-2">{i.title}</p>
                  <p className="text-slate-500 mt-0.5">{[i.size, i.color, `Qty ${i.quantity}`].filter(Boolean).join(" · ")}</p>
                </div>
                <p className="text-sm font-bold">{inr(i.price * i.quantity)}</p>
              </div>
            ))}
          </div>
          <dl className="space-y-2 text-sm mt-4 pt-4 border-t border-line">
            <div className="flex justify-between"><dt className="text-slate-600">Product total</dt><dd className="font-semibold">{inr(subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-600">Delivery</dt><dd className="font-semibold text-emerald-600">FREE</dd></div>
            {codFee > 0 && <div className="flex justify-between"><dt className="text-slate-600">COD charge</dt><dd className="font-semibold">{inr(codFee)}</dd></div>}
            <div className="flex justify-between pt-2 border-t border-line text-base"><dt className="font-bold">Order total</dt><dd className="font-extrabold">{inr(total)}</dd></div>
          </dl>
          <div className="hidden lg:block mt-4"><button onClick={placeOrder} disabled={placing} className={`${btn.primary} w-full`}>{ctaLabel}</button></div>
          <p className="flex items-center gap-1.5 text-xs text-slate-500 mt-3"><ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> 100% secure checkout</p>
        </aside>
      </div>

      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line p-3 flex items-center gap-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
        <div className="flex-1">
          <p className="text-lg font-extrabold text-ink leading-none">{inr(total)}</p>
          <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-emerald-600" /> Free delivery</p>
        </div>
        <button onClick={placeOrder} disabled={placing} className={`${btn.primary} flex-1`}>{placing ? "Please wait…" : method === "cod" ? "Place order" : "Pay now"}</button>
      </div>
    </div>
  );
}

function PayOption({ id, current, onChange, Icon, title, sub }: { id: "online" | "cod"; current: string; onChange: (v: "online" | "cod") => void; Icon: any; title: string; sub: string }) {
  return (
    <label className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-colors ${current === id ? "border-brand-500 bg-brand-50/50" : "border-line hover:border-slate-300"}`}>
      <input type="radio" name="pay" checked={current === id} onChange={() => onChange(id)} className="accent-[#d6246e]" />
      <Icon className="w-5 h-5 text-slate-600 shrink-0" />
      <div className="text-sm">
        <p className="font-bold text-ink">{title}</p>
        <p className="text-xs text-slate-500">{sub}</p>
      </div>
    </label>
  );
}
