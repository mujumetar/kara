import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Link2, Wand2, Check, X, Plus, Bookmark, ArrowLeft, ArrowRight, ExternalLink, ImagePlus,
  TrendingUp, AlertTriangle, PartyPopper, Star, RotateCcw, Info,
} from "lucide-react";
import { toast } from "sonner";
import API from "../../../api";
import { Img, PriceBlock, btn, inr, inputCls, labelCls } from "../../components/shop";
import { buildBookmarklet, decodePayload, takePendingPayload } from "./importPayload";

/* ------------------------------------------------------------------ types */
interface Draft {
  productId?: string;            // set when re-importing an existing product
  sourceUrl: string;
  sourcePlatform: string;
  title: string;
  description: string;
  images: string[];
  colors: string[];
  sizes: string[];
  category: string;
  subcategory: string;
  stock: string;
  costPrice: string;
  mrp: string;
  marginPercent: number;
  rehostImages: boolean;
}

const EMPTY: Draft = {
  sourceUrl: "", sourcePlatform: "", title: "", description: "", images: [], colors: [], sizes: [],
  category: "", subcategory: "", stock: "100", costPrice: "", mrp: "", marginPercent: 25, rehostImages: true,
};

const LIVE_SITE = (import.meta.env.VITE_SITE_URL as string | undefined) || "https://www.sndropshipping.com";
const BOOKMARKLET_ORIGIN = /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname) ? LIVE_SITE : window.location.origin;

const isOwnStoreLink = (link: string) => {
  try {
    const h = new URL(link).hostname;
    return h === window.location.hostname || /(^|\.)sndropshipping\.com$/.test(h) || h === new URL(LIVE_SITE).hostname;
  } catch {
    return false;
  }
};

// Verified to return "Access Denied"/captcha to servers — these need the bookmarklet.
const BLOCKING_SITES = [
  { host: "meesho.", name: "Meesho" },
  { host: "amazon.", name: "Amazon" },
  { host: "amzn.", name: "Amazon" },
  { host: "flipkart.", name: "Flipkart" },
  { host: "myntra.", name: "Myntra" },
  { host: "ajio.", name: "AJIO" },
];

export const sellingPrice =(cost: number, margin: number) => Math.ceil(cost * (1 + margin / 100));

/* ------------------------------------------------------------- chip input */
function ChipInput({ label, values, onChange, placeholder }: { label: string; values: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [v, setV] = useState("");
  const add = () => {
    const parts = v.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length) onChange([...new Set([...values, ...parts])]);
    setV("");
  };
  return (
    <div>
      <label className={labelCls}>{label}</label>
      <div className="min-h-11 bg-white border border-line rounded-xl p-1.5 flex flex-wrap gap-1.5 focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-100">
        {values.map((x) => (
          <span key={x} className="inline-flex items-center gap-1 h-7 pl-2.5 pr-1 rounded-full bg-brand-50 text-brand-700 text-xs font-semibold">
            {x}
            <button type="button" onClick={() => onChange(values.filter((y) => y !== x))} aria-label={`Remove ${x}`} className="w-5 h-5 rounded-full hover:bg-brand-100 flex items-center justify-center"><X className="w-3 h-3" /></button>
          </span>
        ))}
        <input value={v} onChange={(e) => setV(e.target.value)} placeholder={values.length ? "Add more…" : placeholder}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } else if (e.key === "Backspace" && !v && values.length) onChange(values.slice(0, -1)); }}
          onBlur={add}
          className="flex-1 min-w-[100px] h-7 px-1.5 text-sm bg-transparent focus:outline-none" />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- stepper */
const STEPS = ["Paste link", "Review details", "Set margin"];
function Stepper({ step }: { step: number }) {
  return (
    <ol className="flex items-center gap-2 sm:gap-3">
      {STEPS.map((s, i) => (
        <li key={s} className="flex items-center gap-2 flex-1 last:flex-none">
          <span className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-xs font-bold ${i < step ? "bg-emerald-600 text-white" : i === step ? "bg-brand-500 text-white" : "bg-slate-100 text-slate-500"}`}>
            {i < step ? <Check className="w-4 h-4" /> : i + 1}
          </span>
          <span className={`text-xs sm:text-sm font-semibold whitespace-nowrap ${i === step ? "text-ink" : "text-slate-500"} ${i !== step ? "hidden sm:inline" : ""}`}>{s}</span>
          {i < STEPS.length - 1 && <span className={`h-0.5 flex-1 rounded ${i < step ? "bg-emerald-600" : "bg-line"}`} />}
        </li>
      ))}
    </ol>
  );
}

/* ================================================================== main */
export default function ImportProduct({ categories, onPublished }: { categories: { name: string; subcategories: string[] }[]; onPublished?: () => void }) {
  const [step, setStep] = useState(0);
  const [url, setUrl] = useState("");
  const [fetching, setFetching] = useState(false);
  const [notice, setNotice] = useState<{ kind: "warn" | "info"; text: string } | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [existing, setExisting] = useState<{ _id: string; title: string } | null>(null);
  const [limits, setLimits] = useState({ min: 20, max: 100 });
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState<{ id: string; price: number; profit: number } | null>(null);
  const [newImg, setNewImg] = useState("");
  const bmRef = useRef<HTMLAnchorElement>(null);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  // React strips javascript: hrefs, so set the bookmarklet link directly on the element.
  // Always target the live store: Chrome blocks public sites (Meesho etc.) from opening localhost pages.
  useEffect(() => { bmRef.current?.setAttribute("href", buildBookmarklet(BOOKMARKLET_ORIGIN)); }, [step]);

  const applyPreview = (data: any) => {
    if (data.marginMin) setLimits({ min: data.marginMin, max: data.marginMax });
    setDraft((d) => ({
      ...EMPTY,
      marginPercent: d.marginPercent,
      sourceUrl: data.sourceUrl || url,
      sourcePlatform: data.sourcePlatform || "",
      title: data.title || "",
      description: data.description || "",
      images: data.images || [],
      colors: data.colors || [],
      sizes: data.sizes || [],
      costPrice: data.price ? String(data.price) : "",
      mrp: data.mrp ? String(data.mrp) : "",
    }));
    setExisting(data.alreadyImported || null);
  };

  const runPreview = async (payload: Record<string, unknown>) => {
    if (isOwnStoreLink(String(payload.url || ""))) {
      setFetching(false);
      setNotice({ kind: "warn", text: "That's a link to your own store. Open the supplier's product page (e.g. on Meesho) and click “Import to store” there — or paste the supplier's product link here." });
      return;
    }
    setFetching(true);
    setNotice(null);
    try {
      const { data } = await API.post("/api/admin/import/preview", payload);
      applyPreview(data);
      const missing = [!data.price && "price", !data.images?.length && "images", !data.sizes?.length && !data.colors?.length && "variants"].filter(Boolean);
      setNotice(missing.length
        ? { kind: "info", text: `Fetched from ${data.sourcePlatform}. Couldn't find ${missing.join(", ")} — please check below.` }
        : { kind: "info", text: `Fetched everything from ${data.sourcePlatform}. Give it a quick check.` });
      setStep(1);
    } catch (err: any) {
      const status = err.response?.status;
      const res = err.response?.data;
      if (res?.partial) applyPreview(res.partial);
      const text =
        res?.message && typeof res.message === "string" ? res.message
        : status === 404 ? "The import feature isn't on your live server yet — deploy the latest kara-backend, then try again."
        : status === 401 || status === 403 ? "Your admin session expired. Sign out and sign in again."
        : !err.response ? "Couldn't reach the server. Check your internet connection and try again."
        : `The server couldn't read that link (error ${status}).`;
      setNotice({ kind: "warn", text });
      if (res?.partial && !res.blocked) setStep(1);
    } finally {
      setFetching(false);
    }
  };

  // Pick up product data the bookmarklet put in the URL (#sn=…, stashed at app start)
  useEffect(() => {
    const pending = takePendingPayload();
    if (!pending) return;
    setFetching(true);
    decodePayload(pending)
      .then((d) => {
        setUrl(d.url);
        return runPreview({ url: d.url, html: d.html, images: d.images, h1: d.h1, price: d.price, mrp: d.mrp, sizes: d.sizes });
      })
      .catch(() => {
        setFetching(false);
        setNotice({ kind: "warn", text: "The bookmark's data couldn't be read. Re-install the “Import to store” bookmark from this page and try again." });
      });
  }, []);

  const cost = Number(draft.costPrice) || 0;
  const price = cost ? sellingPrice(cost, draft.marginPercent) : 0;
  const profit = price - cost;
  const mrp = Number(draft.mrp) || 0;
  const subcats = useMemo(() => categories.find((c) => c.name === draft.category)?.subcategories || [], [categories, draft.category]);

  const reviewOk = draft.title.trim().length > 2 && draft.images.length > 0;

  const publish = async () => {
    if (!cost) return toast.error("Enter the supplier price");
    setPublishing(true);
    try {
      const { data } = await API.post("/api/admin/import/publish", {
        ...draft,
        costPrice: cost,
        mrp: mrp || undefined,
        stock: Number(draft.stock) || 100,
      });
      setPublished({ id: data.product._id, price: data.price, profit: data.profitPerUnit });
      onPublished?.();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Couldn't publish");
    } finally {
      setPublishing(false);
    }
  };

  const reset = () => { setDraft(EMPTY); setUrl(""); setNotice(null); setExisting(null); setPublished(null); setStep(0); };

  /* ---------------------------------------------------------- success view */
  if (published) {
    return (
      <div className="max-w-lg mx-auto bg-white border border-line rounded-2xl p-6 sm:p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-emerald-50 flex items-center justify-center mx-auto"><PartyPopper className="w-7 h-7 text-emerald-600" /></div>
        <h2 className="text-xl font-extrabold text-ink mt-4">Product is live!</h2>
        <p className="text-sm text-slate-500 mt-1">Customers now see it at <b className="text-ink">{inr(published.price)}</b>. You earn <b className="text-emerald-700">{inr(published.profit)}</b> on every unit sold.</p>
        <div className="flex flex-col sm:flex-row gap-2 justify-center mt-6">
          <Link to={`/products/${published.id}`} target="_blank" className={btn.outline}><ExternalLink className="w-4 h-4" /> View in store</Link>
          <button onClick={reset} className={btn.primary}><Plus className="w-4 h-4" /> Import another</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-line rounded-2xl p-4 sm:p-5"><Stepper step={step} /></div>

      {notice && (
        <div className={`flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm ${notice.kind === "warn" ? "bg-amber-50 text-amber-900 border border-amber-200" : "bg-blue-50 text-blue-900 border border-blue-200"}`}>
          {notice.kind === "warn" ? <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> : <Info className="w-4 h-4 mt-0.5 shrink-0" />}
          <p className="flex-1">{notice.text}</p>
          {notice.kind === "warn" && step === 0 && (
            <button onClick={() => { set("sourceUrl", url); setStep(1); setNotice(null); }} className="font-bold underline shrink-0">Enter manually</button>
          )}
        </div>
      )}

      {/* ─────────────── STEP 1: link ─────────────── */}
      {step === 0 && (
        <div className="grid lg:grid-cols-[1fr_380px] gap-5 items-start">
          <form onSubmit={(e) => {
              e.preventDefault();
              const link = url.trim();
              if (!link) return;
              const blocked = BLOCKING_SITES.find((s) => { try { return new URL(link).hostname.includes(s.host); } catch { return false; } });
              if (blocked) {
                setNotice({ kind: "warn", text: `${blocked.name} blocks automatic fetching, so pasting the link can't work. Open this link in your browser and click the “Import to store” bookmark (set it up on the right) — everything fills in automatically.` });
                return;
              }
              runPreview({ url: link });
            }}
            className="bg-white border border-line rounded-2xl p-5 sm:p-6">
            <div className="w-11 h-11 rounded-xl bg-brand-50 flex items-center justify-center"><Link2 className="w-5 h-5 text-brand-500" /></div>
            <h2 className="text-lg font-extrabold text-ink mt-4">Paste a product link</h2>
            <p className="text-sm text-slate-500 mt-1">We'll pull the title, photos, price, colours and sizes. You review it, add your margin, and it's live.</p>
            <div className="mt-5 flex flex-col sm:flex-row gap-2">
              <input value={url} onChange={(e) => setUrl(e.target.value)} type="url" inputMode="url" required autoFocus
                placeholder="https://www.meesho.com/…  or any product page" className={`${inputCls} h-12 sm:flex-1`} />
              <button type="submit" disabled={fetching || !url.trim()} className={btn.primary}>
                {fetching ? <><span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Fetching…</> : <><Wand2 className="w-4 h-4" /> Fetch details</>}
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-3">Works best with Shopify stores and sites that publish product data. Meesho, Amazon and Flipkart block servers — use the bookmark →</p>
            <button type="button" onClick={() => { setStep(1); setNotice(null); }} className="mt-4 text-sm font-bold text-brand-600">Or add a product manually</button>
          </form>

          <div className="bg-gradient-to-br from-brand-50 to-white border border-brand-100 rounded-2xl p-5 sm:p-6">
            <div className="flex items-center gap-2 text-brand-700"><Bookmark className="w-4 h-4" /><p className="text-sm font-extrabold">One-click import from any site</p></div>
            <ol className="mt-3 space-y-2 text-sm text-slate-700 list-decimal pl-5">
              <li><b>Drag</b> this button to your bookmarks bar (once):</li>
            </ol>
            <a ref={bmRef} onClick={(e) => { e.preventDefault(); toast.info("Drag this button to your bookmarks bar, then click it on a product page."); }}
              className="mt-3 inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-brand-500 text-white text-sm font-bold shadow-sm cursor-grab active:cursor-grabbing select-none">
              <Plus className="w-4 h-4" /> Import to store
            </a>
            <ol start={2} className="mt-3 space-y-2 text-sm text-slate-700 list-decimal pl-5">
              <li>Open any product page — Meesho, Amazon, Flipkart, anywhere.</li>
              <li>Click <b>Import to store</b> in your bookmarks. This screen opens with everything filled in.</li>
            </ol>
            <p className="text-xs text-slate-500 mt-3">Opens your import screen on <b>{BOOKMARKLET_ORIGIN.replace(/^https?:\/\//, "")}</b>. On mobile, bookmarklets are awkward — paste the link here or use desktop.</p>
          </div>
        </div>
      )}

      {/* ─────────────── STEP 2: review ─────────────── */}
      {step === 1 && (
        <div className="grid lg:grid-cols-[1fr_320px] gap-5 items-start">
          <div className="bg-white border border-line rounded-2xl p-4 sm:p-6 space-y-5">
            {existing && (
              <div className="flex flex-wrap items-center gap-2 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-3 text-sm">
                <AlertTriangle className="w-4 h-4" /> Already imported as “{existing.title}”.
                <label className="flex items-center gap-1.5 font-semibold ml-auto">
                  <input type="checkbox" checked={draft.productId === existing._id} onChange={(e) => set("productId", e.target.checked ? existing._id : undefined)} className="accent-[#d6246e]" />
                  Update it instead of creating a copy
                </label>
              </div>
            )}

            <div>
              <label className={labelCls}>Photos <span className="font-normal text-slate-400">— first photo is the cover. Tap one to make it the cover.</span></label>
              <div className="flex flex-wrap gap-2">
                {draft.images.map((src, i) => (
                  <div key={src} className={`relative w-20 h-24 rounded-lg overflow-hidden border-2 ${i === 0 ? "border-brand-500" : "border-line"}`}>
                    <button type="button" onClick={() => set("images", [src, ...draft.images.filter((x) => x !== src)])} className="w-full h-full" aria-label="Make cover photo">
                      <Img src={src} alt="" className="w-full h-full object-cover" />
                    </button>
                    {i === 0 && <span className="absolute bottom-0 inset-x-0 bg-brand-500 text-white text-[10px] font-bold text-center py-0.5 flex items-center justify-center gap-0.5"><Star className="w-2.5 h-2.5 fill-white" />Cover</span>}
                    <button type="button" onClick={() => set("images", draft.images.filter((x) => x !== src))} aria-label="Remove photo"
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-white/95 shadow flex items-center justify-center text-slate-700"><X className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
                <div className="flex items-center gap-1.5 w-full sm:w-auto">
                  <input value={newImg} onChange={(e) => setNewImg(e.target.value)} placeholder="Paste image URL" className={`${inputCls} sm:w-56`} />
                  <button type="button" onClick={() => { if (/^https?:\/\//.test(newImg)) { set("images", [...draft.images, newImg]); setNewImg(""); } else toast.error("Enter a full image URL"); }}
                    className="h-11 w-11 shrink-0 rounded-xl border border-line flex items-center justify-center text-slate-600 hover:bg-slate-50" aria-label="Add image"><ImagePlus className="w-4 h-4" /></button>
                </div>
              </div>
            </div>

            <div>
              <label className={labelCls} htmlFor="imp-title">Product title</label>
              <input id="imp-title" value={draft.title} onChange={(e) => set("title", e.target.value)} className={inputCls} placeholder="e.g. Women Rayon Printed Straight Kurta" />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <ChipInput label="Colours" values={draft.colors} onChange={(v) => set("colors", v)} placeholder="Type a colour, press Enter" />
              <ChipInput label="Sizes" values={draft.sizes} onChange={(v) => set("sizes", v)} placeholder="S, M, L, XL" />
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className={labelCls} htmlFor="imp-cat">Category</label>
                <input id="imp-cat" list="imp-cats" value={draft.category} onChange={(e) => set("category", e.target.value)} className={inputCls} placeholder="Pick or type new" />
                <datalist id="imp-cats">{categories.map((c) => <option key={c.name} value={c.name} />)}</datalist>
              </div>
              <div>
                <label className={labelCls} htmlFor="imp-sub">Sub-category</label>
                <input id="imp-sub" list="imp-subs" value={draft.subcategory} onChange={(e) => set("subcategory", e.target.value)} className={inputCls} placeholder="Optional" />
                <datalist id="imp-subs">{subcats.map((s) => <option key={s} value={s} />)}</datalist>
              </div>
              <div>
                <label className={labelCls} htmlFor="imp-stock">Stock to show</label>
                <input id="imp-stock" type="number" min={0} value={draft.stock} onChange={(e) => set("stock", e.target.value)} className={inputCls} />
              </div>
            </div>

            <div>
              <label className={labelCls} htmlFor="imp-desc">Description</label>
              <textarea id="imp-desc" rows={5} value={draft.description} onChange={(e) => set("description", e.target.value)}
                className={`${inputCls} h-auto py-3 resize-y`} placeholder="Fabric, fit, what's in the box…" />
            </div>

            <div>
              <label className={labelCls} htmlFor="imp-src">Supplier link <span className="font-normal text-slate-400">— private, used when you place the order with the supplier</span></label>
              <input id="imp-src" value={draft.sourceUrl} onChange={(e) => set("sourceUrl", e.target.value)} className={inputCls} placeholder="https://…" />
            </div>

            <div className="flex justify-between gap-2 pt-1">
              <button onClick={() => setStep(0)} className={btn.ghost}><ArrowLeft className="w-4 h-4" /> Back</button>
              <button onClick={() => setStep(2)} disabled={!reviewOk} className={btn.primary}>Continue to pricing <ArrowRight className="w-4 h-4" /></button>
            </div>
            {!reviewOk && <p className="text-xs text-slate-500 text-right -mt-3">Add a title and at least one photo to continue.</p>}
          </div>

          <PreviewCard draft={draft} price={price} />
        </div>
      )}

      {/* ─────────────── STEP 3: margin ─────────────── */}
      {step === 2 && (
        <div className="grid lg:grid-cols-[1fr_320px] gap-5 items-start">
          <div className="bg-white border border-line rounded-2xl p-4 sm:p-6 space-y-6">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls} htmlFor="imp-cost">Supplier price (what you pay)</label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 font-semibold">₹</span>
                  <input id="imp-cost" type="number" min={1} inputMode="decimal" value={draft.costPrice} onChange={(e) => set("costPrice", e.target.value)}
                    className={`${inputCls} pl-8 text-lg font-bold`} placeholder="0" autoFocus={!draft.costPrice} />
                </div>
              </div>
              <div>
                <label className={labelCls} htmlFor="imp-mrp">MRP <span className="font-normal text-slate-400">— optional, shown crossed out</span></label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 font-semibold">₹</span>
                  <input id="imp-mrp" type="number" min={0} inputMode="decimal" value={draft.mrp} onChange={(e) => set("mrp", e.target.value)} className={`${inputCls} pl-8`} placeholder="0" />
                </div>
                {mrp > 0 && price > 0 && mrp <= price && <p className="text-xs text-amber-700 mt-1">MRP is below your selling price, so it won't be shown.</p>}
              </div>
            </div>

            <div>
              <div className="flex items-end justify-between">
                <label className="text-sm font-bold text-ink" htmlFor="imp-margin">Your margin</label>
                <span className="flex items-baseline gap-0.5">
                  <input type="number" inputMode="numeric" min={limits.min} max={limits.max} value={draft.marginPercent} aria-label="Margin percent"
                    onChange={(e) => set("marginPercent", Number(e.target.value))}
                    onBlur={() => set("marginPercent", Math.min(limits.max, Math.max(limits.min, Math.round(draft.marginPercent) || limits.min)))}
                    className="w-[4.5ch] text-right text-3xl font-extrabold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none text-brand-600 tabular-nums bg-transparent border-b-2 border-dashed border-brand-200 focus:border-brand-500 focus:outline-none" />
                  <span className="text-3xl font-extrabold text-brand-600">%</span>
                </span>
              </div>
              <input id="imp-margin" type="range" min={limits.min} max={limits.max} step={1} value={draft.marginPercent}
                onChange={(e) => set("marginPercent", Number(e.target.value))} className="w-full mt-3 accent-[#d6246e] h-2" />
              <div className="flex justify-between text-xs text-slate-500 mt-1"><span>{limits.min}%</span><span>{limits.max}%</span></div>
              <div className="grid grid-cols-5 gap-1.5 sm:gap-2 mt-3">
                {[...new Set([limits.min, 30, 50, 75, limits.max])].filter((m) => m >= limits.min && m <= limits.max).map((m) => (
                  <button key={m} onClick={() => set("marginPercent", m)}
                    className={`h-11 rounded-xl border-2 text-sm font-bold transition-colors ${draft.marginPercent === m ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line text-slate-700 hover:border-slate-300"}`}>
                    {m}%
                  </button>
                ))}
              </div>
              {draft.marginPercent < limits.min || draft.marginPercent > limits.max ? (
                <p className="text-xs font-semibold text-red-600 mt-2">Margin must be between {limits.min}% and {limits.max}%.</p>
              ) : draft.marginPercent >= 60 && mrp > 0 && price > mrp ? (
                <p className="text-xs text-amber-700 mt-2">Heads up: your price is above the MRP — customers may find it cheaper elsewhere.</p>
              ) : null}
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <Stat label="You pay" value={cost ? inr(cost) : "—"} />
              <Stat label="Customer pays" value={price ? inr(price) : "—"} strong />
              <Stat label="Your profit / order" value={price ? inr(profit) : "—"} good />
            </div>
            {cost > 0 && (
              <p className="text-xs text-slate-500 -mt-3 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                10 orders = <b className="text-emerald-700">{inr(profit * 10)}</b> profit · 100 orders = <b className="text-emerald-700">{inr(profit * 100)}</b>
              </p>
            )}

            <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input type="checkbox" checked={draft.rehostImages} onChange={(e) => set("rehostImages", e.target.checked)} className="mt-0.5 accent-[#d6246e]" />
              <span>Copy photos to my own storage <span className="text-slate-500">— they won't break if the supplier removes them, and customers can't trace the source.</span></span>
            </label>

            <div className="flex justify-between gap-2">
              <button onClick={() => setStep(1)} className={btn.ghost}><ArrowLeft className="w-4 h-4" /> Back</button>
              <button onClick={publish} disabled={publishing || !cost} className={btn.primary}>
                {publishing ? "Publishing…" : <><Check className="w-4 h-4" /> {draft.productId ? "Update product" : "Publish to store"}</>}
              </button>
            </div>
          </div>

          <PreviewCard draft={draft} price={price} />
        </div>
      )}

      {step > 0 && (
        <button onClick={reset} className="text-xs font-semibold text-slate-500 hover:text-ink flex items-center gap-1"><RotateCcw className="w-3 h-3" /> Start over</button>
      )}
    </div>
  );
}

function Stat({ label, value, strong, good }: { label: string; value: string; strong?: boolean; good?: boolean }) {
  return (
    <div className={`rounded-xl p-3 border ${good ? "bg-emerald-50 border-emerald-200" : strong ? "bg-brand-50 border-brand-100" : "bg-slate-50 border-line"}`}>
      <p className="text-[11px] sm:text-xs font-semibold text-slate-600 leading-tight">{label}</p>
      <p className={`mt-1 text-base sm:text-xl font-extrabold tabular-nums ${good ? "text-emerald-700" : strong ? "text-brand-700" : "text-ink"}`}>{value}</p>
    </div>
  );
}

function PreviewCard({ draft, price }: { draft: Draft; price: number }) {
  return (
    <aside className="lg:sticky lg:top-24">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">What customers see</p>
      <div className="bg-white border border-line rounded-2xl overflow-hidden max-w-[280px]">
        <div className="aspect-[4/5] bg-slate-50"><Img src={draft.images[0]} alt="" className="w-full h-full object-cover" /></div>
        <div className="p-3 space-y-1">
          <p className="text-sm text-slate-600 line-clamp-1">{draft.title || "Product title"}</p>
          {price ? <PriceBlock price={price} mrp={Number(draft.mrp) || null} /> : <p className="text-sm text-slate-400">Set a price →</p>}
          <span className="inline-block text-[10.5px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">Free Delivery</span>
          {(draft.colors.length > 0 || draft.sizes.length > 0) && (
            <p className="text-[11px] text-slate-500 pt-1">
              {[draft.colors.length && `${draft.colors.length} colour${draft.colors.length > 1 ? "s" : ""}`, draft.sizes.length && `Sizes ${draft.sizes.join(", ")}`].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
