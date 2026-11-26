import { Link, useNavigate } from "react-router-dom";
import { Trash2, Plus, Minus, ShoppingBag, ShieldCheck } from "lucide-react";
import { useAppContext, cartKey } from "../../context/AppContext";
import { Img, EmptyState, btn, inr } from "../components/shop";

export default function Cart() {
  const { cart, removeFromCart, updateQuantity, user, setAuthModalOpen } = useAppContext();
  const navigate = useNavigate();
  const count = cart.reduce((a, i) => a + (i.quantity || 1), 0);
  const subtotal = cart.reduce((a, i) => a + (i.price || 0) * (i.quantity || 1), 0);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-10">
        <EmptyState icon={ShoppingBag} title="Sign in to see your cart" body="Your cart is saved to your account so it's there on every device."
          action={<button onClick={() => setAuthModalOpen(true)} className={btn.primary}>Sign in</button>} />
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-10">
        <EmptyState icon={ShoppingBag} title="Your cart is empty" body="Find something you love — new products are added every day."
          action={<Link to="/products" className={btn.primary}>Start shopping</Link>} />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-8 pb-28 lg:pb-8">
      <h1 className="text-xl sm:text-2xl font-extrabold text-ink mb-4">Cart <span className="text-slate-400 font-semibold text-base">({count} item{count === 1 ? "" : "s"})</span></h1>

      <div className="grid lg:grid-cols-[1fr_340px] gap-4 lg:gap-6 items-start">
        <div className="space-y-3">
          {cart.map((item) => {
            const key = cartKey(item);
            return (
              <div key={key} className="bg-white border border-line rounded-2xl p-3 sm:p-4 flex gap-3">
                <Link to={`/products/${item.productId}`} className="w-20 h-24 sm:w-24 sm:h-28 rounded-lg overflow-hidden bg-slate-50 shrink-0">
                  <Img src={item.image} alt={item.title} className="w-full h-full object-cover" />
                </Link>
                <div className="flex-1 min-w-0 flex flex-col">
                  <div className="flex gap-2">
                    <Link to={`/products/${item.productId}`} className="flex-1 text-sm text-slate-700 leading-snug line-clamp-2">{item.title}</Link>
                    <button onClick={() => removeFromCart(key)} aria-label="Remove item"
                      className="w-8 h-8 -mt-1 -mr-1 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {(item.size || item.color) && (
                    <p className="text-xs text-slate-500 mt-1">
                      {[item.size && `Size: ${item.size}`, item.color && `Colour: ${item.color}`].filter(Boolean).join(" · ")}
                    </p>
                  )}
                  <div className="mt-auto pt-2 flex items-center justify-between gap-2">
                    <div className="flex items-center border border-line rounded-full">
                      <button onClick={() => updateQuantity(key, -1)} disabled={item.quantity <= 1} aria-label="Decrease"
                        className="w-8 h-8 flex items-center justify-center text-slate-600 disabled:opacity-30"><Minus className="w-3.5 h-3.5" /></button>
                      <span className="w-7 text-center text-sm font-bold">{item.quantity}</span>
                      <button onClick={() => updateQuantity(key, 1)} aria-label="Increase"
                        className="w-8 h-8 flex items-center justify-center text-slate-600"><Plus className="w-3.5 h-3.5" /></button>
                    </div>
                    <p className="font-extrabold text-ink">{inr(item.price * item.quantity)}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <aside className="bg-white border border-line rounded-2xl p-4 sm:p-5 lg:sticky lg:top-36">
          <h2 className="text-sm font-bold text-ink mb-3">Price details</h2>
          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between"><dt className="text-slate-600">Product total</dt><dd className="font-semibold">{inr(subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-600">Delivery</dt><dd className="font-semibold text-emerald-600">FREE</dd></div>
            <div className="flex justify-between pt-3 border-t border-line text-base"><dt className="font-bold">Order total</dt><dd className="font-extrabold">{inr(subtotal)}</dd></div>
          </dl>
          <div className="hidden lg:block mt-4"><button onClick={() => navigate("/checkout")} className={`${btn.primary} w-full`}>Continue</button></div>
          <p className="flex items-center gap-1.5 text-xs text-slate-500 mt-3"><ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Safe & secure payments</p>
        </aside>
      </div>

      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line p-3 flex items-center gap-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
        <div className="flex-1">
          <p className="text-lg font-extrabold text-ink leading-none">{inr(subtotal)}</p>
          <p className="text-[11px] text-slate-500 mt-1">{count} item{count === 1 ? "" : "s"} · Free delivery</p>
        </div>
        <button onClick={() => navigate("/checkout")} className={`${btn.primary} flex-1`}>Continue</button>
      </div>
    </div>
  );
}
