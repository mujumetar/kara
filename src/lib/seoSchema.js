// Shared by the browser (React head tags) and the Vercel function that pre-renders
// product pages for search engines and link previews. Plain JS so both can import it.

export const SITE_URL = "https://www.sndropshipping.com";
export const SITE_NAME = "sndropshipping";

const clean = (s = "") => String(s).replace(/\s+/g, " ").trim();

export function productDescription(p) {
  const base = clean(p.description || "");
  const price = `₹${Math.round(p.price).toLocaleString("en-IN")}`;
  const lead = `Buy ${clean(p.title || p.name)} online at ${price}`;
  const extra = [p.colors?.length && `${p.colors.length} colour${p.colors.length > 1 ? "s" : ""}`, p.sizes?.length && `sizes ${p.sizes.join(", ")}`]
    .filter(Boolean).join(", ");
  const text = `${lead}${extra ? ` — ${extra}` : ""}. Free delivery, cash on delivery & easy returns.${base ? ` ${base}` : ""}`;
  return text.length > 158 ? text.slice(0, 155).replace(/\s\S*$/, "") + "…" : text;
}

export function productTitle(p) {
  const name = clean(p.title || p.name);
  const t = `${name} – ₹${Math.round(p.price).toLocaleString("en-IN")}`;
  return `${t.length > 52 ? name.slice(0, 50).replace(/\s\S*$/, "") + "…" : t} | ${SITE_NAME}`;
}

export function productJsonLd(p, siteUrl = SITE_URL) {
  const url = `${siteUrl}/products/${p._id}`;
  const rated = (Array.isArray(p.reviews) ? p.reviews : []).filter((r) => r.rating);
  const inStock = typeof p.stock !== "number" || p.stock > 0;
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    name: clean(p.title || p.name),
    description: clean(p.description || "") || productDescription(p),
    image: (p.images || []).filter(Boolean).slice(0, 6),
    sku: String(p._id),
    url,
    brand: { "@type": "Brand", name: SITE_NAME },
    ...(p.category && { category: p.category }),
    ...(p.colors?.length && { color: p.colors.join(", ") }),
    ...(p.sizes?.length && { size: p.sizes.join(", ") }),
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "INR",
      price: Number(p.price).toFixed(2),
      availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@type": "Organization", name: SITE_NAME },
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: { "@type": "MonetaryAmount", value: "0", currency: "INR" },
        shippingDestination: { "@type": "DefinedRegion", addressCountry: "IN" },
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 2, unitCode: "DAY" },
          transitTime: { "@type": "QuantitativeValue", minValue: 3, maxValue: 7, unitCode: "DAY" },
        },
      },
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "IN",
        returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: 7,
        returnMethod: "https://schema.org/ReturnByMail",
        returnFees: "https://schema.org/FreeReturn",
      },
    },
  };
  if (rated.length) {
    data.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: (rated.reduce((s, r) => s + r.rating, 0) / rated.length).toFixed(1),
      reviewCount: rated.length,
    };
    data.review = rated.slice(0, 5).map((r) => ({
      "@type": "Review",
      author: { "@type": "Person", name: clean(r.name) || "Customer" },
      reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 },
      ...(r.comment && { reviewBody: clean(r.comment) }),
      ...(r.createdAt && { datePublished: String(r.createdAt).slice(0, 10) }),
    }));
  }
  const crumbs = [
    { name: "Home", item: siteUrl + "/" },
    ...(p.category ? [{ name: p.category, item: `${siteUrl}/products?category=${encodeURIComponent(p.category)}` }] : []),
    { name: clean(p.title || p.name), item: url },
  ];
  return [
    data,
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: c.item })),
    },
  ];
}

export function siteJsonLd(siteUrl = SITE_URL) {
  return [
    { "@context": "https://schema.org", "@type": "Organization", name: SITE_NAME, url: siteUrl, logo: `${siteUrl}/favicon.svg`, email: "hello@sndropshipping.com" },
    {
      "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: siteUrl,
      potentialAction: { "@type": "SearchAction", target: `${siteUrl}/products?q={search_term_string}`, "query-input": "required name=search_term_string" },
    },
  ];
}

// JSON inside <script> must not be able to close the tag
export const jsonLdString = (data) => JSON.stringify(data).replace(/</g, "\\u003c");
