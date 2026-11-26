import { Fragment, useEffect, useMemo, useState, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import API from "../../api";
import ImportProduct from "./admin/ImportProduct";
import { toast } from "sonner";
import { paymentLabel } from "../components/orderStatus";
import {
  LayoutDashboard, Package, ShoppingCart, Users, Tag, Image,
  Mail, Coins, LogOut, Menu, X, Search, Plus, Pencil, Trash2,
  ChevronDown, ChevronUp, TrendingUp, DollarSign, Clock,
  CheckCircle2, Truck, Star, AlertTriangle, Download, Eye,
  RefreshCw, Settings, Zap, BarChart3, ArrowUpRight, FileText, Link2, ExternalLink, Store, CreditCard, ShieldCheck, Copy, Send,
} from "lucide-react";

// ── Types ────────────────────────────────────────────────────────────────────
interface Stats { totalUsers: number; totalOrders: number; totalRevenue: number; pendingOrders: number; totalProfit?: number; confirmedRevenue?: number; importedProducts?: number; }
interface Order { _id: string; orderNumber?: string; userId: any; products: any[]; address: any; paymentId: string; paymentMethod?: string; paymentStatus?: string;
  razorpayPaymentId?: string; refundId?: string; cancelReason?: string; trackingNumber?: string; courier?: string; statusHistory?: { status: string; note?: string; at: string }[];
  totalAmount: number; totalCost?: number; profit?: number; status: string; createdAt: string; }
interface AdminSettings { codEnabled: boolean; onlineEnabled: boolean; codFee: number; razorpayMode: string; webhookConfigured: boolean; webhookUrl: string; }
interface Product { _id: string; title: string; price: number; wholesalePrice?: number; images: string[]; category: string; subcategory: string; stock: number; description: string; avgRating?: number; sizes?: string[]; colors?: string[]; baseOrderCount?: number; mrp?: number; costPrice?: number; marginPercent?: number; sourceUrl?: string; sourcePlatform?: string; }
interface Category { _id: string; name: string; subcategories: string[]; }
interface User { _id: string; name: string; email: string; phone: string; role: string; isBanned: boolean; supercoins: number; createdAt: string; }
interface Slide { _id: string; title: string; image: string; link: string; }
interface EmailTemplate { _id: string; name: string; key: string; subject: string; html: string; isActive: boolean; type: string; }

const CLOUDINARY_NAME = "dlzy4t3i3";
const CLOUDINARY_PRESET = "xyz_abc";

const uploadImage = async (file: File): Promise<string> => {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("upload_preset", CLOUDINARY_PRESET);
  fd.append("folder", "products");
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_NAME}/image/upload`, { method: "POST", body: fd });
  const data = await res.json();
  return data.secure_url;
};

const STATUS_COLORS: Record<string, { text: string; bg: string }> = {
  Pending:    { text: "text-amber-600",  bg: "bg-amber-50"  },
  Processing: { text: "text-blue-600",   bg: "bg-blue-50"   },
  Confirmed:  { text: "text-violet-600", bg: "bg-violet-50" },
  Shipped:    { text: "text-cyan-600",   bg: "bg-cyan-50"   },
  Delivered:  { text: "text-emerald-600",bg: "bg-emerald-50"},
  Cancelled:  { text: "text-red-600",    bg: "bg-red-50"      },
};

// ── Invoice Generator ────────────────────────────────────────────────────────
function generateInvoiceHTML(order: Order): string {
  const date = new Date(order.createdAt).toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" });
  const rows = order.products.map((p: any) => `
    <tr>
      <td style="padding:12px 16px;border-bottom:1px solid #f1f5f9;">${p.title}</td>
      <td style="padding:12px 16px;border-bottom:1px solid #f1f5f9;text-align:center;">${p.quantity}</td>
      <td style="padding:12px 16px;border-bottom:1px solid #f1f5f9;text-align:right;">₹${Number(p.price).toFixed(2)}</td>
      <td style="padding:12px 16px;border-bottom:1px solid #f1f5f9;text-align:right;">₹${(p.price * p.quantity).toFixed(2)}</td>
    </tr>`).join("");

  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><title>Invoice ${order.orderNumber || "#" + order._id.slice(-8).toUpperCase()}</title></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:'Segoe UI',sans-serif;">
  <div style="max-width:700px;margin:40px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
    <!-- Header -->
    <div style="background:linear-gradient(135deg,#d6246e,#ee5a93);padding:40px;color:#fff;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;">
        <div>
          <h1 style="margin:0;font-size:28px;font-weight:800;letter-spacing:-0.5px;">sndropshipping</h1>
          <p style="margin:6px 0 0;opacity:0.85;font-size:14px;">www.sndropshipping.com</p>
        </div>
        <div style="text-align:right;">
          <div style="background:rgba(255,255,255,0.2);border-radius:8px;padding:8px 16px;">
            <p style="margin:0;font-size:11px;opacity:0.8;text-transform:uppercase;letter-spacing:1px;">Invoice</p>
            <p style="margin:4px 0 0;font-size:18px;font-weight:700;">${order.orderNumber || "#" + order._id.slice(-8).toUpperCase()}</p>
          </div>
        </div>
      </div>
    </div>
    <!-- Meta -->
    <div style="padding:32px 40px;background:#fafafa;display:flex;justify-content:space-between;border-bottom:1px solid #f1f5f9;">
      <div>
        <p style="margin:0;font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Bill To</p>
        <p style="margin:8px 0 0;font-weight:700;color:#1e293b;font-size:16px;">${order.address?.fullName || order.userId?.name || "Customer"}</p>
        <p style="margin:4px 0 0;color:#64748b;font-size:14px;">${order.address?.addressLine || ""}</p>
        <p style="margin:2px 0 0;color:#64748b;font-size:14px;">${order.address?.city || ""} ${order.address?.pincode || ""}</p>
        <p style="margin:2px 0 0;color:#64748b;font-size:14px;">${order.address?.country || "India"}</p>
      </div>
      <div style="text-align:right;">
        <p style="margin:0;font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Details</p>
        <p style="margin:8px 0 0;color:#64748b;font-size:14px;"><strong style="color:#1e293b;">Date:</strong> ${date}</p>
        <p style="margin:4px 0 0;color:#64748b;font-size:14px;"><strong style="color:#1e293b;">Status:</strong> ${order.status}</p>
        ${order.paymentId ? `<p style="margin:4px 0 0;color:#64748b;font-size:14px;"><strong style="color:#1e293b;">Payment ID:</strong> ${order.paymentId}</p>` : ""}
      </div>
    </div>
    <!-- Table -->
    <div style="padding:0 40px;">
      <table style="width:100%;border-collapse:collapse;margin:24px 0;">
        <thead>
          <tr style="background:#f8fafc;">
            <th style="padding:14px 16px;text-align:left;font-size:12px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Product</th>
            <th style="padding:14px 16px;text-align:center;font-size:12px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Qty</th>
            <th style="padding:14px 16px;text-align:right;font-size:12px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Unit Price</th>
            <th style="padding:14px 16px;text-align:right;font-size:12px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Total</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <!-- Totals -->
    <div style="padding:0 40px 40px;">
      <div style="background:#f8fafc;border-radius:12px;padding:24px;max-width:280px;margin-left:auto;">
        <div style="display:flex;justify-content:space-between;margin-bottom:10px;">
          <span style="color:#64748b;font-size:14px;">Subtotal</span>
          <span style="color:#1e293b;font-weight:600;font-size:14px;">₹${order.totalAmount.toFixed(2)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:10px;">
          <span style="color:#64748b;font-size:14px;">Shipping</span>
          <span style="color:#22c55e;font-weight:600;font-size:14px;">Free</span>
        </div>
        <div style="border-top:1px solid #e2e8f0;padding-top:12px;margin-top:4px;display:flex;justify-content:space-between;">
          <span style="color:#1e293b;font-weight:700;font-size:16px;">Total</span>
          <span style="color:#d6246e;font-weight:800;font-size:20px;">₹${order.totalAmount.toFixed(2)}</span>
        </div>
      </div>
    </div>
    <!-- Footer -->
    <div style="background:#f8fafc;border-top:1px solid #f1f5f9;padding:24px 40px;text-align:center;">
      <p style="margin:0;color:#94a3b8;font-size:13px;">Thank you for your order! Questions? <a href="mailto:hello@sndropshipping.com" style="color:#d6246e;text-decoration:none;">hello@sndropshipping.com</a></p>
    </div>
  </div>
</body>
</html>`;
}

function downloadInvoice(order: Order) {
  const html = generateInvoiceHTML(order);
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `invoice-${order._id.slice(-8).toUpperCase()}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Sidebar ──────────────────────────────────────────────────────────────────
const MENU = [
  { id: "dashboard",  label: "Dashboard",      Icon: LayoutDashboard },
  { id: "import",     label: "Import from link", Icon: Link2         },
  { id: "products",   label: "Products",       Icon: Package         },
  { id: "pricing",    label: "Margins",        Icon: DollarSign      },
  { id: "orders",     label: "Orders",         Icon: ShoppingCart    },
  { id: "users",      label: "Users",          Icon: Users           },
  { id: "categories", label: "Categories",     Icon: Tag             },
  { id: "templates",  label: "Email Templates",Icon: Mail            },
  { id: "supercoins", label: "Supercoins",     Icon: Zap             },
  { id: "slider",     label: "Slider",         Icon: Image           },
  { id: "settings",   label: "Payments & settings", Icon: Settings   },
];

// ── Main Component ────────────────────────────────────────────────────────────
export default function AdminPanel() {
  const navigate   = useNavigate();
  const location   = useLocation();
  const active     = location.pathname.split("/").pop() || "dashboard";

  const [collapsed, setCollapsed] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [loading,   setLoading]   = useState(false);

  // Data
  const [stats,      setStats]      = useState<Stats>({ totalUsers: 0, totalOrders: 0, totalRevenue: 0, pendingOrders: 0 });
  const [products,   setProducts]   = useState<Product[]>([]);
  const [orders,     setOrders]     = useState<Order[]>([]);
  const [users,      setUsers]      = useState<User[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [slides,     setSlides]     = useState<Slide[]>([]);
  const [templates,  setTemplates]  = useState<EmailTemplate[]>([]);

  // Searches
  const [productSearch, setProductSearch] = useState("");
  const [orderSearch,   setOrderSearch]   = useState("");
  const [userSearch,    setUserSearch]    = useState("");

  // Pagination
  const PAGE = 10;
  const [pPg, setPPg] = useState(1);
  const [oPg, setOPg] = useState(1);
  const [uPg, setUPg] = useState(1);

  // Product form
  const [pForm, setPForm] = useState({ title: "", price: "", wholesalePrice: "", description: "", stock: "", category: "", subcategory: "", images: [] as File[], sizes: "", colors: "", baseOrderCount: "0" });
  const [editPId, setEditPId] = useState<string | null>(null);
  const [subcats, setSubcats] = useState<string[]>([]);

  // Category form
  const [cForm, setCForm] = useState({ name: "", subcategories: "" });
  const [editCId, setEditCId] = useState<string | null>(null);

  // Slide form
  const [sForm, setSForm] = useState({ title: "", link: "", image: null as File | null });
  const [editSId, setEditSId] = useState<string | null>(null);

  // Template form
  const [tForm, setTForm] = useState({ name: "", key: "", subject: "", html: "", isActive: true, type: "transactional" });
  const [editTId, setEditTId] = useState<string | null>(null);

  // Supercoin
  const [selUser, setSelUser]   = useState<User | null>(null);
  const [coinAmt, setCoinAmt]   = useState("");

  // Orders
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [orderFilter, setOrderFilter] = useState("All");
  const [ship, setShip] = useState({ courier: "", trackingNumber: "" });
  const filteredOrders = useMemo(() => orderFilter === "All" ? orders : orders.filter(o => o.status === orderFilter), [orders, orderFilter]);
  const openOrder = (o: Order) => {
    setExpandedOrder(expandedOrder === o._id ? null : o._id);
    setShip({ courier: o.courier || "", trackingNumber: o.trackingNumber || "" });
  };

  // Settings
  const [adminSettings, setAdminSettings] = useState<AdminSettings | null>(null);
  const [codFeeDraft, setCodFeeDraft] = useState("0");

  // Dropship pricing form
  const [dpForm, setDpForm] = useState({ productId: "", margin: "25" });
  const [dpMsg,  setDpMsg]  = useState("");

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchAll = async () => {
    setLoading(true);
    try {
      const [pr, or, ur, cr] = await Promise.all([
        API.get(`/api/admin/products?search=${encodeURIComponent(productSearch)}`),
        API.get(`/api/admin/orders?search=${orderSearch}`),
        API.get(`/api/admin/users?search=${userSearch}`),
        API.get("/api/categories"),
      ]);
      setProducts(pr.data);
      setOrders(or.data);
      setUsers(ur.data);
      setCategories(cr.data);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const fetchStats     = async () => { try { setStats((await API.get("/api/admin/stats")).data); } catch {} };
  const fetchSlides    = async () => { try { setSlides((await API.get("/api/slider")).data); } catch {} };
  const fetchTemplates = async () => { try { setTemplates((await API.get("/api/admin/email-templates")).data); } catch {} };

  const fetchSettings = async () => {
    try { const { data } = await API.get("/api/admin/settings"); setAdminSettings(data); setCodFeeDraft(String(data.codFee || 0)); } catch {}
  };
  const saveSettings = async (patch: Partial<AdminSettings>) => {
    try {
      const { data } = await API.put("/api/admin/settings", patch);
      setAdminSettings(s => s ? { ...s, ...data } : s);
      toast.success("Settings saved");
    } catch (e: any) { toast.error(e.response?.data?.message || "Couldn't save settings"); }
  };

  // Telegram bot
  const [tgStatus, setTgStatus] = useState<{ connected: boolean; botUsername: string; chatIds: string[]; defaultMargin: number; connectLink: string } | null>(null);
  const [tgToken, setTgToken] = useState("");
  const [tgChats, setTgChats] = useState("");
  const [tgBusy, setTgBusy] = useState("");
  const fetchTelegram = async () => {
    try { const { data } = await API.get("/api/admin/telegram"); setTgStatus(data); setTgChats((data.chatIds || []).join(", ")); } catch {}
  };
  const tgAction = async (kind: "connect" | "save" | "test" | "disconnect") => {
    if (kind === "disconnect" && !confirm("Disconnect the Telegram bot? It will stop responding until you connect again.")) return;
    setTgBusy(kind);
    try {
      const { data } =
        kind === "connect" ? await API.post("/api/admin/telegram/connect", { token: tgToken, chatIds: tgChats }) :
        kind === "save" ? await API.put("/api/admin/telegram", { chatIds: tgChats }) :
        kind === "test" ? await API.post("/api/admin/telegram/test") :
        await API.post("/api/admin/telegram/disconnect");
      if (kind !== "test") { setTgStatus(data); setTgChats((data.chatIds || []).join(", ")); }
      if (kind === "connect") setTgToken("");
      toast.success({ connect: "Bot connected!", save: "Saved", test: "Test message sent - check Telegram", disconnect: "Bot disconnected" }[kind]);
    } catch (e: any) { toast.error(e.response?.data?.message || "Something went wrong"); }
    setTgBusy("");
  };

  useEffect(() => { fetchAll(); fetchStats(); fetchSlides(); fetchTemplates(); fetchSettings(); fetchTelegram(); }, []);

  // ── Product helpers ────────────────────────────────────────────────────────
  const handleCatChange = async (val: string) => {
    setPForm(f => ({ ...f, category: val, subcategory: "" }));
    setSubcats([]);
    if (val) {
      try { setSubcats((await API.get(`/api/categories/${val}/subcategories`)).data); } catch {}
    }
  };

  const saveProduct = async () => {
    try {
      setLoading(true);
      let imageUrls: string[] = [];
      if (pForm.images.length) {
        imageUrls = (await Promise.all(pForm.images.map(uploadImage))).filter(Boolean);
      }
      const payload: any = {
        title: pForm.title, price: Number(pForm.price),
        wholesalePrice: pForm.wholesalePrice ? Number(pForm.wholesalePrice) : undefined,
        description: pForm.description, stock: Number(pForm.stock),
        category: pForm.category, subcategory: pForm.subcategory,
        sizes: pForm.sizes.split(",").map(s => s.trim()).filter(Boolean),
        colors: pForm.colors.split(",").map(c => c.trim()).filter(Boolean),
        baseOrderCount: Number(pForm.baseOrderCount) || 0,
        ...(imageUrls.length && { images: imageUrls }),
      };
      if (editPId) { await API.put(`/api/products/${editPId}`, payload); setEditPId(null); }
      else          { await API.post("/api/products", payload); }
      setPForm({ title: "", price: "", wholesalePrice: "", description: "", stock: "", category: "", subcategory: "", images: [], sizes: "", colors: "", baseOrderCount: "0" });
      setSubcats([]);
      fetchAll();
    } catch (e: any) { alert(e.response?.data?.message || "Failed to save product"); }
    finally { setLoading(false); }
  };

  const editProduct = (p: Product) => {
    setEditPId(p._id);
    setPForm({ title: p.title, price: String(p.price), wholesalePrice: String(p.wholesalePrice || ""), description: p.description, stock: String(p.stock), category: p.category, subcategory: p.subcategory, images: [], sizes: (p.sizes || []).join(", "), colors: (p.colors || []).join(", "), baseOrderCount: String(p.baseOrderCount || 0) });
    handleCatChange(p.category);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteProduct = async (id: string) => {
    if (!confirm("Delete this product?")) return;
    await API.delete(`/api/products/${id}`);
    fetchAll();
  };

  const addAdminReview = async (productId: string, comment: string) => {
    try {
      await API.post(`/api/products/${productId}/admin-review`, { comment });
      alert("Admin review added successfully!");
      fetchAll();
    } catch (e: any) {
      alert(e.response?.data?.message || "Failed to add admin review");
    }
  };

  // ── Dropship pricing ───────────────────────────────────────────────────────
  const applyMarginToAll = async () => {
    const margin = Number(dpForm.margin);
    if (!(margin >= 20 && margin <= 100)) return toast.error("Margin must be between 20% and 100%");
    const targets = (dpForm.productId ? products.filter(p => p._id === dpForm.productId) : products)
      .filter(p => p.costPrice || p.wholesalePrice);
    if (!targets.length) return toast.error("No products with a supplier price to update");
    setLoading(true);
    try {
      await Promise.all(targets.map(p => API.patch(`/api/admin/products/${p._id}/margin`, { marginPercent: margin })));
      setDpMsg(`Selling price recalculated for ${targets.length} product(s) at ${margin}% margin.`);
      fetchAll();
    } catch { toast.error("Failed to update prices"); }
    setLoading(false);
  };

  // ── Category helpers ───────────────────────────────────────────────────────
  const saveCategory = async () => {
    const subcategories = cForm.subcategories.split(",").map(s => s.trim()).filter(Boolean);
    try {
      if (editCId) { await API.put(`/api/categories/${editCId}`, { name: cForm.name, subcategories }); setEditCId(null); }
      else          { await API.post("/api/categories", { name: cForm.name, subcategories }); }
      setCForm({ name: "", subcategories: "" });
      fetchAll();
    } catch (e: any) { alert(e.response?.data?.message || "Failed"); }
  };

  // ── Slide helpers ──────────────────────────────────────────────────────────
  const saveSlide = async () => {
    const fd = new FormData();
    if (sForm.title) fd.append("title", sForm.title);
    if (sForm.link)  fd.append("link",  sForm.link);
    if (sForm.image) fd.append("image", sForm.image);
    try {
      if (editSId) { await API.put(`/api/slider/${editSId}`, fd); setEditSId(null); }
      else          { await API.post("/api/slider", fd); }
      setSForm({ title: "", link: "", image: null });
      fetchSlides();
    } catch { alert("Failed to save slide"); }
  };

  // ── Template helpers ───────────────────────────────────────────────────────
  const saveTemplate = async () => {
    try {
      if (editTId) { await API.put(`/api/admin/email-templates/${editTId}`, tForm); setEditTId(null); }
      else          { await API.post("/api/admin/email-templates", tForm); }
      setTForm({ name: "", key: "", subject: "", html: "", isActive: true, type: "transactional" });
      fetchTemplates();
      alert("Template saved!");
    } catch (e: any) { alert(e.response?.data?.message || "Failed to save template"); }
  };

  const sendBulkMarketing = async (t: EmailTemplate) => {
    if (!confirm(`Send "${t.name}" to ALL active users?`)) return;
    try {
      const res = await API.post("/api/admin/email/marketing-bulk", { templateKey: t.key });
      alert(`Sent to ${res.data.sent} users!`);
    } catch (e: any) { alert(e.response?.data?.message || "Failed"); }
  };

  // ── Order helpers ──────────────────────────────────────────────────────────
  const updateOrderStatus = async (o: Order, status: string, extra: { courier?: string; trackingNumber?: string } = {}) => {
    let note = "";
    if (status === "Cancelled") {
      const msg = o.paymentStatus === "Paid" ? `Cancel order ${o.orderNumber || ""}? ₹${Math.round(o.totalAmount)} will be refunded to the customer automatically.` : `Cancel order ${o.orderNumber || ""}?`;
      const reason = prompt(`${msg}\n\nReason (shown to the customer):`, "Out of stock at supplier");
      if (reason === null) return;
      note = reason;
    }
    if (status === "Shipped" && !extra.trackingNumber && !o.trackingNumber && !confirm("Mark as shipped without a tracking number?")) return;
    try {
      const { data } = await API.patch(`/api/admin/orders/${o._id}/status`, { status, note, ...extra });
      setOrders(list => list.map(x => x._id === o._id ? { ...x, ...data, userId: x.userId } : x));
      toast.success(status === "Shipped" ? "Marked as shipped — customer notified" : status === "Cancelled" ? (data.paymentStatus === "Refunded" ? "Cancelled and refunded" : "Order cancelled") : `Order ${status.toLowerCase()}`);
      fetchStats();
    } catch (e: any) { toast.error(e.response?.data?.message || "Failed to update status"); }
  };

  // ── Supercoin helpers ──────────────────────────────────────────────────────
  const updateCoins = async (action: "add" | "deduct") => {
    if (!selUser || !coinAmt || isNaN(Number(coinAmt))) return alert("Select user and enter valid amount");
    try {
      const res = await API.patch(`/api/admin/users/${selUser._id}/supercoins`, { amount: Number(coinAmt), action });
      alert(`Done! Balance: ${res.data.supercoins}`);
      setSelUser(u => u ? { ...u, supercoins: res.data.supercoins } : u);
      setCoinAmt("");
      fetchAll();
    } catch { alert("Failed"); }
  };

  // ── Ban/Unban ──────────────────────────────────────────────────────────────
  const toggleBan = async (u: User) => {
    if (!confirm(`${u.isBanned ? "Unban" : "Ban"} ${u.name}?`)) return;
    try { await API.patch(`/api/admin/users/${u._id}/ban`); fetchAll(); } catch { alert("Failed"); }
  };

  // ── Pagination helpers ─────────────────────────────────────────────────────
  const paginate = <T,>(arr: T[], page: number) => arr.slice((page - 1) * PAGE, page * PAGE);
  const totalPages = (arr: any[]) => Math.max(1, Math.ceil(arr.length / PAGE));

  const renderOrderDetail = (o: Order) => {
    const paid = paymentLabel(o);
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl p-4 border border-line">
          <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3">Items · order from supplier</p>
          <div className="space-y-2.5">
            {o.products?.map((p: any, i: number) => (
              <div key={i} className="flex justify-between items-start gap-3">
                <div className="min-w-0">
                  <p className="text-slate-700 text-sm">{p.title}</p>
                  {(p.size || p.color) && <p className="text-xs font-semibold text-ink">{[p.size && `Size ${p.size}`, p.color].filter(Boolean).join(" · ")}</p>}
                  {p.sourceUrl && (
                    <a href={p.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:underline mt-0.5">
                      Buy from supplier{p.costPrice ? ` @ ₹${p.costPrice}` : ""} <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <span className="text-slate-500 text-xs shrink-0">×{p.quantity} · <b className="text-ink">₹{Math.round(p.price * p.quantity)}</b></span>
              </div>
            ))}
            {o.profit != null && (
              <div className="flex justify-between pt-2 border-t border-line text-sm">
                <span className="text-slate-500">Supplier cost ₹{Math.round(o.totalCost || 0)}</span>
                <span className="font-bold text-emerald-600">Profit ₹{Math.round(o.profit)}</span>
              </div>
            )}
          </div>
        </div>
      
        <div className="bg-white rounded-xl p-4 border border-line text-sm">
          <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3">Ship to</p>
          {o.address ? (
            <div className="space-y-0.5 text-gray-700">
              <p className="font-bold text-ink">{o.address.fullName}</p>
              {o.address.phone && <a href={`tel:${o.address.phone}`} className="text-brand-600 font-semibold">{o.address.phone}</a>}
              <p>{o.address.addressLine}</p>
              <p>{[o.address.city, o.address.state].filter(Boolean).join(", ")} – {o.address.pincode}</p>
            </div>
          ) : <p className="text-gray-500">No address</p>}
          <button onClick={() => { navigator.clipboard?.writeText([o.address?.fullName, o.address?.phone, o.address?.addressLine, `${o.address?.city || ""} ${o.address?.state || ""} ${o.address?.pincode || ""}`].filter(Boolean).join("\n")); toast.success("Address copied"); }}
            className="mt-2 text-xs font-bold text-slate-600 hover:text-ink">Copy address</button>
          <div className="mt-3 pt-3 border-t border-line text-xs text-slate-500 space-y-0.5">
            <p>Payment: <b className="text-ink">{paid}</b></p>
            {o.razorpayPaymentId && <p>Razorpay payment: <span className="font-mono">{o.razorpayPaymentId}</span></p>}
            {o.refundId && <p>Refund: <span className="font-mono">{o.refundId}</span></p>}
            {o.paymentStatus === "Refund pending" && <p className="text-amber-700 font-semibold">Automatic refund failed — refund this payment from your Razorpay dashboard.</p>}
            {o.cancelReason && <p>Cancel reason: {o.cancelReason}</p>}
          </div>
        </div>
      
        <div className="bg-white rounded-xl p-4 border border-line text-sm">
          <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3">Fulfilment</p>
          {o.status !== "Cancelled" && o.status !== "Pending" ? (
            <div className="space-y-2">
              <input value={ship.courier} onChange={e => setShip(s => ({ ...s, courier: e.target.value }))} list="couriers" placeholder="Courier (e.g. Delhivery)"
                className="w-full h-10 bg-white border border-line rounded-lg px-3 text-sm focus:outline-none focus:border-brand-400" />
              <datalist id="couriers">{["Delhivery", "Shiprocket", "Xpressbees", "Ecom Express", "Blue Dart", "DTDC", "India Post", "Valmo"].map(c => <option key={c} value={c} />)}</datalist>
              <input value={ship.trackingNumber} onChange={e => setShip(s => ({ ...s, trackingNumber: e.target.value }))} placeholder="Tracking / AWB number"
                className="w-full h-10 bg-white border border-line rounded-lg px-3 text-sm focus:outline-none focus:border-brand-400" />
              <button onClick={() => updateOrderStatus(o, o.status === "Delivered" ? "Delivered" : "Shipped", ship)}
                className="w-full h-10 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-sm font-bold">
                {o.status === "Shipped" || o.status === "Delivered" ? "Save tracking" : "Mark as shipped & notify"}
              </button>
            </div>
          ) : <p className="text-slate-500">{o.status === "Pending" ? "Waiting for the customer to pay." : "Order cancelled."}</p>}
          {!!o.statusHistory?.length && (
            <ol className="mt-3 pt-3 border-t border-line space-y-1.5">
              {o.statusHistory.slice().reverse().map((h: any, i: number) => (
                <li key={i} className="text-xs text-slate-600"><b className="text-ink">{h.status}</b> · {new Date(h.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}{h.note ? ` — ${h.note}` : ""}</li>
              ))}
            </ol>
          )}
        </div>
      </div>
    );
  };

  const nav = (id: string) => navigate(`/admin/${id}`);

  return (
    <div className="flex min-h-screen bg-page">

      {mobileNav && <div className="fixed inset-0 z-40 bg-ink/40 lg:hidden" onClick={() => setMobileNav(false)} />}

      {/* ── Sidebar ── */}
      <aside className={`${collapsed ? "lg:w-[72px]" : "lg:w-64"} w-72 transition-all duration-300 flex-shrink-0 bg-white border-r border-line flex flex-col h-screen fixed lg:sticky top-0 left-0 z-50 ${mobileNav ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}>
        <div className="flex items-center justify-between px-5 py-5 border-b border-line">
          {(!collapsed || mobileNav) && (
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-brand-500 rounded-xl flex items-center justify-center flex-shrink-0">
                <Package className="w-4 h-4 text-white" strokeWidth={2.5} />
              </div>
              <span className="text-ink font-bold text-sm tracking-tight">
                sn<span className="text-brand-500">admin</span>
              </span>
            </div>
          )}
          <button onClick={() => setCollapsed(!collapsed)} aria-label="Collapse sidebar" className={`${collapsed ? "mx-auto" : ""} hidden lg:block p-2 rounded-lg text-slate-500 hover:text-ink hover:bg-slate-100 transition-colors`}>
            {collapsed ? <Menu className="w-4 h-4" /> : <X className="w-4 h-4" />}
          </button>
          <button onClick={() => setMobileNav(false)} aria-label="Close menu" className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 py-4 overflow-y-auto space-y-0.5 px-2">
          {MENU.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => { nav(id); setMobileNav(false); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                active === id
                  ? "bg-brand-50 text-brand-600"
                  : "text-slate-500 hover:text-ink hover:bg-slate-100"
              }`}
              title={collapsed ? label : ""}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span className={collapsed ? "lg:hidden" : ""}>{label}</span>
            </button>
          ))}
        </nav>

        <div className="p-2 border-t border-line space-y-0.5">
          <button
            onClick={() => navigate("/")}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-500 hover:text-ink hover:bg-slate-100 transition-all"
            title={collapsed ? "View store" : ""}
          >
            <Store className="w-4 h-4 flex-shrink-0" />
            <span className={collapsed ? "lg:hidden" : ""}>View store</span>
          </button>
          <button
            onClick={() => { localStorage.clear(); navigate("/"); }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-500 hover:text-red-600 hover:bg-red-50 transition-all"
            title={collapsed ? "Logout" : ""}
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            <span className={collapsed ? "lg:hidden" : ""}>Logout</span>
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <main className="flex-1 min-w-0">
        {/* Header */}
        <div className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-line px-4 sm:px-8 py-3 sm:py-4 flex items-center justify-between gap-3">
          <button onClick={() => setMobileNav(true)} aria-label="Open menu" className="lg:hidden -ml-1 p-2 rounded-lg text-slate-600 hover:bg-slate-100">
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-ink font-extrabold text-lg sm:text-xl truncate">{MENU.find(m => m.id === active)?.label || active}</h1>
            <p className="text-gray-500 text-xs mt-0.5 hidden sm:block">sndropshipping admin panel</p>
          </div>
          <div className="flex items-center gap-3">
            {loading && <span className="w-4 h-4 border-2 border-brand-200 border-t-brand-500 rounded-full animate-spin" />}
            <button onClick={() => { fetchAll(); fetchStats(); }} className="p-2 text-slate-500 hover:text-ink hover:bg-slate-100 rounded-lg transition-colors">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-8 space-y-8">

          {/* ══════════════ IMPORT FROM LINK ══════════════ */}
          {active === "import" && (
            <ImportProduct categories={categories} onPublished={() => { fetchAll(); fetchStats(); }} />
          )}

          {/* ══════════════ DASHBOARD ══════════════ */}
          {active === "dashboard" && (
            <div className="space-y-8">
              <button onClick={() => nav("import")} className="w-full text-left bg-gradient-to-r from-brand-500 to-brand-600 rounded-2xl p-5 sm:p-6 text-white flex items-center gap-4 hover:shadow-lg transition-shadow">
                <span className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0"><Link2 className="w-6 h-6" /></span>
                <span className="flex-1">
                  <span className="block font-extrabold text-lg">Import a product from a link</span>
                  <span className="block text-sm text-white/85">Paste any supplier link — photos, price & variants fill in, you add your 20–100% margin and it's live.</span>
                </span>
                <ArrowUpRight className="w-5 h-5 shrink-0 hidden sm:block" />
              </button>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
                {[
                  { label: "Your Profit",   value: `₹${Math.round(stats.totalProfit || 0).toLocaleString("en-IN")}`, Icon: TrendingUp, color: "text-emerald-600", bg: "bg-emerald-50", trend: "confirmed orders" },
                  { label: "Revenue",       value: `₹${Math.round(stats.confirmedRevenue || 0).toLocaleString("en-IN")}`, Icon: DollarSign, color: "text-brand-600", bg: "bg-brand-50", trend: "" },
                  { label: "Orders",        value: stats.totalOrders || 0,  Icon: ShoppingCart, color: "text-blue-600",  bg: "bg-blue-50",   trend: stats.pendingOrders ? `${stats.pendingOrders} to ship` : ""  },
                  { label: "Imported Products", value: stats.importedProducts || 0, Icon: Link2, color: "text-violet-600",bg: "bg-violet-50", trend: "" },
                ].map(({ label, value, Icon, color, bg, trend }) => (
                  <div key={label} className="bg-white border border-line rounded-2xl p-5 hover:border-slate-300 transition-colors">
                    <div className="flex items-start justify-between mb-4">
                      <div className={`w-10 h-10 ${bg} rounded-xl flex items-center justify-center`}>
                        <Icon className={`w-5 h-5 ${color}`} />
                      </div>
                      {trend && <span className="text-slate-500 text-[11px] font-semibold bg-slate-100 px-2 py-0.5 rounded-full">{trend}</span>}
                    </div>
                    <p className="text-slate-500 text-xs font-medium mb-1">{label}</p>
                    <p className="text-ink text-2xl font-extrabold">{value}</p>
                  </div>
                ))}
              </div>

              {/* Recent Orders */}
              <div className="bg-white border border-line rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-line flex items-center justify-between">
                  <h3 className="text-ink font-bold">Recent Orders</h3>
                  <button onClick={() => nav("orders")} className="text-brand-600 text-xs font-semibold hover:text-brand-700 transition-colors flex items-center gap-1">
                    View All <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px]">
                    <thead><tr className="border-b border-line">
                      {["Order ID","Customer","Amount","Profit","Status","Date"].map(h => (
                        <th key={h} className="text-left text-xs text-gray-500 font-semibold uppercase tracking-wider px-6 py-3">{h}</th>
                      ))}
                    </tr></thead>
                    <tbody>
                      {orders.slice(0, 5).map(o => {
                        const sc = STATUS_COLORS[o.status] || { text: "text-gray-600", bg: "bg-slate-100" };
                        return (
                          <tr key={o._id} className="border-b border-line hover:bg-slate-50 transition-colors">
                            <td className="px-6 py-3 text-gray-700 text-sm font-mono">#{o._id.slice(-6).toUpperCase()}</td>
                            <td className="px-6 py-3 text-gray-700 text-sm">{o.userId?.name || "—"}</td>
                            <td className="px-6 py-3 text-ink font-bold text-sm">₹{o.totalAmount}</td>
                            <td className="px-6 py-3 text-emerald-600 font-bold text-sm">{o.profit != null ? `₹${Math.round(o.profit)}` : "—"}</td>
                            <td className="px-6 py-3"><span className={`text-xs font-bold px-2.5 py-1 rounded-full ${sc.text} ${sc.bg}`}>{o.status}</span></td>
                            <td className="px-6 py-3 text-slate-500 text-sm">{new Date(o.createdAt).toLocaleDateString("en-IN")}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Quick stats */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="bg-white border border-line rounded-2xl p-5">
                  <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3">Products</p>
                  <p className="text-ink text-3xl font-extrabold">{products.length}</p>
                  <p className="text-gray-500 text-xs mt-1">Total catalog items</p>
                </div>
                <div className="bg-white border border-line rounded-2xl p-5">
                  <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3">Categories</p>
                  <p className="text-ink text-3xl font-extrabold">{categories.length}</p>
                  <p className="text-gray-500 text-xs mt-1">Active categories</p>
                </div>
                <div className="bg-white border border-line rounded-2xl p-5">
                  <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-3">Avg Order Value</p>
                  <p className="text-ink text-3xl font-extrabold">
                    ₹{orders.length ? Math.round(stats.totalRevenue / orders.length).toLocaleString("en-IN") : 0}
                  </p>
                  <p className="text-gray-500 text-xs mt-1">Per order</p>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════ PRODUCTS ══════════════ */}
          {active === "products" && (
            <div className="space-y-6">
              {/* Form */}
              <div className="bg-white border border-line rounded-2xl p-6">
                <h3 className="text-ink font-bold mb-5 flex items-center gap-2">
                  <Plus className="w-4 h-4 text-brand-500" />
                  {editPId ? "Edit Product" : "Add Product manually"}
                </h3>
                {!editPId && (
                  <button onClick={() => nav("import")} className="-mt-3 mb-5 text-sm font-semibold text-brand-600 flex items-center gap-1.5">
                    <Link2 className="w-4 h-4" /> Faster: import from a supplier link
                  </button>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                  {[
                    { key: "title",          label: "Product Title",    ph: "e.g. Premium Wireless Earbuds" },
                    { key: "price",          label: "Retail Price (₹)", ph: "e.g. 1999"                     },
                    { key: "wholesalePrice", label: "Wholesale Price (₹)", ph: "e.g. 999 (for dropshippers)" },
                    { key: "stock",          label: "Stock Quantity",   ph: "e.g. 100"                      },
                  ].map(({ key, label, ph }) => (
                    <div key={key}>
                      <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">{label}</label>
                      <input
                        value={(pForm as any)[key]}
                        onChange={e => setPForm(f => ({ ...f, [key]: e.target.value }))}
                        placeholder={ph}
                        className="w-full bg-white border border-line text-ink placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-brand-400 transition-colors"
                      />
                    </div>
                  ))}

                  <div>
                    <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">Category</label>
                    <select
                      value={pForm.category}
                      onChange={e => handleCatChange(e.target.value)}
                      className="w-full bg-white border border-line text-ink rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-brand-400 transition-colors"
                    >
                      <option value="">Select Category</option>
                      {categories.map(c => <option key={c._id} value={c.name}>{c.name}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">Subcategory</label>
                    <select
                      value={pForm.subcategory}
                      onChange={e => setPForm(f => ({ ...f, subcategory: e.target.value }))}
                      disabled={!pForm.category}
                      className="w-full bg-white border border-line text-ink rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-brand-400 disabled:opacity-40 transition-colors"
                    >
                      <option value="">Select Subcategory</option>
                      {subcats.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">Description</label>
                    <textarea
                      value={pForm.description}
                      onChange={e => setPForm(f => ({ ...f, description: e.target.value }))}
                      rows={3}
                      placeholder="Product description..."
                      className="w-full bg-white border border-line text-ink placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-brand-400 transition-colors resize-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">Images</label>
                    <label className="flex flex-col items-center justify-center h-[88px] border-2 border-dashed border-line hover:border-brand-400 rounded-xl cursor-pointer bg-slate-50 transition-colors">
                      <Image className="w-5 h-5 text-gray-500 mb-1" />
                      <span className="text-slate-500 text-xs">{pForm.images.length ? `${pForm.images.length} file(s) selected` : "Click to upload images"}</span>
                      <input type="file" multiple accept="image/*" className="hidden"
                        onChange={e => setPForm(f => ({ ...f, images: Array.from(e.target.files || []) }))} />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                  <div>
                    <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">Sizes (Comma separated)</label>
                    <input
                      value={pForm.sizes}
                      onChange={e => setPForm(f => ({ ...f, sizes: e.target.value }))}
                      placeholder="e.g. S, M, L, XL"
                      className="w-full bg-white border border-line text-ink rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-brand-400 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">Colors (Comma separated)</label>
                    <input
                      value={pForm.colors}
                      onChange={e => setPForm(f => ({ ...f, colors: e.target.value }))}
                      placeholder="e.g. Red, Blue, Black"
                      className="w-full bg-white border border-line text-ink rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-brand-400 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">Base Order Count</label>
                    <input
                      value={pForm.baseOrderCount}
                      onChange={e => setPForm(f => ({ ...f, baseOrderCount: e.target.value }))}
                      type="number"
                      placeholder="e.g. 2000"
                      className="w-full bg-white border border-line text-ink rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-brand-400 transition-colors"
                    />
                  </div>
                </div>

                <div className="flex gap-3">
                  <button onClick={saveProduct} disabled={loading} className="flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-all disabled:opacity-50">
                    {loading ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Plus className="w-4 h-4" />}
                    {editPId ? "Update Product" : "Add Product"}
                  </button>
                  {editPId && (
                    <button onClick={() => { setEditPId(null); setPForm({ title: "", price: "", wholesalePrice: "", description: "", stock: "", category: "", subcategory: "", images: [], sizes: "", colors: "", baseOrderCount: "0" }); }}
                      className="px-6 py-2.5 bg-slate-100 hover:bg-slate-200 text-gray-600 font-semibold rounded-xl text-sm transition-colors">
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              {/* Search + Table */}
              <div className="bg-white border border-line rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-line flex items-center gap-3">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                    <input value={productSearch} onChange={e => setProductSearch(e.target.value)} onKeyDown={e => e.key === "Enter" && fetchAll()}
                      placeholder="Search products..."
                      className="w-full bg-white border border-line text-ink placeholder-slate-400 rounded-xl pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-brand-400 transition-colors" />
                  </div>
                  <span className="text-gray-500 text-sm">{products.length} total</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px]">
                    <thead><tr className="border-b border-line">
                      {["","Title","Category","Price","Supplier","Margin","Stock","Actions"].map(h => (
                        <th key={h} className="text-left text-xs text-gray-500 font-semibold uppercase tracking-wider px-5 py-3">{h}</th>
                      ))}
                    </tr></thead>
                    <tbody>
                      {paginate(products, pPg).map(p => (
                        <tr key={p._id} className="border-b border-line hover:bg-slate-50 transition-colors">
                          <td className="px-5 py-3">
                            <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100 flex-shrink-0">
                              <img src={p.images?.[0] || ""} alt="" className="w-full h-full object-cover" onError={e => { (e.target as any).style.display = "none"; }} />
                            </div>
                          </td>
                          <td className="px-5 py-3 text-ink text-sm font-medium max-w-[220px]">
                            <p className="truncate">{p.title}</p>
                            {p.sourceUrl && (
                              <a href={p.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-brand-600">
                                {p.sourcePlatform || "Source"} <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </td>
                          <td className="px-5 py-3 text-gray-600 text-sm">{p.category}{p.subcategory && ` / ${p.subcategory}`}</td>
                          <td className="px-5 py-3 text-brand-600 font-bold text-sm">₹{p.price}</td>
                          <td className="px-5 py-3 text-slate-600 text-sm">{(p.costPrice || p.wholesalePrice) ? `₹${p.costPrice || p.wholesalePrice}` : <span className="text-gray-300">—</span>}</td>
                          <td className="px-5 py-3">
                            {(p.costPrice || p.wholesalePrice)
                              ? <span className="text-emerald-700 text-xs font-bold bg-emerald-50 px-2 py-0.5 rounded-full whitespace-nowrap">
                                  {p.marginPercent ?? Math.round(((p.price - (p.costPrice || p.wholesalePrice!)) / (p.costPrice || p.wholesalePrice!)) * 100)}% · ₹{Math.round(p.price - (p.costPrice || p.wholesalePrice!))}
                                </span>
                              : <span className="text-slate-300 text-xs">—</span>}
                          </td>
                          <td className="px-5 py-3 text-gray-600 text-sm">{p.stock}</td>
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2">
                              <button onClick={() => editProduct(p)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                              <button onClick={() => { const review = prompt("Enter admin review for this product:"); if (review) addAdminReview(p._id, review); }} className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors" title="Add Admin Review"><Star className="w-3.5 h-3.5" /></button>
                              <button onClick={() => deleteProduct(p._id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="px-6 py-3 border-t border-line flex items-center justify-between">
                  <span className="text-gray-500 text-xs">Page {pPg} of {totalPages(products)}</span>
                  <div className="flex gap-2">
                    <button onClick={() => setPPg(p => Math.max(1, p - 1))} disabled={pPg === 1} className="px-3 py-1.5 text-xs text-gray-600 bg-slate-100 hover:bg-slate-200 rounded-lg disabled:opacity-40 transition-colors">Prev</button>
                    <button onClick={() => setPPg(p => Math.min(totalPages(products), p + 1))} disabled={pPg >= totalPages(products)} className="px-3 py-1.5 text-xs text-gray-600 bg-slate-100 hover:bg-slate-200 rounded-lg disabled:opacity-40 transition-colors">Next</button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════ MARGINS ══════════════ */}
          {active === "pricing" && (
            <div className="space-y-6">
              <div className="bg-white border border-line rounded-2xl p-5 sm:p-6">
                <div className="flex items-start gap-3 mb-5">
                  <div className="w-10 h-10 bg-brand-50 rounded-xl flex items-center justify-center shrink-0">
                    <DollarSign className="w-5 h-5 text-brand-600" />
                  </div>
                  <div>
                    <h3 className="text-ink font-bold">Margin manager</h3>
                    <p className="text-slate-500 text-sm mt-0.5">
                      Selling price = supplier price + your margin (20–100%), rounded up to the next rupee. Only products with a supplier price are changed.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-4 items-end">
                  <div>
                    <div className="flex justify-between items-end mb-1.5">
                      <label htmlFor="dp-margin" className="block text-slate-600 text-xs font-semibold">Margin</label>
                      <span className="flex items-baseline gap-0.5">
                        <input type="number" inputMode="numeric" min={20} max={100} value={dpForm.margin} aria-label="Margin percent"
                          onChange={e => setDpForm(f => ({ ...f, margin: e.target.value }))}
                          className="w-[4.5ch] text-right text-xl font-extrabold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none text-brand-600 bg-transparent border-b-2 border-dashed border-brand-200 focus:border-brand-500 focus:outline-none" />
                        <span className="text-xl font-extrabold text-brand-600">%</span>
                      </span>
                    </div>
                    <input id="dp-margin" type="range" min={20} max={100} step={1} value={dpForm.margin}
                      onChange={e => setDpForm(f => ({ ...f, margin: e.target.value }))} className="w-full accent-[#d6246e]" />
                  </div>
                  <div>
                    <label htmlFor="dp-target" className="block text-slate-600 text-xs font-semibold mb-1.5">Apply to</label>
                    <select id="dp-target" value={dpForm.productId} onChange={e => setDpForm(f => ({ ...f, productId: e.target.value }))}
                      className="w-full h-11 bg-white border border-line text-ink rounded-xl px-3 text-sm focus:outline-none focus:border-brand-400">
                      <option value="">All products with a supplier price</option>
                      {products.filter(p => p.costPrice || p.wholesalePrice).map(p => <option key={p._id} value={p._id}>{p.title}</option>)}
                    </select>
                  </div>
                  <button onClick={applyMarginToAll} disabled={loading}
                    className="h-11 flex items-center justify-center gap-2 bg-brand-500 hover:bg-brand-600 text-white font-bold px-6 rounded-xl text-sm transition-colors disabled:opacity-50">
                    <Settings className="w-4 h-4" /> Apply
                  </button>
                </div>
                {dpMsg && (
                  <div className="mt-4 flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-4 py-3 rounded-xl">
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> {dpMsg}
                  </div>
                )}
              </div>

              <div className="bg-white border border-line rounded-2xl overflow-hidden">
                <div className="px-5 sm:px-6 py-4 border-b border-line">
                  <h4 className="text-ink font-bold">Profit per product</h4>
                  <p className="text-slate-500 text-xs mt-0.5">What each sale earns you after paying the supplier</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px]">
                    <thead><tr className="border-b border-line">
                      {["Product","Supplier price","Selling price","Margin","Profit / unit","Source"].map(h => (
                        <th key={h} className="text-left text-xs text-gray-500 font-semibold uppercase tracking-wider px-5 py-3">{h}</th>
                      ))}
                    </tr></thead>
                    <tbody>
                      {products.map(p => {
                        const cost = p.costPrice || p.wholesalePrice;
                        const pct = cost ? (p.marginPercent ?? Math.round(((p.price - cost) / cost) * 100)) : null;
                        const outOfRange = pct !== null && (pct < 20 || pct > 100);
                        return (
                          <tr key={p._id} className="border-b border-line hover:bg-slate-50 transition-colors">
                            <td className="px-5 py-3 text-ink text-sm font-medium max-w-[240px] truncate">{p.title}</td>
                            <td className="px-5 py-3 text-gray-600 text-sm">{cost ? `₹${cost}` : <span className="text-gray-300">Not set</span>}</td>
                            <td className="px-5 py-3 text-ink font-bold text-sm">₹{p.price}</td>
                            <td className="px-5 py-3">
                              {pct !== null
                                ? <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${outOfRange ? "text-amber-700 bg-amber-50" : "text-emerald-700 bg-emerald-50"}`}>{pct}%</span>
                                : <span className="text-gray-300 text-xs">—</span>}
                            </td>
                            <td className="px-5 py-3 text-emerald-700 font-bold text-sm">{cost ? `₹${Math.round(p.price - cost)}` : <span className="text-gray-300 font-normal">—</span>}</td>
                            <td className="px-5 py-3 text-sm">
                              {p.sourceUrl
                                ? <a href={p.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-600 font-semibold hover:underline">{p.sourcePlatform || "Open"} <ExternalLink className="w-3 h-3" /></a>
                                : <span className="text-gray-300">Manual</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="px-5 sm:px-6 py-4 border-t border-line bg-slate-50 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                  <span className="text-emerald-700 font-semibold">{products.filter(p => p.costPrice || p.wholesalePrice).length} products with a supplier price</span>
                  <span className="text-gray-500">{products.filter(p => !(p.costPrice || p.wholesalePrice)).length} without (margin can't be calculated)</span>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════ ORDERS ══════════════ */}
          {active === "orders" && (
            <div className="space-y-4">
              <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
                {["All", "Confirmed", "Processing", "Shipped", "Delivered", "Pending", "Cancelled"].map(s => {
                  const n = s === "All" ? orders.length : orders.filter(o => o.status === s).length;
                  return (
                    <button key={s} onClick={() => { setOrderFilter(s); setOPg(1); }}
                      className={`shrink-0 h-9 px-3.5 rounded-full text-sm font-semibold border transition-colors ${orderFilter === s ? "bg-ink text-white border-ink" : "bg-white text-slate-700 border-line hover:border-slate-300"}`}>
                      {s === "Pending" ? "Unpaid" : s === "Confirmed" ? "To pack" : s} <span className="opacity-60">{n}</span>
                    </button>
                  );
                })}
              </div>

              <div className="bg-white border border-line rounded-2xl overflow-hidden">
                <div className="px-4 sm:px-6 py-4 border-b border-line flex items-center gap-3">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                    <input value={orderSearch} onChange={e => setOrderSearch(e.target.value)} onKeyDown={e => e.key === "Enter" && fetchAll()}
                      placeholder="Order no., name, email or phone…"
                      className="w-full h-10 bg-white border border-line text-ink placeholder-slate-400 rounded-xl pl-9 pr-4 text-sm focus:outline-none focus:border-brand-400" />
                  </div>
                  <span className="text-gray-500 text-sm hidden sm:inline">{filteredOrders.length} orders</span>
                </div>

                {/* Phones: cards */}
                <div className="md:hidden divide-y divide-line">
                  {paginate(filteredOrders, oPg).map(o => {
                    const sc = STATUS_COLORS[o.status] || { text: "text-gray-600", bg: "bg-slate-100" };
                    const isExp = expandedOrder === o._id;
                    return (
                      <div key={o._id} className={isExp ? "bg-slate-50" : ""}>
                        <button onClick={() => openOrder(o)} className="w-full text-left px-4 py-3.5 flex gap-3">
                          <div className="flex-1 min-w-0">
                            <p className="font-mono text-sm font-semibold text-ink">{o.orderNumber || `#${o._id.slice(-6).toUpperCase()}`}</p>
                            <p className="text-sm text-slate-700 truncate">{o.address?.fullName || o.userId?.name || "—"} · {new Date(o.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">{paymentLabel(o)}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-extrabold text-ink">₹{Math.round(o.totalAmount)}</p>
                            {o.profit != null && o.status !== "Cancelled" && <p className="text-xs font-bold text-emerald-600">+₹{Math.round(o.profit)}</p>}
                          </div>
                        </button>
                        <div className="px-4 pb-3 -mt-1 flex items-center gap-2">
                          <select value={o.status} onChange={e => updateOrderStatus(o, e.target.value)} disabled={o.status === "Cancelled"}
                            className={`h-9 text-xs font-bold px-2.5 rounded-lg border-0 focus:outline-none ${sc.text} ${sc.bg}`}>
                            {["Pending","Confirmed","Processing","Shipped","Delivered","Cancelled"].map(s => <option key={s} value={s}>{s === "Pending" ? "Unpaid" : s}</option>)}
                          </select>
                          <button onClick={() => downloadInvoice(o)} className="h-9 px-3 rounded-lg text-xs font-bold text-emerald-700 bg-emerald-50 flex items-center gap-1"><Download className="w-3.5 h-3.5" /> Invoice</button>
                          <button onClick={() => openOrder(o)} className="ml-auto h-9 px-3 rounded-lg text-xs font-bold text-slate-700 bg-slate-100">{isExp ? "Hide" : "Details"}</button>
                        </div>
                        {isExp && <div className="px-4 pb-4">{renderOrderDetail(o)}</div>}
                      </div>
                    );
                  })}
                  {filteredOrders.length === 0 && <p className="px-4 py-12 text-center text-slate-500 text-sm">No orders here yet.</p>}
                </div>

                {/* Tablets & desktop: table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full min-w-[820px]">
                    <thead><tr className="border-b border-line">
                      {["Order","Customer","Amount","Payment","Profit","Status","Date",""].map(h => (
                        <th key={h} className="text-left text-xs text-gray-500 font-semibold uppercase tracking-wider px-5 py-3">{h}</th>
                      ))}
                    </tr></thead>
                    <tbody>
                      {paginate(filteredOrders, oPg).map(o => {
                        const sc = STATUS_COLORS[o.status] || { text: "text-gray-600", bg: "bg-slate-100" };
                        const isExp = expandedOrder === o._id;
                        const paid = paymentLabel(o);
                        return (
                          <Fragment key={o._id}>
                            <tr className={`border-b border-line hover:bg-slate-50 transition-colors cursor-pointer ${isExp ? "bg-slate-50" : ""}`} onClick={() => openOrder(o)}>
                              <td className="px-5 py-3 text-ink text-sm font-mono font-semibold">{o.orderNumber || `#${o._id.slice(-6).toUpperCase()}`}</td>
                              <td className="px-5 py-3">
                                <p className="text-ink text-sm font-medium">{o.address?.fullName || o.userId?.name || "—"}</p>
                                <p className="text-gray-500 text-xs">{o.address?.phone || o.userId?.email || ""}</p>
                              </td>
                              <td className="px-5 py-3 text-ink font-bold text-sm">₹{Math.round(o.totalAmount)}</td>
                              <td className="px-5 py-3">
                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${/Paid online|paid/.test(paid) ? "text-emerald-700 bg-emerald-50" : /Refund/.test(paid) ? "text-violet-700 bg-violet-50" : paid === "Not paid yet" ? "text-amber-700 bg-amber-50" : "text-slate-700 bg-slate-100"}`}>{paid}</span>
                              </td>
                              <td className="px-5 py-3 text-emerald-600 font-bold text-sm">{o.profit != null && o.status !== "Cancelled" ? `₹${Math.round(o.profit)}` : "—"}</td>
                              <td className="px-5 py-3" onClick={e => e.stopPropagation()}>
                                <select value={o.status} onChange={e => updateOrderStatus(o, e.target.value)}
                                  disabled={o.status === "Cancelled"}
                                  className={`text-xs font-bold px-2.5 py-1.5 rounded-lg border-0 cursor-pointer focus:outline-none disabled:cursor-default ${sc.text} ${sc.bg}`}>
                                  {["Pending","Confirmed","Processing","Shipped","Delivered","Cancelled"].map(s => <option key={s} value={s}>{s === "Pending" ? "Unpaid" : s}</option>)}
                                </select>
                              </td>
                              <td className="px-5 py-3 text-slate-500 text-sm whitespace-nowrap">{new Date(o.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</td>
                              <td className="px-5 py-3" onClick={e => e.stopPropagation()}>
                                <div className="flex items-center gap-1">
                                  <button onClick={() => openOrder(o)} aria-label="Details" className="p-1.5 text-gray-600 hover:text-ink hover:bg-slate-100 rounded-lg">
                                    {isExp ? <ChevronUp className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                  </button>
                                  <button onClick={() => downloadInvoice(o)} className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg" title="Download invoice"><Download className="w-3.5 h-3.5" /></button>
                                </div>
                              </td>
                            </tr>
                            {isExp && (
                              <tr className="bg-slate-50">
                                <td colSpan={8} className="px-5 py-4">
                                  {renderOrderDetail(o)}
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                      {filteredOrders.length === 0 && <tr><td colSpan={8} className="px-5 py-12 text-center text-slate-500 text-sm">No orders here yet.</td></tr>}
                    </tbody>
                  </table>
                </div>

                <div className="px-6 py-3 border-t border-line flex items-center justify-between">
                  <span className="text-gray-500 text-xs">Page {oPg} of {totalPages(filteredOrders)}</span>
                  <div className="flex gap-2">
                    <button onClick={() => setOPg(p => Math.max(1, p - 1))} disabled={oPg === 1} className="px-3 py-1.5 text-xs text-gray-600 bg-slate-100 hover:bg-slate-200 rounded-lg disabled:opacity-40">Prev</button>
                    <button onClick={() => setOPg(p => Math.min(totalPages(filteredOrders), p + 1))} disabled={oPg >= totalPages(filteredOrders)} className="px-3 py-1.5 text-xs text-gray-600 bg-slate-100 hover:bg-slate-200 rounded-lg disabled:opacity-40">Next</button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════ SETTINGS ══════════════ */}
          {active === "settings" && adminSettings && (
            <div className="space-y-5 max-w-3xl">
              <div className="bg-white border border-line rounded-2xl p-5 sm:p-6 space-y-4">
                <h3 className="text-ink font-bold flex items-center gap-2"><CreditCard className="w-4 h-4 text-brand-500" /> Payment methods</h3>
                {([
                  ["onlineEnabled", "Online payment (Razorpay)", "UPI, cards, net banking and wallets. Money goes straight to your Razorpay account."],
                  ["codEnabled", "Cash on delivery", "Customer pays the courier on delivery."],
                ] as const).map(([k, title, sub]) => (
                  <label key={k} className="flex items-start justify-between gap-4 p-4 rounded-xl border border-line cursor-pointer">
                    <span><span className="block text-sm font-bold text-ink">{title}</span><span className="block text-xs text-slate-500 mt-0.5">{sub}</span></span>
                    <input type="checkbox" checked={adminSettings[k]} onChange={e => saveSettings({ [k]: e.target.checked })} className="mt-1 w-5 h-5 shrink-0 accent-[#d6246e]" />
                  </label>
                ))}
                <div className="p-4 rounded-xl border border-line">
                  <label htmlFor="cod-fee" className="block text-sm font-bold text-ink">COD charge (₹)</label>
                  <p className="text-xs text-slate-500 mt-0.5 mb-2">Extra amount added to cash-on-delivery orders to cover courier COD fees. 0 = free.</p>
                  <div className="flex gap-2">
                    <input id="cod-fee" type="number" min={0} value={codFeeDraft} onChange={e => setCodFeeDraft(e.target.value)}
                      className="w-32 h-10 bg-white border border-line rounded-lg px-3 text-sm focus:outline-none focus:border-brand-400" />
                    <button onClick={() => saveSettings({ codFee: Number(codFeeDraft) || 0 })} className="h-10 px-4 rounded-lg bg-ink text-white text-sm font-bold">Save</button>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-line rounded-2xl p-5 sm:p-6 space-y-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-ink font-bold flex items-center gap-2"><Send className="w-4 h-4 text-sky-500" /> Telegram bot</h3>
                  {tgStatus?.connected
                    ? <span className="text-xs font-bold px-2.5 py-1 rounded-full text-emerald-700 bg-emerald-50">Connected · @{tgStatus.botUsername}</span>
                    : <span className="text-xs font-bold px-2.5 py-1 rounded-full text-slate-600 bg-slate-100">Not connected</span>}
                </div>
                <p className="text-slate-600">Share a product to the bot to list it, get a message for every new order, and manage orders, products and settings from your phone.</p>

                {!tgStatus?.connected ? (
                  <div className="space-y-3">
                    <ol className="list-decimal pl-5 space-y-1 text-slate-600">
                      <li>In Telegram, open <b>@BotFather</b> → <b>/mybots</b> → your bot → <b>API Token</b> and copy it (or <b>/newbot</b> to make one).</li>
                      <li>Paste it below and tap <b>Connect bot</b>. Add your chat ID if you know it — otherwise use the link that appears after connecting.</li>
                    </ol>
                    <div>
                      <label htmlFor="tg-token" className="block text-xs font-semibold text-slate-600 mb-1.5">Bot token</label>
                      <input id="tg-token" type="password" autoComplete="off" value={tgToken} onChange={e => setTgToken(e.target.value)} placeholder="123456789:AA…"
                        className="w-full h-11 bg-white border border-line rounded-xl px-3 font-mono text-sm focus:outline-none focus:border-brand-400" />
                    </div>
                    <div>
                      <label htmlFor="tg-chats" className="block text-xs font-semibold text-slate-600 mb-1.5">Your chat ID <span className="font-normal text-slate-400">(optional)</span></label>
                      <input id="tg-chats" inputMode="numeric" value={tgChats} onChange={e => setTgChats(e.target.value)} placeholder="e.g. 7994450727"
                        className="w-full h-11 bg-white border border-line rounded-xl px-3 text-sm focus:outline-none focus:border-brand-400" />
                    </div>
                    <button onClick={() => tgAction("connect")} disabled={!tgToken.trim() || !!tgBusy}
                      className="h-11 px-5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-bold disabled:opacity-50 flex items-center gap-2">
                      <Send className="w-4 h-4" /> {tgBusy === "connect" ? "Connecting…" : "Connect bot"}
                    </button>
                    <p className="text-xs text-slate-500">The token is stored only on your server and is never shown again.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {tgStatus.connectLink && (
                      <div className="rounded-xl bg-sky-50 border border-sky-200 p-3">
                        <p className="font-semibold text-sky-900">Link a phone or group in one tap</p>
                        <p className="text-xs text-sky-800 mt-0.5">Open this on the phone you want to control the store from, then press <b>Start</b>.</p>
                        <a href={tgStatus.connectLink} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-sky-500 text-white text-sm font-bold">
                          <Send className="w-4 h-4" /> Open @{tgStatus.botUsername}
                        </a>
                      </div>
                    )}
                    <div>
                      <label htmlFor="tg-chats2" className="block text-xs font-semibold text-slate-600 mb-1.5">Allowed chat IDs <span className="font-normal text-slate-400">— only these chats can use the bot</span></label>
                      <div className="flex gap-2">
                        <input id="tg-chats2" value={tgChats} onChange={e => setTgChats(e.target.value)} placeholder="No chats linked yet"
                          className="flex-1 min-w-0 h-10 bg-white border border-line rounded-lg px-3 text-sm focus:outline-none focus:border-brand-400" />
                        <button onClick={() => tgAction("save")} disabled={!!tgBusy} className="h-10 px-4 rounded-lg bg-ink text-white text-sm font-bold">Save</button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => tgAction("test")} disabled={!!tgBusy} className="h-10 px-4 rounded-lg border border-line text-sm font-semibold text-slate-700 hover:bg-slate-50">{tgBusy === "test" ? "Sending…" : "Send test message"}</button>
                      <button onClick={() => tgAction("disconnect")} disabled={!!tgBusy} className="h-10 px-4 rounded-lg border border-red-200 text-sm font-semibold text-red-700 hover:bg-red-50">Disconnect</button>
                    </div>
                    <p className="text-xs text-slate-500">New products from the bot start at <b>{tgStatus.defaultMargin}%</b> margin — change it in the bot with <code className="bg-slate-100 px-1 rounded">/margin 40</code>.</p>
                  </div>
                )}
              </div>

              <div className="bg-white border border-line rounded-2xl p-5 sm:p-6 space-y-3 text-sm">
                <h3 className="text-ink font-bold flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-brand-500" /> Razorpay connection</h3>
                <div className="flex flex-wrap gap-2">
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${adminSettings.razorpayMode === "live" ? "text-emerald-700 bg-emerald-50" : "text-amber-700 bg-amber-50"}`}>
                    {adminSettings.razorpayMode === "live" ? "Live mode — real payments" : "Test mode — no real money"}
                  </span>
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${adminSettings.webhookConfigured ? "text-emerald-700 bg-emerald-50" : "text-amber-700 bg-amber-50"}`}>
                    Webhook {adminSettings.webhookConfigured ? "connected" : "not set up"}
                  </span>
                </div>
                <ol className="list-decimal pl-5 space-y-1.5 text-slate-600">
                  <li>In the Razorpay dashboard, open <b>Account & Settings → API Keys</b> and generate <b>Live</b> keys.</li>
                  <li>In Vercel → your <b>backend</b> project → Settings → Environment Variables, set <code className="bg-slate-100 px-1 rounded">RAZORPAY_KEY</code> and <code className="bg-slate-100 px-1 rounded">RAZORPAY_SECRET</code>.</li>
                  <li>In Razorpay → <b>Webhooks</b>, add this URL with events <b>payment.captured</b>, <b>order.paid</b> and <b>payment.failed</b>:
                    <button onClick={() => { navigator.clipboard?.writeText(adminSettings.webhookUrl); toast.success("Webhook URL copied"); }}
                      className="mt-1.5 flex items-center gap-2 w-full text-left font-mono text-xs bg-slate-100 rounded-lg px-3 py-2 break-all"><Copy className="w-3.5 h-3.5 shrink-0" /> {adminSettings.webhookUrl}</button>
                  </li>
                  <li>Copy the webhook secret Razorpay shows into <code className="bg-slate-100 px-1 rounded">RAZORPAY_WEBHOOK_SECRET</code> in Vercel, then redeploy.</li>
                </ol>
                <p className="text-xs text-slate-500">The webhook confirms orders even if a customer closes the page right after paying.</p>
              </div>
            </div>
          )}

          {/* ══════════════ USERS ══════════════ */}
          {active === "users" && (
            <div className="bg-white border border-line rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-line flex items-center gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input value={userSearch} onChange={e => setUserSearch(e.target.value)} onKeyDown={e => e.key === "Enter" && fetchAll()}
                    placeholder="Search users..."
                    className="w-full bg-white border border-line text-ink placeholder-slate-400 rounded-xl pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-brand-400 transition-colors" />
                </div>
                <span className="text-gray-500 text-sm">{users.length} total</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px]">
                  <thead><tr className="border-b border-line">
                    {["Name","Email","Phone","Role","Supercoins","Joined","Status","Actions"].map(h => (
                      <th key={h} className="text-left text-xs text-gray-500 font-semibold uppercase tracking-wider px-5 py-3">{h}</th>
                    ))}
                  </tr></thead>
                  <tbody>
                    {paginate(users, uPg).map(u => (
                      <tr key={u._id} className="border-b border-line hover:bg-slate-50 transition-colors">
                        <td className="px-5 py-3 text-ink text-sm font-medium">{u.name}</td>
                        <td className="px-5 py-3 text-gray-600 text-sm">{u.email}</td>
                        <td className="px-5 py-3 text-gray-600 text-sm">{u.phone || "—"}</td>
                        <td className="px-5 py-3">
                          <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${u.role === "admin" ? "text-violet-600 bg-violet-50" : "text-gray-600 bg-slate-100"}`}>
                            {u.role}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <span className="text-amber-600 text-sm font-bold flex items-center gap-1">
                            <Zap className="w-3 h-3" />{u.supercoins || 0}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-slate-500 text-sm">{new Date(u.createdAt).toLocaleDateString("en-IN")}</td>
                        <td className="px-5 py-3">
                          <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${u.isBanned ? "text-red-600 bg-red-50" : "text-emerald-600 bg-emerald-50"}`}>
                            {u.isBanned ? "Banned" : "Active"}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <button onClick={() => toggleBan(u)}
                            className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors ${u.isBanned ? "text-emerald-600 hover:bg-emerald-50" : "text-red-600 hover:bg-red-50"}`}>
                            {u.isBanned ? "Unban" : "Ban"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-6 py-3 border-t border-line flex items-center justify-between">
                <span className="text-gray-500 text-xs">Page {uPg} of {totalPages(users)}</span>
                <div className="flex gap-2">
                  <button onClick={() => setUPg(p => Math.max(1, p - 1))} disabled={uPg === 1} className="px-3 py-1.5 text-xs text-gray-600 bg-slate-100 hover:bg-slate-200 rounded-lg disabled:opacity-40 transition-colors">Prev</button>
                  <button onClick={() => setUPg(p => Math.min(totalPages(users), p + 1))} disabled={uPg >= totalPages(users)} className="px-3 py-1.5 text-xs text-gray-600 bg-slate-100 hover:bg-slate-200 rounded-lg disabled:opacity-40 transition-colors">Next</button>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════ CATEGORIES ══════════════ */}
          {active === "categories" && (
            <div className="space-y-6">
              <div className="bg-white border border-line rounded-2xl p-6">
                <h3 className="text-ink font-bold mb-5 flex items-center gap-2">
                  <Plus className="w-4 h-4 text-brand-500" />
                  {editCId ? "Edit Category" : "Add Category"}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">Name</label>
                    <input value={cForm.name} onChange={e => setCForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Electronics"
                      className="w-full bg-white border border-line text-ink placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-brand-400 transition-colors" />
                  </div>
                  <div>
                    <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">Subcategories (comma separated)</label>
                    <input value={cForm.subcategories} onChange={e => setCForm(f => ({ ...f, subcategories: e.target.value }))} placeholder="e.g. Phones, Laptops, Tablets"
                      className="w-full bg-white border border-line text-ink placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-brand-400 transition-colors" />
                  </div>
                </div>
                <div className="flex gap-3">
                  <button onClick={saveCategory} className="flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-all">
                    <Plus className="w-4 h-4" />{editCId ? "Update" : "Add Category"}
                  </button>
                  {editCId && (
                    <button onClick={() => { setEditCId(null); setCForm({ name: "", subcategories: "" }); }}
                      className="px-6 py-2.5 bg-slate-100 hover:bg-slate-200 text-gray-600 font-semibold rounded-xl text-sm transition-colors">
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {categories.map(c => (
                  <div key={c._id} className="bg-white border border-line rounded-2xl p-5 hover:border-slate-300 transition-colors">
                    <div className="flex items-start justify-between mb-3">
                      <h4 className="text-ink font-bold">{c.name}</h4>
                      <div className="flex gap-1">
                        <button onClick={() => { setEditCId(c._id); setCForm({ name: c.name, subcategories: c.subcategories.join(", ") }); }}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                        <button onClick={async () => { if (confirm("Delete?")) { await API.delete(`/api/categories/${c._id}`); fetchAll(); } }}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {c.subcategories.map(s => (
                        <span key={s} className="text-xs text-gray-600 bg-slate-100 px-2 py-1 rounded-lg">{s}</span>
                      ))}
                      {c.subcategories.length === 0 && <span className="text-gray-300 text-xs">No subcategories</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ══════════════ EMAIL TEMPLATES ══════════════ */}
          {active === "templates" && (
            <div className="space-y-6">
              <div className="bg-white border border-line rounded-2xl p-6">
                <h3 className="text-ink font-bold mb-5 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-brand-500" />
                  {editTId ? "Edit Template" : "New Template"}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                  {[
                    { key: "name",    label: "Template Name",    ph: "e.g. Order Confirmation Email" },
                    { key: "subject", label: "Email Subject",     ph: "e.g. Your order has been confirmed!" },
                  ].map(({ key, label, ph }) => (
                    <div key={key}>
                      <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">{label}</label>
                      <input value={(tForm as any)[key]} onChange={e => setTForm(f => ({ ...f, [key]: e.target.value }))} placeholder={ph}
                        className="w-full bg-white border border-line text-ink placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-brand-400 transition-colors" />
                    </div>
                  ))}
                  <div>
                    <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">Template Key</label>
                    <select value={tForm.key} onChange={e => setTForm(f => ({ ...f, key: e.target.value }))}
                      className="w-full bg-white border border-line text-ink rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-brand-400 transition-colors">
                      <option value="">Select Key</option>
                      {["orderConfirmed","orderShipped","orderDelivered","paymentReminder","promo","cartAbandoned","welcomeuser","accountBanned","accountUnbanned"].map(k => (
                        <option key={k} value={k}>{k}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">Type</label>
                    <select value={tForm.type} onChange={e => setTForm(f => ({ ...f, type: e.target.value }))}
                      className="w-full bg-white border border-line text-ink rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-brand-400 transition-colors">
                      <option value="transactional">Transactional (auto-sent)</option>
                      <option value="marketing">Marketing (manual bulk)</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={tForm.isActive} onChange={e => setTForm(f => ({ ...f, isActive: e.target.checked }))} className="w-4 h-4 accent-[#d6246e]" />
                      <span className="text-gray-600 text-sm">Active</span>
                    </label>
                  </div>
                </div>
                <div className="mb-4">
                  <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">HTML Body (use {"{{name}}"}, {"{{orderId}}"} etc.)</label>
                  <textarea value={tForm.html} onChange={e => setTForm(f => ({ ...f, html: e.target.value }))} rows={6} placeholder="<h1>Hello {{name}}</h1>"
                    className="w-full bg-white border border-line text-ink placeholder-slate-400 rounded-xl px-4 py-3 text-sm font-mono focus:outline-none focus:border-brand-400 transition-colors resize-none" />
                </div>
                <div className="flex gap-3">
                  <button onClick={saveTemplate} className="flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-all">
                    <Plus className="w-4 h-4" />{editTId ? "Update" : "Save Template"}
                  </button>
                  {editTId && (
                    <button onClick={() => { setEditTId(null); setTForm({ name: "", key: "", subject: "", html: "", isActive: true, type: "transactional" }); }}
                      className="px-6 py-2.5 bg-slate-100 hover:bg-slate-200 text-gray-600 font-semibold rounded-xl text-sm transition-colors">Cancel</button>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                {templates.map(t => (
                  <div key={t._id} className="bg-white border border-line rounded-2xl p-5 hover:border-slate-300 transition-colors">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="text-ink font-bold text-sm">{t.name}</h4>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${t.type === "marketing" ? "text-violet-600 bg-violet-50" : "text-blue-600 bg-blue-50"}`}>{t.type}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${t.isActive ? "text-emerald-600 bg-emerald-50" : "text-slate-500 bg-slate-100"}`}>{t.isActive ? "Active" : "Inactive"}</span>
                        </div>
                        <p className="text-slate-500 text-xs">Key: <span className="text-brand-600 font-mono">{t.key}</span> · Subject: {t.subject}</p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {t.type === "marketing" && (
                          <button onClick={() => sendBulkMarketing(t)} className="text-xs font-semibold text-violet-600 hover:bg-violet-50 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1">
                            <Mail className="w-3 h-3" /> Send All
                          </button>
                        )}
                        <button onClick={() => { setEditTId(t._id); setTForm({ name: t.name, key: t.key, subject: t.subject, html: t.html, isActive: t.isActive, type: t.type }); }}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                        <button onClick={async () => { if (confirm("Delete?")) { await API.delete(`/api/admin/email-templates/${t._id}`); fetchTemplates(); } }}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                  </div>
                ))}
                {templates.length === 0 && <div className="text-center py-12 text-gray-500">No email templates yet. Create one above.</div>}
              </div>
            </div>
          )}

          {/* ══════════════ SUPERCOINS ══════════════ */}
          {active === "supercoins" && (
            <div className="space-y-6">
              <div className="bg-white border border-line rounded-2xl p-6">
                <h3 className="text-ink font-bold mb-5 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-600" /> Manage Supercoins
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                  <div>
                    <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">Select User</label>
                    <select value={selUser?._id || ""} onChange={e => setSelUser(users.find(u => u._id === e.target.value) || null)}
                      className="w-full bg-white border border-line text-ink rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-brand-400 transition-colors">
                      <option value="">Choose a user...</option>
                      {users.map(u => <option key={u._id} value={u._id}>{u.name} ({u.email}) — {u.supercoins} coins</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">Amount</label>
                    <input type="number" value={coinAmt} onChange={e => setCoinAmt(e.target.value)} placeholder="e.g. 100"
                      className="w-full bg-white border border-line text-ink placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-brand-400 transition-colors" />
                  </div>
                </div>
                {selUser && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-5 flex items-center justify-between">
                    <div>
                      <p className="text-ink font-bold">{selUser.name}</p>
                      <p className="text-gray-600 text-sm">{selUser.email}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-slate-500 text-xs">Current Balance</p>
                      <p className="text-amber-600 font-extrabold text-2xl flex items-center gap-1"><Zap className="w-5 h-5" />{selUser.supercoins}</p>
                    </div>
                  </div>
                )}
                <div className="flex gap-3">
                  <button onClick={() => updateCoins("add")} className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-all">
                    <Plus className="w-4 h-4" /> Add Coins
                  </button>
                  <button onClick={() => updateCoins("deduct")} className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-all">
                    <Trash2 className="w-4 h-4" /> Deduct Coins
                  </button>
                </div>
              </div>

              <div className="bg-white border border-line rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-line">
                  <h4 className="text-ink font-bold">Supercoin Leaderboard</h4>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px]">
                    <thead><tr className="border-b border-line">
                      {["User","Email","Supercoins","Role"].map(h => (
                        <th key={h} className="text-left text-xs text-gray-500 font-semibold uppercase tracking-wider px-5 py-3">{h}</th>
                      ))}
                    </tr></thead>
                    <tbody>
                      {[...users].sort((a, b) => (b.supercoins || 0) - (a.supercoins || 0)).slice(0, 15).map(u => (
                        <tr key={u._id} className="border-b border-line hover:bg-slate-50 transition-colors">
                          <td className="px-5 py-3 text-ink text-sm font-medium">{u.name}</td>
                          <td className="px-5 py-3 text-gray-600 text-sm">{u.email}</td>
                          <td className="px-5 py-3"><span className="text-amber-600 font-bold flex items-center gap-1"><Zap className="w-3 h-3" />{u.supercoins || 0}</span></td>
                          <td className="px-5 py-3"><span className={`text-xs font-bold px-2 py-0.5 rounded-full ${u.role === "admin" ? "text-violet-600 bg-violet-50" : "text-gray-600 bg-slate-100"}`}>{u.role}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════ SLIDER ══════════════ */}
          {active === "slider" && (
            <div className="space-y-6">
              <div className="bg-white border border-line rounded-2xl p-6">
                <h3 className="text-ink font-bold mb-5 flex items-center gap-2">
                  <Plus className="w-4 h-4 text-brand-500" />
                  {editSId ? "Edit Slide" : "Add Slide"}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                  <div>
                    <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">Title</label>
                    <input value={sForm.title} onChange={e => setSForm(f => ({ ...f, title: e.target.value }))} placeholder="Slide title"
                      className="w-full bg-white border border-line text-ink placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-brand-400 transition-colors" />
                  </div>
                  <div>
                    <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">Link</label>
                    <input value={sForm.link} onChange={e => setSForm(f => ({ ...f, link: e.target.value }))} placeholder="https://..."
                      className="w-full bg-white border border-line text-ink placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-brand-400 transition-colors" />
                  </div>
                  <div>
                    <label className="block text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1.5">Image</label>
                    <label className="flex items-center gap-2 border border-dashed border-line hover:border-brand-400 rounded-xl px-4 py-2.5 cursor-pointer bg-slate-50 transition-colors">
                      <Image className="w-4 h-4 text-gray-500" />
                      <span className="text-slate-500 text-sm">{sForm.image ? sForm.image.name : "Choose image"}</span>
                      <input type="file" accept="image/*" className="hidden" onChange={e => setSForm(f => ({ ...f, image: e.target.files?.[0] || null }))} />
                    </label>
                  </div>
                </div>
                <div className="flex gap-3">
                  <button onClick={saveSlide} className="flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-all">
                    <Plus className="w-4 h-4" />{editSId ? "Update Slide" : "Add Slide"}
                  </button>
                  {editSId && (
                    <button onClick={() => { setEditSId(null); setSForm({ title: "", link: "", image: null }); }}
                      className="px-6 py-2.5 bg-slate-100 hover:bg-slate-200 text-gray-600 font-semibold rounded-xl text-sm transition-colors">Cancel</button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {slides.map(s => (
                  <div key={s._id} className="bg-white border border-line rounded-2xl overflow-hidden hover:border-slate-300 transition-colors">
                    <div className="h-40 bg-slate-100 overflow-hidden">
                      <img src={s.image} alt={s.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-4 flex items-center justify-between">
                      <div className="min-w-0">
                        <p className="text-ink font-bold text-sm truncate">{s.title}</p>
                        {s.link && <p className="text-gray-500 text-xs truncate">{s.link}</p>}
                      </div>
                      <div className="flex gap-1 flex-shrink-0">
                        <button onClick={() => { setEditSId(s._id); setSForm({ title: s.title, link: s.link, image: null }); }}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                        <button onClick={async () => { if (confirm("Delete?")) { await API.delete(`/api/slider/${s._id}`); fetchSlides(); } }}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                  </div>
                ))}
                {slides.length === 0 && <div className="col-span-3 text-center py-12 text-gray-500">No slides yet.</div>}
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
