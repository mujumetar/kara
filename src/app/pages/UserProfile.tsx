import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Package, MapPin, User, LogOut, Trash2, LayoutDashboard, Clock, CheckCircle2, Truck, Zap, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { useAppContext } from "../../context/AppContext";
import API from "../../api";
import { Img, EmptyState, btn, inr, inputCls, labelCls } from "../components/shop";

interface Order {
  _id: string;
  products: { _id: string; title: string; price: number; quantity: number; image?: string; size?: string; color?: string }[];
  totalAmount: number;
  status: string;
  createdAt: string;
  address: any;
  paymentId: string;
}

export const STATUS: Record<string, { cls: string; Icon: any; label: string }> = {
  Pending: { cls: "text-amber-700 bg-amber-50", Icon: Clock, label: "Payment pending" },
  Processing: { cls: "text-blue-700 bg-blue-50", Icon: Zap, label: "Processing" },
  Confirmed: { cls: "text-violet-700 bg-violet-50", Icon: CheckCircle2, label: "Confirmed" },
  Shipped: { cls: "text-cyan-700 bg-cyan-50", Icon: Truck, label: "Shipped" },
  Delivered: { cls: "text-emerald-700 bg-emerald-50", Icon: CheckCircle2, label: "Delivered" },
};

type Tab = "orders" | "addresses" | "profile";

export default function UserProfile() {
  const { user, logout, fetchUser, setAuthModalOpen } = useAppContext();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("orders");
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", phone: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (user) setForm({ name: user.name || "", phone: user.phone || "" }); }, [user]);
  useEffect(() => {
    if (!user) return;
    API.get("/api/orders")
      .then((r) => setOrders((Array.isArray(r.data) ? r.data : []).sort((a: Order, b: Order) => +new Date(b.createdAt) - +new Date(a.createdAt))))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, [user?._id]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-10">
        <EmptyState icon={User} title="Sign in to see your account" body="Track orders, manage addresses and more."
          action={<button onClick={() => setAuthModalOpen(true)} className={btn.primary}>Sign in</button>} />
      </div>
    );
  }

  const removeAddress = async (idx: number) => {
    if (!confirm("Remove this address?")) return;
    try { await API.delete(`/api/addresses/${idx}`); await fetchUser(); } catch { toast.error("Couldn't remove address"); }
  };

  const saveProfile = async () => {
    setSaving(true);
    try { await API.put("/api/profile", form); await fetchUser(); toast.success("Profile updated"); }
    catch { toast.error("Couldn't update profile"); }
    setSaving(false);
  };

  const tabs: { id: Tab; label: string; Icon: any }[] = [
    { id: "orders", label: "Orders", Icon: Package },
    { id: "addresses", label: "Addresses", Icon: MapPin },
    { id: "profile", label: "Profile", Icon: User },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 sm:py-8">
      <div className="bg-white border border-line rounded-2xl p-4 sm:p-5 flex flex-wrap items-center gap-3">
        <div className="w-12 h-12 rounded-full bg-brand-50 text-brand-600 font-extrabold text-lg flex items-center justify-center">
          {user.name?.[0]?.toUpperCase() || "U"}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-ink truncate">{user.name}</p>
          <p className="text-sm text-slate-500 truncate">{user.email}</p>
        </div>
        <div className="flex gap-2">
          {user.role === "admin" && (
            <button onClick={() => navigate("/admin/dashboard")} className={`${btn.ghost} bg-slate-100`}><LayoutDashboard className="w-4 h-4" /> Admin</button>
          )}
          <button onClick={() => { logout(); navigate("/"); }} className={`${btn.ghost} text-red-600 hover:bg-red-50`}><LogOut className="w-4 h-4" /> Log out</button>
        </div>
      </div>

      <div className="flex gap-1 mt-4 bg-white border border-line rounded-xl p-1">
        {tabs.map(({ id, label, Icon }) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex-1 h-10 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors ${tab === id ? "bg-brand-500 text-white" : "text-slate-600 hover:bg-slate-50"}`}>
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {tab === "orders" && (
          loading ? (
            <div className="space-y-3">{[1, 2].map((i) => <div key={i} className="h-24 bg-white border border-line rounded-2xl animate-pulse" />)}</div>
          ) : orders.length === 0 ? (
            <EmptyState title="No orders yet" body="When you place an order it'll show up here." action={<Link to="/products" className={btn.primary}>Start shopping</Link>} />
          ) : (
            <div className="space-y-3">
              {orders.map((o) => {
                const st = STATUS[o.status] || STATUS.Pending;
                const isOpen = open === o._id;
                return (
                  <div key={o._id} className="bg-white border border-line rounded-2xl overflow-hidden">
                    <button onClick={() => setOpen(isOpen ? null : o._id)} className="w-full p-4 flex gap-3 text-left">
                      <div className="w-14 h-16 rounded-lg overflow-hidden bg-slate-50 shrink-0">
                        <Img src={o.products?.[0]?.image} alt="" className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${st.cls}`}><st.Icon className="w-3 h-3" />{st.label}</span>
                        <p className="text-sm text-slate-700 mt-1.5 line-clamp-1">{o.products?.map((p) => p.title).join(", ")}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          #{o._id.slice(-8).toUpperCase()} · {new Date(o.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-extrabold">{inr(o.totalAmount)}</p>
                        <ChevronDown className={`w-4 h-4 text-slate-400 ml-auto mt-2 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                      </div>
                    </button>
                    {isOpen && (
                      <div className="border-t border-line p-4 space-y-3 text-sm bg-slate-50/50">
                        {o.products.map((p, i) => (
                          <div key={i} className="flex justify-between gap-3">
                            <Link to={`/products/${p._id}`} className="text-slate-700 hover:text-brand-600">
                              {p.title}
                              {(p.size || p.color) && <span className="block text-xs text-slate-500">{[p.size, p.color].filter(Boolean).join(" · ")}</span>}
                            </Link>
                            <span className="text-slate-500 shrink-0">×{p.quantity} · <b className="text-ink">{inr(p.price * p.quantity)}</b></span>
                          </div>
                        ))}
                        {o.address && (
                          <div className="pt-3 border-t border-line">
                            <p className="text-xs font-semibold text-slate-500 mb-1">Delivering to</p>
                            <p className="font-semibold text-ink">{o.address.fullName}</p>
                            <p className="text-slate-600">{o.address.addressLine}, {o.address.city} {o.address.pincode}</p>
                          </div>
                        )}
                        <p className="text-xs text-slate-500">Payment: {o.paymentId === "COD" ? "Cash on delivery" : o.paymentId ? "Paid online" : "Not completed"}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        )}

        {tab === "addresses" && (
          !user.addresses?.length ? (
            <EmptyState icon={MapPin} title="No saved addresses" body="You can add one during checkout." />
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {user.addresses.map((a: any, i: number) => (
                <div key={i} className="bg-white border border-line rounded-2xl p-4 flex gap-3">
                  <div className="flex-1 text-sm">
                    <p className="font-bold text-ink">{a.fullName}</p>
                    {a.phone && <p className="text-slate-500">{a.phone}</p>}
                    <p className="text-slate-600 mt-1">{a.addressLine}</p>
                    <p className="text-slate-600">{[a.city, a.state].filter(Boolean).join(", ")} – {a.pincode}</p>
                  </div>
                  <button onClick={() => removeAddress(i)} aria-label="Remove address" className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )
        )}

        {tab === "profile" && (
          <div className="bg-white border border-line rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div><label className={labelCls} htmlFor="pf-name">Full name</label><input id="pf-name" className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><label className={labelCls} htmlFor="pf-phone">Mobile</label><input id="pf-phone" className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div className="sm:col-span-2"><label className={labelCls}>Email</label><input className={`${inputCls} bg-slate-50 text-slate-500`} value={user.email} disabled /></div>
            </div>
            <button onClick={saveProfile} disabled={saving} className={btn.primary}>{saving ? "Saving…" : "Save changes"}</button>
          </div>
        )}
      </div>
    </div>
  );
}
