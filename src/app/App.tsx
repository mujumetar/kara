import { useEffect, useMemo, useState } from "react";
import { Routes, Route, Navigate, Link, useSearchParams, useLocation } from "react-router-dom";
import { ArrowRight, SlidersHorizontal, Search, Truck, RotateCcw, BadgeIndianRupee, Heart } from "lucide-react";
import { Toaster } from "sonner";
import API from "../api";
import { useAppContext } from "../context/AppContext";
import type { Product } from "../context/AppContext";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import ProductDetails from "./pages/ProductDetails";
import AuthModal from "./components/AuthModal";
import AdminPanel from "./pages/AdminPanel";
import UserProfile from "./pages/UserProfile";
import OrderDetails from "./pages/OrderDetails";
import Seo from "./components/Seo";
import { siteJsonLd } from "../lib/seoSchema.js";
import {
  PageShell, ProductGrid, ProductGridSkeleton, TrustStrip, EmptyState, Img, btn, inr,
} from "./components/shop";

// ─── Home ─────────────────────────────────────────────────────────────────────

interface Slide { _id: string; title: string; image: string; link: string }

function HeroBanner() {
  const [slides, setSlides] = useState<Slide[]>([]);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    API.get("/api/slider").then((r) => setSlides(Array.isArray(r.data) ? r.data.filter((s: Slide) => s.image) : [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (slides.length < 2) return;
    const t = setInterval(() => setIdx((i) => (i + 1) % slides.length), 4500);
    return () => clearInterval(t);
  }, [slides.length]);

  if (slides.length) {
    const s = slides[idx];
    const inner = <Img src={s.image} alt={s.title || "Offer"} className="w-full h-full object-cover" />;
    return (
      <div className="relative rounded-2xl overflow-hidden aspect-[16/7] sm:aspect-[16/5] bg-brand-50">
        {s.link ? (s.link.startsWith("/") ? <Link to={s.link}>{inner}</Link> : <a href={s.link}>{inner}</a>) : inner}
        {slides.length > 1 && (
          <div className="absolute bottom-3 inset-x-0 flex justify-center gap-1.5">
            {slides.map((_, i) => (
              <button key={i} onClick={() => setIdx(i)} aria-label={`Slide ${i + 1}`}
                className={`h-1.5 rounded-full transition-all ${i === idx ? "w-6 bg-white" : "w-1.5 bg-white/60"}`} />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-50 via-white to-amber-50 border border-brand-100">
      <div className="grid md:grid-cols-2 items-center">
        <div className="p-6 sm:p-10 lg:p-12">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 bg-white border border-brand-100 rounded-full px-3 py-1">
            <BadgeIndianRupee className="w-3.5 h-3.5" /> Lowest prices, every day
          </span>
          <h1 className="mt-4 text-[28px] sm:text-4xl lg:text-5xl font-extrabold text-ink leading-[1.1] tracking-tight">
            Trending styles.<br />
            <span className="text-brand-500">Prices you'll love.</span>
          </h1>
          <p className="mt-3 text-slate-600 text-sm sm:text-base max-w-md">
            Fashion, home and gadgets picked from top suppliers — with free delivery and cash on delivery.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/products" className={btn.primary}>Shop now <ArrowRight className="w-4 h-4" /></Link>
          </div>
        </div>
        <HeroCollage />
      </div>
    </div>
  );
}

function HeroCollage() {
  const { products } = useAppContext();
  const imgs = products.filter((p) => p.images?.[0]).slice(0, 3);
  if (imgs.length < 3) return null;
  return (
    <div className="hidden md:grid grid-cols-2 gap-3 p-8 pl-0 h-full">
      <Link to={`/products/${imgs[0]._id}`} className="row-span-2 rounded-xl overflow-hidden bg-white shadow-sm">
        <Img src={imgs[0].images[0]} alt={imgs[0].name} className="w-full h-full object-cover" />
      </Link>
      {imgs.slice(1).map((p) => (
        <Link key={p._id} to={`/products/${p._id}`} className="rounded-xl overflow-hidden bg-white shadow-sm aspect-square">
          <Img src={p.images[0]} alt={p.name} className="w-full h-full object-cover" />
        </Link>
      ))}
    </div>
  );
}

function CategoryTiles() {
  const { categories, products } = useAppContext();
  const tiles = (Array.isArray(categories) ? categories : []).map((c: any) => ({
    name: c.name,
    img: products.find((p) => p.category === c.name && p.images?.[0])?.images[0],
  }));
  if (!tiles.length) return null;
  return (
    <section>
      <h2 className="text-lg sm:text-xl font-extrabold text-ink mb-3">Shop by category</h2>
      <div className="flex gap-3 sm:gap-4 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        {tiles.map((t) => (
          <Link key={t.name} to={`/products?category=${encodeURIComponent(t.name)}`} className="shrink-0 w-[84px] sm:w-28 text-center group">
            <div className="w-[84px] h-[84px] sm:w-28 sm:h-28 rounded-full overflow-hidden bg-brand-50 border-2 border-white shadow-[0_0_0_1px_var(--color-line)] group-hover:shadow-[0_0_0_2px_var(--color-brand-400)] transition-shadow">
              {t.img ? <Img src={t.img} alt={t.name} className="w-full h-full object-cover" /> : (
                <span className="w-full h-full flex items-center justify-center text-2xl font-extrabold text-brand-400">{t.name[0]}</span>
              )}
            </div>
            <p className="mt-2 text-xs sm:text-sm font-semibold text-slate-700 line-clamp-1">{t.name}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

function HomePage() {
  const { products, fetchProducts } = useAppContext();
  const [loading, setLoading] = useState(products.length === 0);

  useEffect(() => {
    fetchProducts().finally(() => setLoading(false));
  }, []);

  const newest = useMemo(() => [...products].reverse(), [products]);
  const budget = useMemo(() => products.filter((p) => p.price <= 499).slice(0, 10), [products]);

  return (
    <PageShell>
      <Seo title="sndropshipping — Trending fashion, home & gadgets at honest prices" path="/"
        description="Shop trending kurtis, sarees, jewellery, home and lifestyle products online. Free delivery, cash on delivery and 7-day easy returns across India."
        jsonLd={siteJsonLd()} />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-8 sm:space-y-10">
        <HeroBanner />
        <TrustStrip />
        <CategoryTiles />

        {budget.length >= 4 && (
          <section>
            <SectionHead title="Under ₹499" to="/products?max=499" />
            <ProductGrid products={budget} />
          </section>
        )}

        <section>
          <SectionHead title="Products for you" to="/products" />
          {loading ? (
            <ProductGridSkeleton />
          ) : newest.length === 0 ? (
            <EmptyState title="New products are on the way" body="Check back soon — we're adding fresh picks every day." />
          ) : (
            <ProductGrid products={newest.slice(0, 20)} />
          )}
          {newest.length > 20 && (
            <div className="text-center mt-6">
              <Link to="/products" className={btn.outline}>See all products <ArrowRight className="w-4 h-4" /></Link>
            </div>
          )}
        </section>
      </div>
    </PageShell>
  );
}

function SectionHead({ title, to }: { title: string; to: string }) {
  return (
    <div className="flex items-end justify-between mb-3">
      <h2 className="text-lg sm:text-xl font-extrabold text-ink">{title}</h2>
      <Link to={to} className="text-sm font-bold text-brand-600 hover:text-brand-700 flex items-center gap-1">
        View all <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  );
}

// ─── Products listing ─────────────────────────────────────────────────────────

const SORTS = [
  { id: "relevance", label: "Relevance" },
  { id: "new", label: "New arrivals" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "rating", label: "Top rated" },
];

function ProductsPage() {
  const { products, fetchProducts } = useAppContext();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const category = params.get("category") || "";
  const max = Number(params.get("max")) || 0;
  const sort = params.get("sort") || "relevance";
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const f: Record<string, string> = {};
    if (category) f.category = category;
    if (q) f.search = q;
    if (max) f.maxPrice = String(max);
    fetchProducts(f).finally(() => setLoading(false));
    window.scrollTo(0, 0);
  }, [q, category, max]);

  const list = useMemo(() => {
    const l: Product[] = [...products];
    if (sort === "new") l.reverse();
    if (sort === "price-asc") l.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") l.sort((a, b) => b.price - a.price);
    if (sort === "rating") l.sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0));
    return l;
  }, [products, sort]);

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next);
  };

  const heading = q ? `Results for “${q}”` : category || (max ? `Under ${inr(max)}` : "All products");

  return (
    <PageShell>
      <Seo
        title={q ? `Search: ${q} | sndropshipping` : category ? `Buy ${category} online at best prices | sndropshipping` : "Shop all products online | sndropshipping"}
        description={category
          ? `Shop ${category} online at sndropshipping — free delivery, cash on delivery and easy returns across India.`
          : "Browse every product at sndropshipping — free delivery, cash on delivery and 7-day returns across India."}
        path={category ? `/products?category=${encodeURIComponent(category)}` : "/products"}
        noindex={!!q || !!max} />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-ink">{heading}</h1>
            <p className="text-sm text-slate-500 mt-0.5">{loading ? "Loading…" : `${list.length} product${list.length === 1 ? "" : "s"}`}</p>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <SlidersHorizontal className="w-4 h-4" />
            <span className="sr-only sm:not-sr-only">Sort by</span>
            <select value={sort} onChange={(e) => set("sort", e.target.value === "relevance" ? "" : e.target.value)}
              className="h-10 bg-white border border-line rounded-lg px-3 text-sm font-semibold text-ink focus:outline-none focus:border-brand-400">
              {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
        </div>

        {Boolean(q || category || max) && (
          <div className="flex flex-wrap gap-2 mb-4">
            {[["q", q, `“${q}”`], ["category", category, category], ["max", max ? String(max) : "", `Under ${inr(max)}`]]
              .filter(([, v]) => v)
              .map(([k, , label]) => (
                <button key={k} onClick={() => set(k, "")}
                  className="h-8 px-3 rounded-full bg-brand-50 border border-brand-100 text-brand-700 text-xs font-bold">
                  {label} ✕
                </button>
              ))}
          </div>
        )}

        {loading ? <ProductGridSkeleton /> : list.length === 0 ? (
          <EmptyState icon={Search} title="No products found" body="Try a different search or browse all products."
            action={<Link to="/products" className={btn.primary}>Browse all</Link>} />
        ) : <ProductGrid products={list} />}
      </div>
    </PageShell>
  );
}

// ─── About ────────────────────────────────────────────────────────────────────

function AboutPage() {
  const points = [
    { Icon: BadgeIndianRupee, title: "Honest prices", body: "We source directly from trusted suppliers and add only a small margin — so you pay less than you would elsewhere." },
    { Icon: Truck, title: "Free delivery", body: "Every order ships free, straight from the supplier's warehouse to your door, with tracking." },
    { Icon: RotateCcw, title: "Easy returns", body: "Not right? Return it within 7 days of delivery and get your money back." },
    { Icon: Heart, title: "Picked with care", body: "Every product is checked for quality and reviews before it's listed in our store." },
  ];
  return (
    <PageShell>
      <Seo title="About us | sndropshipping" path="/about" description="sndropshipping brings you trending products from verified Indian suppliers with honest prices, free delivery and easy returns." />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <p className="text-xs font-bold uppercase tracking-widest text-brand-600">About us</p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold text-ink leading-tight">Great products, without the markup.</h1>
        <p className="mt-4 text-slate-600 leading-relaxed">
          sndropshipping brings you trending fashion, home and lifestyle products from verified suppliers across India.
          No middlemen stacking prices — just a curated catalogue, fair pricing and doorstep delivery.
        </p>
        <div className="grid sm:grid-cols-2 gap-4 mt-8">
          {points.map(({ Icon, title, body }) => (
            <div key={title} className="bg-white border border-line rounded-2xl p-5">
              <Icon className="w-6 h-6 text-brand-500" />
              <h3 className="mt-3 font-bold text-ink">{title}</h3>
              <p className="mt-1 text-sm text-slate-500 leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </PageShell>
  );
}

// ─── Admin guard ──────────────────────────────────────────────────────────────

function AdminGuard({ children }: { children: React.ReactNode }) {
  const { user, authLoading } = useAppContext();
  if (authLoading) return (
    <div className="min-h-screen flex items-center justify-center">
      <span className="w-6 h-6 border-2 border-brand-200 border-t-brand-500 rounded-full animate-spin" />
    </div>
  );
  if (!user || user.role !== "admin") return <Navigate to="/" replace />;
  return <>{children}</>;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const { isAuthModalOpen } = useAppContext();

  return (
    <div className="min-h-screen bg-page text-ink">
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/products/:id" element={<PageShell><ProductDetails /></PageShell>} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/dropship" element={<Navigate to="/products" replace />} />
        <Route path="/cart" element={<PageShell footer={false}><Seo title="Cart | sndropshipping" noindex /><Cart /></PageShell>} />
        <Route path="/checkout" element={<PageShell footer={false}><Seo title="Checkout | sndropshipping" noindex /><Checkout /></PageShell>} />
        <Route path="/profile" element={<PageShell><Seo title="My account | sndropshipping" noindex /><UserProfile /></PageShell>} />
        <Route path="/orders/:id" element={<PageShell><Seo title="Order details | sndropshipping" noindex /><OrderDetails /></PageShell>} />
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="/admin/:section" element={<AdminGuard><Seo title="Admin | sndropshipping" noindex /><AdminPanel /></AdminGuard>} />
        <Route path="*" element={<HomePage />} />
      </Routes>
      {isAuthModalOpen && <AuthModal />}
      <Toaster position="top-center" richColors closeButton />
    </div>
  );
}
