// Vercel function: /sitemap.xml — every product, category and main page, so Google finds
// new imports without waiting to crawl the whole site.
import { SITE_URL } from "../src/lib/seoSchema.js";

const API_URL = (process.env.API_URL || process.env.VITE_API_BASE_URL || "https://kara-8bl6.vercel.app").replace(/\/$/, "");
const xmlEsc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export default async function handler(req, res) {
  const urls = [
    { loc: `${SITE_URL}/`, priority: "1.0", changefreq: "daily" },
    { loc: `${SITE_URL}/products`, priority: "0.9", changefreq: "daily" },
    { loc: `${SITE_URL}/about`, priority: "0.3", changefreq: "monthly" },
  ];
  try {
    const [pr, cr] = await Promise.all([fetch(`${API_URL}/api/products`), fetch(`${API_URL}/api/categories`)]);
    const products = pr.ok ? await pr.json() : [];
    const categories = cr.ok ? await cr.json() : [];
    for (const c of Array.isArray(categories) ? categories : []) {
      if (c?.name) urls.push({ loc: `${SITE_URL}/products?category=${encodeURIComponent(c.name)}`, priority: "0.7", changefreq: "weekly" });
    }
    for (const p of Array.isArray(products) ? products : []) {
      if (!p?._id) continue;
      urls.push({
        loc: `${SITE_URL}/products/${p._id}`,
        lastmod: p.updatedAt ? new Date(p.updatedAt).toISOString().slice(0, 10) : undefined,
        priority: "0.8",
        changefreq: "weekly",
        image: p.images?.[0],
        title: p.title,
      });
    }
  } catch (e) {
    console.error("sitemap:", e.message);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map((u) => `  <url>
    <loc>${xmlEsc(u.loc)}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ""}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>${u.image ? `\n    <image:image><image:loc>${xmlEsc(u.image)}</image:loc>${u.title ? `<image:title>${xmlEsc(u.title)}</image:title>` : ""}</image:image>` : ""}
  </url>`).join("\n")}
</urlset>`;

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=600, stale-while-revalidate=600");
  res.status(200).send(xml);
}
