import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ShoppingBag, ChevronRight, Truck, RotateCcw, ShieldCheck, Zap, Package, Minus, Plus, Share2 } from "lucide-react";
import { toast } from "sonner";
import { useAppContext } from "../../context/AppContext";
import type { Product } from "../../context/AppContext";
import API from "../../api";
import { Img, PriceBlock, RatingPill, EmptyState, btn, discountPct } from "../components/shop";
import Seo from "../components/Seo";
import { productTitle, productDescription, productJsonLd } from "../../lib/seoSchema.js";

interface Review {
  _id: string;
  name: string;
  rating?: number;
  comment: string;
  isAdminReview?: boolean;
  comments?: { name: string; comment: string }[];
  createdAt: string;
}

export default function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart, user } = useAppContext();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [img, setImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [sizeError, setSizeError] = useState(false);
  const [busy, setBusy] = useState<"" | "cart" | "buy">("");
  const [reply, setReply] = useState<{ id: string; text: string } | null>(null);
  const sizeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLoading(true);
    API.get(`/api/products/${id}`)
      .then((res) => {
        const p = { ...res.data, name: res.data.name || res.data.title };
        setProduct(p);
        setImg(0);
        setSize(p.sizes?.length === 1 ? p.sizes[0] : "");
        setColor(p.colors?.[0] || "");
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid md:grid-cols-2 gap-6 animate-pulse">
        <div className="aspect-square bg-slate-100 rounded-2xl" />
        <div className="space-y-4">
          <div className="h-6 bg-slate-100 rounded w-3/4" />
          <div className="h-8 bg-slate-100 rounded w-1/3" />
          <div className="h-24 bg-slate-100 rounded" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <Seo title="Product not found | sndropshipping" noindex />
        <EmptyState title="Product not found" body="It may have sold out or been removed."
          action={<Link to="/products" className={btn.primary}>Browse products</Link>} />
      </div>
    );
  }

  const images = product.images?.length ? product.images : [""];
  const reviews = (Array.isArray(product.reviews) ? product.reviews : []) as Review[];
  const rated = reviews.filter((r) => r.rating);
  const avg = product.avgRating || 0;
  const needsSize = (product.sizes?.length || 0) > 0;
  const soldOut = product.stock === 0;
  const off = discountPct(product.price, product.mrp);

  const add = async (mode: "cart" | "buy") => {
    if (needsSize && !size) {
      setSizeError(true);
      sizeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setBusy(mode);
    const ok = await addToCart(product, qty, { size, color });
    setBusy("");
    if (ok && mode === "buy") navigate("/checkout");
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: product.name, url });
      else { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
    } catch { /* user cancelled */ }
  };

  const postReply = async (reviewId: string) => {
    if (!reply?.text.trim()) return;
    try {
      const res = await API.post(`/api/products/${product._id}/reviews/${reviewId}/comment`, { comment: reply.text });
      setProduct({ ...product, reviews: res.data.reviews });
      setReply(null);
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Couldn't post comment");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-0 sm:px-6 pb-28 md:pb-12">
      <Seo title={productTitle(product)} description={productDescription(product)} path={`/products/${product._id}`}
        image={product.images?.[0]} type="product" jsonLd={productJsonLd(product)} />
      {/* Breadcrumb */}
      <nav className="hidden sm:flex items-center gap-1 text-xs text-slate-500 py-4">
        <Link to="/" className="hover:text-ink">Home</Link>
        <ChevronRight className="w-3 h-3" />
        {product.category && (
          <>
            <Link to={`/products?category=${encodeURIComponent(product.category)}`} className="hover:text-ink">{product.category}</Link>
            <ChevronRight className="w-3 h-3" />
          </>
        )}
        <span className="text-slate-700 line-clamp-1">{product.name}</span>
      </nav>

      <div className="grid md:grid-cols-2 gap-0 md:gap-8 lg:gap-12">
        {/* Gallery */}
        <div className="md:sticky md:top-32 self-start">
          <div className="flex flex-col-reverse lg:flex-row gap-3">
            {images.length > 1 && (
              <div className="flex lg:flex-col gap-2 overflow-x-auto no-scrollbar px-4 sm:px-0">
                {images.map((src, i) => (
                  <button key={i} onClick={() => setImg(i)} aria-label={`Image ${i + 1}`}
                    className={`shrink-0 w-16 h-16 lg:w-[72px] lg:h-[72px] rounded-lg overflow-hidden border-2 ${img === i ? "border-brand-500" : "border-line"}`}>
                    <Img src={src} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
            <div className="relative flex-1 aspect-square bg-white sm:rounded-2xl sm:border border-line overflow-hidden">
              <Img src={images[img]} alt={product.name} className="w-full h-full object-contain" />
              <button onClick={share} aria-label="Share product"
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/95 shadow flex items-center justify-center text-slate-700">
                <Share2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Details */}
        <div className="px-4 sm:px-0 pt-4 md:pt-0 space-y-4">
          <div className="bg-white border border-line rounded-2xl p-4 sm:p-5">
            <h1 className="text-base sm:text-xl font-semibold text-slate-700 leading-snug">{product.name}</h1>
            <div className="mt-2.5"><PriceBlock price={product.price} mrp={product.mrp} size="lg" /></div>
            {off > 0 && <p className="text-xs text-emerald-700 font-semibold mt-1">You save ₹{Math.round((product.mrp || 0) - product.price).toLocaleString("en-IN")}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <RatingPill value={avg} count={rated.length} />
              <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">Free Delivery</span>
              {soldOut ? (
                <span className="text-[11px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">Out of stock</span>
              ) : product.stock <= 5 ? (
                <span className="text-[11px] font-bold text-brand-600 bg-brand-50 px-2 py-0.5 rounded-full">Only {product.stock} left</span>
              ) : null}
            </div>
          </div>

          {(product.colors?.length || 0) > 0 && (
            <div className="bg-white border border-line rounded-2xl p-4 sm:p-5">
              <p className="text-sm font-bold text-ink mb-2.5">Colour: <span className="font-semibold text-slate-600">{color}</span></p>
              <div className="flex flex-wrap gap-2">
                {product.colors!.map((c) => (
                  <button key={c} onClick={() => setColor(c)}
                    className={`h-10 px-4 rounded-full text-sm font-semibold border-2 transition-colors ${color === c ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line text-slate-700 hover:border-slate-300"}`}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {needsSize && (
            <div ref={sizeRef} className={`bg-white border rounded-2xl p-4 sm:p-5 transition-colors ${sizeError ? "border-red-300 ring-4 ring-red-50" : "border-line"}`}>
              <p className="text-sm font-bold text-ink mb-2.5">Select size {size && <span className="font-semibold text-slate-600">: {size}</span>}</p>
              <div className="flex flex-wrap gap-2">
                {product.sizes!.map((s) => (
                  <button key={s} onClick={() => { setSize(s); setSizeError(false); }}
                    className={`min-w-[48px] h-10 px-3 rounded-full text-sm font-semibold border-2 transition-colors ${size === s ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line text-slate-700 hover:border-slate-300"}`}>
                    {s}
                  </button>
                ))}
              </div>
              {sizeError && <p className="text-xs font-semibold text-red-600 mt-2">Please choose a size to continue</p>}
            </div>
          )}

          <div className="bg-white border border-line rounded-2xl p-4 sm:p-5 flex items-center justify-between">
            <p className="text-sm font-bold text-ink">Quantity</p>
            <div className="flex items-center border border-line rounded-full">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity" className="w-10 h-10 flex items-center justify-center text-slate-600"><Minus className="w-4 h-4" /></button>
              <span className="w-8 text-center font-bold">{qty}</span>
              <button onClick={() => setQty((q) => Math.min(Math.max(1, product.stock || 1), 10, q + 1))} aria-label="Increase quantity" className="w-10 h-10 flex items-center justify-center text-slate-600"><Plus className="w-4 h-4" /></button>
            </div>
          </div>

          {/* Desktop actions */}
          <div className="hidden md:grid grid-cols-2 gap-3">
            <button onClick={() => add("cart")} disabled={soldOut || !!busy} className={btn.outline}>
              <ShoppingBag className="w-4 h-4" /> {busy === "cart" ? "Adding…" : "Add to cart"}
            </button>
            <button onClick={() => add("buy")} disabled={soldOut || !!busy} className={btn.primary}>
              <Zap className="w-4 h-4" /> {busy === "buy" ? "Please wait…" : "Buy now"}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { Icon: Truck, t: "Free delivery" },
              { Icon: RotateCcw, t: "7-day returns" },
              { Icon: ShieldCheck, t: "Cash on delivery" },
            ].map(({ Icon, t }) => (
              <div key={t} className="bg-white border border-line rounded-xl p-3 text-center">
                <Icon className="w-5 h-5 text-brand-500 mx-auto" />
                <p className="text-[11px] sm:text-xs font-semibold text-slate-700 mt-1.5">{t}</p>
              </div>
            ))}
          </div>

          {product.description && (
            <div className="bg-white border border-line rounded-2xl p-4 sm:p-5">
              <h2 className="text-sm font-bold text-ink mb-2">Product details</h2>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">{product.description}</p>
            </div>
          )}

          {/* Reviews */}
          <div className="bg-white border border-line rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-ink">Ratings & reviews</h2>
              <RatingPill value={avg} count={rated.length} />
            </div>
            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500">No reviews yet. Bought this? Review it from your orders.</p>
            ) : (
              <div className="divide-y divide-line">
                {reviews.map((r) => (
                  <div key={r._id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center gap-2">
                      {r.rating ? <RatingPill value={r.rating} /> : null}
                      <p className="text-sm font-semibold text-ink">{r.name}</p>
                      {r.isAdminReview && <span className="text-[10px] font-bold uppercase bg-brand-50 text-brand-600 px-1.5 py-0.5 rounded">Store</span>}
                    </div>
                    <p className="text-sm text-slate-600 mt-1.5">{r.comment}</p>
                    <p className="text-[11px] text-slate-400 mt-1">{new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p>
                    {!!r.comments?.length && (
                      <div className="mt-2 pl-3 border-l-2 border-line space-y-1.5">
                        {r.comments.map((c, i) => (
                          <p key={i} className="text-xs text-slate-600"><span className="font-semibold text-ink">{c.name}: </span>{c.comment}</p>
                        ))}
                      </div>
                    )}
                    {r.isAdminReview && user && (
                      reply?.id === r._id ? (
                        <div className="mt-2 flex gap-2">
                          <input value={reply.text} onChange={(e) => setReply({ id: r._id, text: e.target.value })} placeholder="Write a reply…"
                            className="flex-1 h-9 border border-line rounded-lg px-3 text-sm focus:outline-none focus:border-brand-400" />
                          <button onClick={() => postReply(r._id)} className="h-9 px-3 rounded-lg bg-brand-500 text-white text-sm font-bold">Post</button>
                        </div>
                      ) : (
                        <button onClick={() => setReply({ id: r._id, text: "" })} className="mt-2 text-xs font-bold text-brand-600">Reply</button>
                      )
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile sticky actions */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line p-3 grid grid-cols-2 gap-2.5 shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
        {soldOut ? (
          <div className="col-span-2 h-12 flex items-center justify-center gap-2 rounded-xl bg-slate-100 text-sm font-bold text-slate-500">
            <Package className="w-4 h-4" /> Out of stock
          </div>
        ) : (
          <>
            <button onClick={() => add("cart")} disabled={!!busy} className={`${btn.outline} px-2`}>
              <ShoppingBag className="w-4 h-4" /> {busy === "cart" ? "Adding…" : "Add to cart"}
            </button>
            <button onClick={() => add("buy")} disabled={!!busy} className={`${btn.primary} px-2`}>
              <Zap className="w-4 h-4" /> Buy now
            </button>
          </>
        )}
      </div>
    </div>
  );
}
