import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MapPin, Plus, CheckCircle2, Wallet, Banknote, ShieldCheck, Lock } from "lucide-react";
import { toast } from "sonner";
import { useAppContext } from "../../context/AppContext";
import API from "../../api";
import { Img, EmptyState, btn, inr, inputCls, labelCls } from "../components/shop";

const RAZORPAY_KEY = import.meta.env.VITE_RAZORPAY_KEY || "rzp_test_RziTV0f7RSbzDC";
const EMPTY_ADDR = { fullName: "", phone: "", addressLine: "", city: "", state: "", pincode: "", country: "India" };

export default function Checkout() {
  const { cart, user, setAuthModalOpen, fetchUser, fetchCart } = useAppContext();
  const navigate = useNavigate();
  const [addrIdx, setAddrIdx] = useState(0);
  const [adding, setAdding] = useState(false);
  const [addr, setAddr] = useState(EMPTY_ADDR);
  const [savingAddr, setSavingAddr] = useState(false);
  const [method, setMethod] = useState<"online" | "cod">("online");
  const [placing, setPlacing] = useState(false);

  const subtotal = cart.reduce((a, i) => a + (i.price || 0) * (i.quantity || 1), 0);
  const addresses = user?.addresses || [];

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-10">
        <EmptyState icon={Lock} title="Sign in to check out" body="We'll save your address for faster checkout next time."
          action={<button onClick={() => setAuthModalOpen(true)} className={btn.primary}>Sign in</button>} />
      </div>
    );
  }
  if (!cart.length) {
    return (
      <div className="max-w-xl mx-auto px-4 py-10">
        <EmptyState title="Nothing to check out" body="Your cart is empty." action={<Link to="/products" className={btn.primary}>Shop products</Link>} />
      </div>
    );
  }

  const saveAddress = async () => {
    const pinOk = /^\d{6}$/.test(addr.pincode.trim());
    if (!addr.fullName || !addr.addressLine || !addr.city || !pinOk) {
      toast.error(pinOk ? "Please fill name, address and city" : "Enter a valid 6-digit pincode");
      return;
    }
    setSavingAddr(true);
    try {
      await API.post("/api/addresses", addr);
      await fetchUser();
      setAddrIdx(addresses.length);
      setAddr(EMPTY_ADDR);
      setAdding(false);
    } catch {
      toast.error("Couldn't save address");
    }
    setSavingAddr(false);
  };

  const done = async (msg: string) => {
    await fetchCart();
    toast.success(msg);
    navigate("/profile");
  };

  const placeOrder = async () => {
    const address = addresses[addrIdx];
    if (!address) { setAdding(true); toast.error("Add a delivery address first"); return; }
    setPlacing(true);
    try {
      const { data } = await API.post("/api/checkout", { address });
      const orderId = data.orderId;

      if (method === "cod") {
        await API.post("/api/payment/cod", { orderId });
        await done("Order placed! Pay when it arrives.");
        return;
      }

      const rzp = await API.post("/api/payment/create-order", { orderId }).catch((e) => {
        throw new Error(e.response?.data?.detail || "Online payment is unavailable right now. Choose Cash on Delivery.");
      });
      const Razorpay = (window as any).Razorpay;
      if (!Razorpay) throw new Error("Payment window failed to load. Check your connection or choose Cash on Delivery.");
      new Razorpay({
        key: RAZORPAY_KEY,
        amount: Math.round(rzp.data.amount * 100),
        currency: "INR",
        name: "sndropshipping",
        description: `Order #${String(orderId).slice(-8).toUpperCase()}`,
        order_id: rzp.data.razorpayOrderId,
        prefill: { name: user.name, email: user.email, contact: user.phone },
        theme: { color: "#d6246e" },
        handler: async (resp: any) => {
          try {
            await API.post("/api/payment/verify", { ...resp, orderId });
            await done("Payment successful — order placed!");
          } catch {
            toast.error("Payment received but verification failed. Contact support with your payment ID.");
          }
        },
        modal: { ondismiss: () => setPlacing(false) },
      }).open();
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || "Checkout failed");
      setPlacing(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-8 pb-28 lg:pb-8">
      <h1 className="text-xl sm:text-2xl font-extrabold text-ink mb-4">Checkout</h1>

      <div className="grid lg:grid-cols-[1fr_340px] gap-4 lg:gap-6 items-start">
        <div className="space-y-4">
          {/* Address */}
          <section className="bg-white border border-line rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-ink flex items-center gap-2"><MapPin className="w-4 h-4 text-brand-500" /> Delivery address</h2>
              {!adding && (
                <button onClick={() => setAdding(true)} className="text-sm font-bold text-brand-600 flex items-center gap-1"><Plus className="w-4 h-4" /> Add new</button>
              )}
            </div>

            {addresses.length > 0 && (
              <div className="space-y-2">
                {addresses.map((a: any, i: number) => (
                  <label key={i} className={`flex gap-3 p-3 rounded-xl border-2 cursor-pointer transition-colors ${addrIdx === i ? "border-brand-500 bg-brand-50/50" : "border-line hover:border-slate-300"}`}>
                    <input type="radio" name="addr" checked={addrIdx === i} onChange={() => setAddrIdx(i)} className="mt-1 accent-[#d6246e]" />
                    <div className="text-sm">
                      <p className="font-bold text-ink">{a.fullName} {a.phone && <span className="font-medium text-slate-500">· {a.phone}</span>}</p>
                      <p className="text-slate-600 mt-0.5">{a.addressLine}</p>
                      <p className="text-slate-600">{[a.city, a.state].filter(Boolean).join(", ")} – {a.pincode}</p>
                    </div>
                  </label>
                ))}
              </div>
            )}

            {(adding || addresses.length === 0) && (
              <div className="mt-3 grid sm:grid-cols-2 gap-3">
                {([
                  ["fullName", "Full name", "As on ID", "sm:col-span-1"],
                  ["phone", "Phone", "10-digit mobile", "sm:col-span-1"],
                  ["addressLine", "Address", "House no, street, area", "sm:col-span-2"],
                  ["city", "City", "City", ""],
                  ["state", "State", "State", ""],
                  ["pincode", "Pincode", "6 digits", ""],
                ] as const).map(([k, l, ph, span]) => (
                  <div key={k} className={span}>
                    <label className={labelCls} htmlFor={`addr-${k}`}>{l}</label>
                    <input id={`addr-${k}`} value={(addr as any)[k]} placeholder={ph}
                      inputMode={k === "pincode" || k === "phone" ? "numeric" : undefined}
                      onChange={(e) => setAddr({ ...addr, [k]: e.target.value })} className={inputCls} />
                  </div>
                ))}
                <div className="sm:col-span-2 flex gap-2">
                  <button onClick={saveAddress} disabled={savingAddr} className={`${btn.primary} h-11`}>{savingAddr ? "Saving…" : "Save address"}</button>
                  {addresses.length > 0 && <button onClick={() => setAdding(false)} className={btn.ghost}>Cancel</button>}
                </div>
              </div>
            )}
          </section>

          {/* Payment */}
          <section className="bg-white border border-line rounded-2xl p-4 sm:p-5">
            <h2 className="text-sm font-bold text-ink mb-3">Payment method</h2>
            <div className="space-y-2">
              {([
                ["online", Wallet, "Pay online", "UPI, cards, net banking — via Razorpay"],
                ["cod", Banknote, "Cash on delivery", "Pay when your order arrives"],
              ] as const).map(([id, Icon, title, sub]) => (
                <label key={id} className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-colors ${method === id ? "border-brand-500 bg-brand-50/50" : "border-line hover:border-slate-300"}`}>
                  <input type="radio" name="pay" checked={method === id} onChange={() => setMethod(id)} className="accent-[#d6246e]" />
                  <Icon className="w-5 h-5 text-slate-600" />
                  <div className="text-sm">
                    <p className="font-bold text-ink">{title}</p>
                    <p className="text-xs text-slate-500">{sub}</p>
                  </div>
                </label>
              ))}
            </div>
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
                  <p className="text-slate-500 mt-0.5">{[i.size, i.color].filter(Boolean).join(" · ")} {i.size || i.color ? "·" : ""} Qty {i.quantity}</p>
                </div>
                <p className="text-sm font-bold">{inr(i.price * i.quantity)}</p>
              </div>
            ))}
          </div>
          <dl className="space-y-2 text-sm mt-4 pt-4 border-t border-line">
            <div className="flex justify-between"><dt className="text-slate-600">Product total</dt><dd className="font-semibold">{inr(subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-600">Delivery</dt><dd className="font-semibold text-emerald-600">FREE</dd></div>
            <div className="flex justify-between pt-2 border-t border-line text-base"><dt className="font-bold">Order total</dt><dd className="font-extrabold">{inr(subtotal)}</dd></div>
          </dl>
          <button onClick={placeOrder} disabled={placing} className={`${btn.primary} w-full mt-4 hidden lg:flex`}>
            {placing ? "Placing order…" : method === "cod" ? "Place order" : `Pay ${inr(subtotal)}`}
          </button>
          <p className="flex items-center gap-1.5 text-xs text-slate-500 mt-3"><ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> 100% secure checkout</p>
        </aside>
      </div>

      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line p-3 flex items-center gap-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
        <div className="flex-1">
          <p className="text-lg font-extrabold text-ink leading-none">{inr(subtotal)}</p>
          <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-emerald-600" /> Free delivery</p>
        </div>
        <button onClick={placeOrder} disabled={placing} className={`${btn.primary} flex-1`}>
          {placing ? "Placing…" : method === "cod" ? "Place order" : "Pay now"}
        </button>
      </div>
    </div>
  );
}
