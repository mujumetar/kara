// Vercel function: serves /products/:id with the product's title, description, Open Graph
// tags, Google product data (JSON-LD) and a plain-HTML copy of the content baked into the
// page. Search engines and WhatsApp/Facebook previews get everything without running JS;
// shoppers get the normal React app, which takes over instantly.
import { SITE_URL, productTitle, productDescription, productJsonLd, jsonLdString } from "../src/lib/seoSchema.js";

const API_URL = (process.env.API_URL || process.env.VITE_API_BASE_URL || "https://kara-8bl6.vercel.app").replace(/\/$/, "");
let shellCache = null;

const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

async function getShell(req) {
  if (shellCache) return shellCache;
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const proto = req.headers["x-forwarded-proto"] || "https";
  const r = await fetch(`${proto}://${host}/index.html`);
  if (!r.ok) throw new Error(`index.html ${r.status}`);
  shellCache = await r.text();
  return shellCache;
}

function render(shell, head, body = "") {
  return shell
    .replace(/<title[^>]*>[\s\S]*?<\/title>\s*/i, "")
    .replace(/<meta[^>]*data-seo[^>]*>\s*/gi, "")
    .replace("</head>", `${head}\n</head>`)
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`);
}

function productHead(p) {
  const url = `${SITE_URL}/products/${p._id}`;
  const title = productTitle(p);
  const desc = productDescription(p);
  const img = p.images?.[0];
  return [
    `<title data-seo>${esc(title)}</title>`,
    `<meta data-seo name="description" content="${esc(desc)}">`,
    `<link data-seo rel="canonical" href="${url}">`,
    `<meta data-seo name="robots" content="index, follow, max-image-preview:large">`,
    `<meta data-seo property="og:type" content="product">`,
    `<meta data-seo property="og:site_name" content="sndropshipping">`,
    `<meta data-seo property="og:title" content="${esc(title)}">`,
    `<meta data-seo property="og:description" content="${esc(desc)}">`,
    `<meta data-seo property="og:url" content="${url}">`,
    img ? `<meta data-seo property="og:image" content="${esc(img)}">` : "",
    `<meta data-seo property="product:price:amount" content="${Number(p.price).toFixed(2)}">`,
    `<meta data-seo property="product:price:currency" content="INR">`,
    `<meta data-seo name="twitter:card" content="${img ? "summary_large_image" : "summary"}">`,
    `<script data-seo type="application/ld+json">${jsonLdString(productJsonLd(p))}</script>`,
  ].filter(Boolean).join("\n");
}

function productBody(p) {
  const price = `₹${Math.round(p.price).toLocaleString("en-IN")}`;
  return `<main style="max-width:960px;margin:0 auto;padding:16px;font-family:sans-serif">
<nav><a href="/">Home</a>${p.category ? ` › <a href="/products?category=${encodeURIComponent(p.category)}">${esc(p.category)}</a>` : ""}</nav>
<h1>${esc(p.title)}</h1>
${(p.images || []).slice(0, 4).map((src) => `<img src="${esc(src)}" alt="${esc(p.title)}" width="400" loading="lazy">`).join("")}
<p><strong>${price}</strong>${p.mrp > p.price ? ` <s>₹${Math.round(p.mrp).toLocaleString("en-IN")}</s>` : ""} · Free delivery · Cash on delivery</p>
${p.colors?.length ? `<p>Colours: ${p.colors.map(esc).join(", ")}</p>` : ""}
${p.sizes?.length ? `<p>Sizes: ${p.sizes.map(esc).join(", ")}</p>` : ""}
${p.description ? `<h2>Product details</h2><p>${esc(p.description).replace(/\n/g, "<br>")}</p>` : ""}
</main>`;
}

export default async function handler(req, res) {
  const id = String(req.query.id || "");
  let shell;
  try {
    shell = await getShell(req);
  } catch (e) {
    console.error("seo shell:", e.message);
    res.setHeader("Location", "/");
    return res.status(302).end();
  }

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  try {
    if (!/^[a-f0-9]{24}$/i.test(id)) throw Object.assign(new Error("bad id"), { status: 404 });
    const r = await fetch(`${API_URL}/api/products/${id}`);
    if (r.status === 404 || r.status === 400) throw Object.assign(new Error("not found"), { status: 404 });
    if (!r.ok) throw new Error(`api ${r.status}`);
    const p = await r.json();
    // Short CDN cache: product edits (photos, description, price) show within ~1 minute.
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60, stale-while-revalidate=30");
    return res.status(200).send(render(shell, productHead(p), productBody(p)));
  } catch (e) {
    if (e.status === 404) {
      res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60");
      return res.status(404).send(render(shell, `<title data-seo>Product not found | sndropshipping</title>\n<meta data-seo name="robots" content="noindex">`));
    }
    // API hiccup: still serve the app (no product tags) rather than an error page
    console.error("seo product:", e.message);
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).send(shell);
  }
}
