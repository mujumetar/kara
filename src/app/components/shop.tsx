import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Search, ShoppingBag, User, Truck, ShieldCheck, RotateCcw, Star, Package, LayoutDashboard } from "lucide-react";
import { useAppContext } from "../../context/AppContext";
import type { Product } from "../../context/AppContext";

export const FALLBACK_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="100%" height="100%" fill="#f1f1f5"/><g fill="#c4c4cf"><rect x="150" y="150" width="100" height="80" rx="10"/><circle cx="200" cy="190" r="18" fill="#f1f1f5"/></g></svg>`
  );

export const inr = (n: number | null | undefined) =>
  "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN");

export const discountPct = (price: number, mrp?: number | null) =>
  mrp && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;

export function Img({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  return (
    <img
      src={src || FALLBACK_IMG}
      alt={alt}
      loading="lazy"
      className={className}
      onError={(e) => {
        const el = e.currentTarget;
        if (el.src !== FALLBACK_IMG) el.src = FALLBACK_IMG;
      }}
    />
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2 shrink-0" aria-label="sndropshipping home">
      <span className="w-8 h-8 rounded-lg bg-brand-500 flex items-center justify-center">
        <Package className="w-[18px] h-[18px] text-white" strokeWidth={2.5} />
      </span>
      {!compact && (
        <span className="font-extrabold text-[17px] tracking-tight text-ink">
          sn<span className="text-brand-500">dropshipping</span>
        </span>
      )}
    </Link>
  );
}

export function PriceBlock({ price, mrp, size = "md" }: { price: number; mrp?: number | null; size?: "md" | "lg" }) {
  const off = discountPct(price, mrp);
  return (
    <div className="flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5">
      <span className={size === "lg" ? "text-[28px] font-extrabold text-ink leading-none" : "text-[17px] font-extrabold text-ink"}>
        {inr(price)}
      </span>
      {off > 0 && (
        <>
          <span className={`${size === "lg" ? "text-base" : "text-xs"} text-slate-400 line-through`}>{inr(mrp)}</span>
          <span className={`${size === "lg" ? "text-base" : "text-xs"} font-bold text-emerald-600`}>{off}% off</span>
        </>
      )}
    </div>
  );
}

export function RatingPill({ value, count }: { value?: number; count?: number }) {
  if (!value) return null;
  return (
    <span className="inline-flex items-center gap-1">
      <span className="inline-flex items-center gap-0.5 bg-emerald-600 text-white text-[11px] font-bold px-1.5 py-0.5 rounded-md">
        {value.toFixed(1)} <Star className="w-2.5 h-2.5 fill-white" />
      </span>
      {count ? <span className="text-[11px] text-slate-500">({count})</span> : null}
    </span>
  );
}

export function ProductCard({ product }: { product: Product }) {
  const rating = product.avgRating || product.rating;
  const reviewCount = Array.isArray(product.reviews) ? product.reviews.filter((r: any) => r.rating).length : 0;
  const lowStock = product.stock > 0 && product.stock <= 5;
  return (
    <Link
      to={`/products/${product._id}`}
      className="group bg-white rounded-xl border border-line overflow-hidden flex flex-col hover:shadow-[0_6px_24px_-8px_rgba(22,22,29,0.18)] transition-shadow"
    >
      <div className="relative aspect-[4/5] bg-slate-50 overflow-hidden">
        <Img src={product.images?.[0]} alt={product.name} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500" />
        {product.stock === 0 && (
          <span className="absolute inset-x-0 bottom-0 bg-white/90 text-center text-xs font-bold text-slate-600 py-1.5">Out of stock</span>
        )}
        {lowStock && (
          <span className="absolute top-2 left-2 bg-white text-brand-600 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
            Only {product.stock} left
          </span>
        )}
      </div>
      <div className="p-2.5 sm:p-3 flex flex-col gap-1 flex-1">
        <h3 className="text-[13px] sm:text-sm text-slate-600 leading-snug line-clamp-1">{product.name}</h3>
        <PriceBlock price={product.price} mrp={product.mrp} />
        <span className="self-start text-[10.5px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">Free Delivery</span>
        <div className="mt-auto pt-1 min-h-[20px]">
          <RatingPill value={rating} count={reviewCount} />
        </div>
      </div>
    </Link>
  );
}

export function ProductGridSkeleton({ count = 10 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white rounded-xl border border-line overflow-hidden animate-pulse">
          <div className="aspect-[4/5] bg-slate-100" />
          <div className="p-3 space-y-2">
            <div className="h-3 bg-slate-100 rounded w-4/5" />
            <div className="h-4 bg-slate-100 rounded w-1/2" />
            <div className="h-3 bg-slate-100 rounded w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4">
      {products.map((p) => <ProductCard key={p._id} product={p} />)}
    </div>
  );
}

export function EmptyState({ icon: Icon = Package, title, body, action }: { icon?: any; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="bg-white border border-line rounded-2xl px-6 py-14 text-center">
      <div className="w-14 h-14 rounded-2xl bg-brand-50 flex items-center justify-center mx-auto mb-4">
        <Icon className="w-7 h-7 text-brand-500" />
      </div>
      <h2 className="text-lg font-bold text-ink">{title}</h2>
      {body && <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

function SearchBox({ className = "" }: { className?: string }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  useEffect(() => setQ(params.get("q") || ""), [params]);
  return (
    <form
      className={`relative ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        navigate(q.trim() ? `/products?q=${encodeURIComponent(q.trim())}` : "/products");
      }}
      role="search"
    >
      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search for sarees, kurtis, earbuds…"
        aria-label="Search products"
        className="w-full h-11 bg-white border border-line rounded-xl pl-10 pr-4 text-sm text-ink placeholder:text-slate-400 focus:outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100 transition"
      />
    </form>
  );
}

export function SiteHeader() {
  const { user, cart, categories, setAuthModalOpen } = useAppContext();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const activeCat = location.pathname === "/products" ? params.get("category") || "All" : "";
  const count = cart.reduce((a, i) => a + (i.quantity || 1), 0);
  const cats = ["All", ...(Array.isArray(categories) ? categories.map((c: any) => c.name) : [])];

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="h-16 flex items-center gap-3 sm:gap-6">
          <Logo />
          <SearchBox className="hidden md:block flex-1 max-w-xl" />
          <nav className="ml-auto flex items-center gap-1 sm:gap-2">
            {user?.role === "admin" && (
              <button
                onClick={() => navigate("/admin/dashboard")}
                className="hidden sm:flex items-center gap-1.5 h-10 px-3 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                <LayoutDashboard className="w-4 h-4" /> Admin
              </button>
            )}
            <button
              onClick={() => (user ? navigate("/profile") : setAuthModalOpen(true))}
              className="flex items-center gap-1.5 h-10 px-2.5 sm:px-3 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100"
              aria-label={user ? "Your profile" : "Sign in"}
            >
              <User className="w-5 h-5" />
              <span className="hidden sm:inline">{user ? user.name?.split(" ")[0] : "Sign in"}</span>
            </button>
            <button
              onClick={() => navigate("/cart")}
              className="relative flex items-center gap-1.5 h-10 px-2.5 sm:px-3 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100"
              aria-label={`Cart, ${count} items`}
            >
              <ShoppingBag className="w-5 h-5" />
              <span className="hidden sm:inline">Cart</span>
              {count > 0 && (
                <span className="absolute top-1 left-6 sm:left-7 min-w-[18px] h-[18px] px-1 bg-brand-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                  {count}
                </span>
              )}
            </button>
          </nav>
        </div>
        <SearchBox className="md:hidden pb-3" />
      </div>
      {cats.length > 1 && (
        <div className="border-t border-line">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1 overflow-x-auto no-scrollbar">
            {cats.map((c) => (
              <button
                key={c}
                onClick={() => navigate(c === "All" ? "/products" : `/products?category=${encodeURIComponent(c)}`)}
                className={`shrink-0 h-11 px-3 text-[13px] font-semibold border-b-2 transition-colors ${
                  activeCat === c ? "border-brand-500 text-brand-600" : "border-transparent text-slate-600 hover:text-ink"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}

export function TrustStrip() {
  const items = [
    { Icon: Truck, title: "Free delivery", sub: "On every order" },
    { Icon: RotateCcw, title: "7-day returns", sub: "Easy & no questions" },
    { Icon: ShieldCheck, title: "Secure payments", sub: "UPI, cards & COD" },
  ];
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-4">
      {items.map(({ Icon, title, sub }) => (
        <div key={title} className="bg-white border border-line rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row items-center sm:items-start gap-1.5 sm:gap-3 text-center sm:text-left">
          <Icon className="w-5 h-5 text-brand-500 shrink-0 sm:mt-0.5" />
          <div>
            <p className="text-[12px] sm:text-sm font-bold text-ink leading-tight">{title}</p>
            <p className="hidden sm:block text-xs text-slate-500 mt-0.5">{sub}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-white border-t border-line mt-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8">
        <div className="col-span-2">
          <Logo />
          <p className="text-sm text-slate-500 mt-3 max-w-xs leading-relaxed">
            Trending products at honest prices, delivered free to your door.
          </p>
        </div>
        <div>
          <p className="text-sm font-bold text-ink mb-3">Shop</p>
          <ul className="space-y-2 text-sm text-slate-500">
            <li><Link to="/products" className="hover:text-ink">All products</Link></li>
            <li><Link to="/cart" className="hover:text-ink">Cart</Link></li>
            <li><Link to="/profile" className="hover:text-ink">My orders</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-bold text-ink mb-3">Help</p>
          <ul className="space-y-2 text-sm text-slate-500">
            <li><Link to="/about" className="hover:text-ink">About us</Link></li>
            <li><a href="mailto:hello@sndropshipping.com" className="hover:text-ink break-all">hello@sndropshipping.com</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="max-w-7xl mx-auto px-4 sm:px-6 py-4 text-xs text-slate-400">© {new Date().getFullYear()} sndropshipping. All rights reserved.</p>
      </div>
    </footer>
  );
}

export function PageShell({ children, footer = true }: { children: React.ReactNode; footer?: boolean }) {
  return (
    <>
      <SiteHeader />
      <main className="min-h-[70vh]">{children}</main>
      {footer && <SiteFooter />}
    </>
  );
}

export const btn = {
  primary:
    "inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-brand-500 hover:bg-brand-600 active:bg-brand-700 text-white text-sm font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed",
  outline:
    "inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl border-2 border-brand-500 text-brand-600 hover:bg-brand-50 text-sm font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed",
  ghost:
    "inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors",
};

export const inputCls =
  "w-full h-11 bg-white border border-line rounded-xl px-3.5 text-sm text-ink placeholder:text-slate-400 focus:outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100 transition";
export const labelCls = "block text-xs font-semibold text-slate-600 mb-1.5";
