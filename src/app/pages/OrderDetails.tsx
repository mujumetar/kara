import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Copy, Star, Truck, PartyPopper, AlertTriangle, LifeBuoy } from "lucide-react";
import { toast } from "sonner";
import API from "../../api";
import { useAppContext } from "../../context/AppContext";
import { payWithRazorpay } from "../../lib/razorpay";
import { Img, EmptyState, btn, inr, inputCls } from "../components/shop";
import { STATUS, TRACK_STEPS, CANCELLABLE, paymentLabel } from "../components/orderStatus";

interface OrderItem { _id: string; title: string; price: number; quantity: number; image?: string; size?: string; color?: string }
interface Order {
  _id: string; orderNumber?: string; products: OrderItem[]; totalAmount: number; subtotal?: number; codFee?: number;
  status: string; paymentMethod?: string; paymentStatus?: string; paymentId?: string; createdAt: string; address: any;
  trackingNumber?: string; courier?: string; cancelReason?: string; lastPaymentError?: string;
  statusHistory?: { status: string; note?: string; at: string }[];
}

const fmt = (d: string) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export default function OrderDetails() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, authLoading, setAuthModalOpen, fetchCart } = useAppContext();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"" | "pay" | "cancel">("");
  const [showCancel, setShowCancel] = useState(false);
  const [reason, setReason] = useState("");
  const justPlaced = params.get("placed") === "1";

  const load = () => API.get(`/api/orders/${id}`).then((r) => setOrder(r.data)).catch(() => setOrder(null)).finally(() => setLoading(false));
  useEffect(() => { if (user) load(); else if (!authLoading) setLoading(false); }, [id, user?._id, authLoading]);

  // Online payments are confirmed by the server (callback or webhook) — poll briefly if still pending after checkout.
  useEffect(() => {
    if (!order || order.status !== "Pending" || order.paymentMethod !== "online" || !justPlaced) return;
    const t = setInterval(load, 3000);
    const stop = setTimeout(() => clearInterval(t), 30000);
    return () => { clearInterval(t); clearTimeout(stop); };
  }, [order?.status, justPlaced]);

  if (!user && !authLoading) {
    return (
      <div className="max-w-xl mx-auto px-4 py-10">
        <EmptyState title="Sign in to see this order" action={<button onClick={() => setAuthModalOpen(true)} className={btn.primary}>Sign in</button>} />
      </div>
    );
  }
  if (loading) return <div className="max-w-3xl mx-auto px-4 py-8 space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-28 bg-white border border-line rounded-2xl animate-pulse" />)}</div>;
  if (!order) {
    return (
      <div className="max-w-xl mx-auto px-4 py-10">
        <EmptyState title="Order not found" body="It may belong to a different account." action={<Link to="/profile" className={btn.primary}>My orders</Link>} />
      </div>
    );
  }

  const st = STATUS[order.status] || STATUS.Pending;
  const number = order.orderNumber || order._id.slice(-8).toUpperCase();
  const unpaid = order.status === "Pending" && order.paymentStatus === "Pending";
  const canCancel = CANCELLABLE.includes(order.status);
  const stepIdx = TRACK_STEPS.indexOf(order.status as any);
  const when = (s: string) => order.statusHistory?.filter((h) => h.status === s).pop()?.at;

  const pay = async () => {
    setBusy("pay");
    try {
      const { data } = await API.post("/api/payment/create-order", { orderId: order._id });
      const r = await payWithRazorpay(data);
      if (r.status === "paid") { toast.success("Payment successful!"); fetchCart(); setParams({ placed: "1" }); }
      else if (r.status === "failed") toast.error(r.reason);
      await load();
    } catch (e: any) {
      toast.error(e.response?.data?.message || e.message || "Couldn't start payment");
    }
    setBusy("");
  };

  const cancel = async () => {
    setBusy("cancel");
    try {
      const { data } = await API.post(`/api/orders/${order._id}/cancel`, { reason });
      setOrder(data.order);
      setShowCancel(false);
      toast.success(data.order.paymentStatus === "Refunded" ? "Order cancelled. Your refund has been started." : "Order cancelled.");
    } catch (e: any) {
      toast.error(e.response?.data?.message || "Couldn't cancel");
    }
    setBusy("");
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4 sm:py-8 space-y-4">
      <button onClick={() => navigate("/profile")} className="flex items-center gap-1 text-sm font-semibold text-slate-600 hover:text-ink"><ArrowLeft className="w-4 h-4" /> My orders</button>

      {justPlaced && order.status !== "Pending" && order.status !== "Cancelled" && (
        <div className="bg-gradient-to-br from-emerald-50 to-white border border-emerald-200 rounded-2xl p-5 sm:p-6 text-center">
          <div className="w-14 h-14 rounded-full bg-emerald-600 flex items-center justify-center mx-auto"><PartyPopper className="w-7 h-7 text-white" /></div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-ink mt-3">Order placed!</h1>
          <p className="text-sm text-slate-600 mt-1">Thank you, {user?.name?.split(" ")[0]}. We've emailed your confirmation to <b>{user?.email}</b>.</p>
        </div>
      )}

      {/* Header */}
      <div className="bg-white border border-line rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-slate-500">Order</p>
            <button onClick={() => { navigator.clipboard?.writeText(number); toast.success("Order number copied"); }} className="flex items-center gap-1.5 text-lg font-extrabold text-ink">
              {number} <Copy className="w-3.5 h-3.5 text-slate-400" />
            </button>
            <p className="text-xs text-slate-500 mt-0.5">Placed {fmt(order.createdAt)}</p>
          </div>
          <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full ${st.cls}`}><st.Icon className="w-3.5 h-3.5" />{st.label}</span>
        </div>

        {unpaid && (
          <div className="mt-4 bg-amber-50 border border-amber-200 rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
            <p className="flex-1 text-sm text-amber-900">
              {justPlaced ? "Waiting for payment confirmation…" : "Payment not completed — your order isn't confirmed yet."}
              {order.lastPaymentError && <span className="block text-xs mt-0.5">Last attempt: {order.lastPaymentError}</span>}
            </p>
            <button onClick={pay} disabled={!!busy} className={`${btn.primary} h-10`}>{busy === "pay" ? "Opening…" : `Pay ${inr(order.totalAmount)}`}</button>
          </div>
        )}

        {/* Tracker */}
        {order.status === "Cancelled" ? (
          <div className="mt-4 bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-800">
            Cancelled{order.cancelReason ? ` — ${order.cancelReason}` : ""}.
            {order.paymentStatus === "Refunded" && <> Your refund of <b>{inr(order.totalAmount)}</b> has been started and usually arrives in 5–7 working days.</>}
            {order.paymentStatus === "Refund pending" && <> Your refund is being processed.</>}
          </div>
        ) : !unpaid && (
          <ol className="mt-5 grid grid-cols-4">
            {TRACK_STEPS.map((s, i) => {
              const done = i <= stepIdx;
              const at = when(s);
              return (
                <li key={s} className="relative flex flex-col items-center text-center">
                  {i > 0 && <span className={`absolute top-3.5 right-1/2 w-full h-0.5 ${done ? "bg-emerald-600" : "bg-line"}`} />}
                  <span className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center ${done ? "bg-emerald-600 text-white" : "bg-white border-2 border-line text-slate-300"}`}>
                    <CheckCircle2 className="w-4 h-4" />
                  </span>
                  <span className={`mt-1.5 text-[11px] sm:text-xs font-semibold ${done ? "text-ink" : "text-slate-400"}`}>{STATUS[s].label}</span>
                  {at && <span className="text-[10px] text-slate-400 hidden sm:block">{new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>}
                </li>
              );
            })}
          </ol>
        )}

        {(order.trackingNumber || order.courier) && order.status !== "Cancelled" && (
          <div className="mt-4 flex items-start gap-2.5 bg-cyan-50 border border-cyan-200 rounded-xl p-3 text-sm text-cyan-900">
            <Truck className="w-4 h-4 mt-0.5 shrink-0" />
            <p>{order.courier && <>Shipped with <b>{order.courier}</b>. </>}{order.trackingNumber && <>Tracking number: <b className="select-all">{order.trackingNumber}</b></>}</p>
          </div>
        )}
      </div>

      {/* Items */}
      <div className="bg-white border border-line rounded-2xl p-4 sm:p-5">
        <h2 className="text-sm font-bold text-ink mb-3">Items</h2>
        <div className="divide-y divide-line">
          {order.products.map((p, i) => (
            <div key={i} className="py-3 first:pt-0 last:pb-0">
              <div className="flex gap-3">
                <Link to={`/products/${p._id}`} className="w-16 h-20 rounded-lg overflow-hidden bg-slate-50 shrink-0"><Img src={p.image} alt={p.title} className="w-full h-full object-cover" /></Link>
                <div className="flex-1 min-w-0 text-sm">
                  <Link to={`/products/${p._id}`} className="text-slate-700 hover:text-brand-600 line-clamp-2">{p.title}</Link>
                  <p className="text-xs text-slate-500 mt-0.5">{[p.size && `Size ${p.size}`, p.color, `Qty ${p.quantity}`].filter(Boolean).join(" · ")}</p>
                  <p className="font-bold mt-1">{inr(p.price * p.quantity)}</p>
                </div>
              </div>
              {order.status === "Delivered" && <ReviewForm productId={p._id} />}
            </div>
          ))}
        </div>
        <dl className="mt-4 pt-4 border-t border-line space-y-1.5 text-sm">
          <div className="flex justify-between"><dt className="text-slate-600">Product total</dt><dd>{inr(order.subtotal ?? order.totalAmount - (order.codFee || 0))}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-600">Delivery</dt><dd className="text-emerald-600 font-semibold">FREE</dd></div>
          {!!order.codFee && <div className="flex justify-between"><dt className="text-slate-600">COD charge</dt><dd>{inr(order.codFee)}</dd></div>}
          <div className="flex justify-between font-extrabold text-base pt-1.5"><dt>Total</dt><dd>{inr(order.totalAmount)}</dd></div>
          <div className="flex justify-between text-xs pt-1"><dt className="text-slate-500">Payment</dt><dd className="font-semibold text-slate-700">{paymentLabel(order)}</dd></div>
        </dl>
      </div>

      {/* Address */}
      {order.address && (
        <div className="bg-white border border-line rounded-2xl p-4 sm:p-5 text-sm">
          <h2 className="text-sm font-bold text-ink mb-2">Delivery address</h2>
          <p className="font-semibold text-ink">{order.address.fullName}{order.address.phone && <span className="font-normal text-slate-500"> · {order.address.phone}</span>}</p>
          <p className="text-slate-600">{order.address.addressLine}</p>
          <p className="text-slate-600">{[order.address.city, order.address.state].filter(Boolean).join(", ")} – {order.address.pincode}</p>
        </div>
      )}

      {/* Actions */}
      <div className="bg-white border border-line rounded-2xl p-4 sm:p-5 space-y-3">
        {canCancel && !showCancel && (
          <button onClick={() => setShowCancel(true)} className="w-full h-11 rounded-xl border border-red-200 text-red-700 font-bold text-sm hover:bg-red-50">Cancel order</button>
        )}
        {showCancel && (
          <div className="space-y-2">
            <p className="text-sm font-bold text-ink">Why are you cancelling?</p>
            <select value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls}>
              <option value="">Choose a reason (optional)</option>
              {["Ordered by mistake", "Found a better price", "Delivery is taking too long", "Want to change size/colour", "Other"].map((r) => <option key={r}>{r}</option>)}
            </select>
            {order.paymentStatus === "Paid" && <p className="text-xs text-slate-600">You paid online — we'll refund {inr(order.totalAmount)} to your original payment method.</p>}
            <div className="flex gap-2">
              <button onClick={cancel} disabled={!!busy} className="flex-1 h-11 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm disabled:opacity-50">{busy === "cancel" ? "Cancelling…" : "Yes, cancel order"}</button>
              <button onClick={() => setShowCancel(false)} className={btn.ghost}>Keep order</button>
            </div>
          </div>
        )}
        <a href={`mailto:hello@sndropshipping.com?subject=${encodeURIComponent(`Help with order ${number}`)}`} className="flex items-center justify-center gap-2 h-11 rounded-xl border border-line text-sm font-semibold text-slate-700 hover:bg-slate-50">
          <LifeBuoy className="w-4 h-4" /> Need help with this order?
        </a>
      </div>
    </div>
  );
}

function ReviewForm({ productId }: { productId: string }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [state, setState] = useState<"idle" | "open" | "sending" | "done">("idle");

  if (state === "done") return <p className="mt-2 text-xs font-semibold text-emerald-700">Thanks for your review!</p>;
  if (state === "idle") return <button onClick={() => setState("open")} className="mt-2 text-xs font-bold text-brand-600 flex items-center gap-1"><Star className="w-3.5 h-3.5" /> Rate this product</button>;

  const send = async () => {
    if (!rating) return toast.error("Tap a star to rate");
    setState("sending");
    try {
      await API.post(`/api/products/${productId}/review`, { rating, comment });
      setState("done");
    } catch (e: any) {
      toast.error(e.response?.data?.message || "Couldn't post review");
      setState(e.response?.data?.message === "Already reviewed" ? "done" : "open");
    }
  };

  return (
    <div className="mt-3 bg-slate-50 rounded-xl p-3 space-y-2">
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => setRating(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`} className="p-0.5">
            <Star className={`w-7 h-7 ${n <= rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />
          </button>
        ))}
      </div>
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} placeholder="What did you like or dislike? (optional)" className={`${inputCls} h-auto py-2`} />
      <button onClick={send} disabled={state === "sending"} className={`${btn.primary} h-10`}>{state === "sending" ? "Posting…" : "Post review"}</button>
    </div>
  );
}
