import { useEffect } from "react";
import { SITE_URL, SITE_NAME, jsonLdString } from "../../lib/seoSchema.js";

interface SeoProps {
  title: string;
  description?: string;
  /** Path for the canonical URL, e.g. "/products/123". Omit to skip canonical. */
  path?: string;
  image?: string;
  type?: "website" | "product";
  jsonLd?: unknown;
  /** Private pages (cart, checkout, account, admin) */
  noindex?: boolean;
}

// React 19 hoists <title>/<meta>/<link> rendered anywhere into <head>.
export default function Seo({ title, description, path, image, type = "website", jsonLd, noindex }: SeoProps) {
  // The server-rendered copies (marked data-seo) are replaced by these once the app runs.
  useEffect(() => { document.querySelectorAll("[data-seo]").forEach((el) => el.remove()); }, []);
  const url = path ? SITE_URL + path : undefined;
  return (
    <>
      <title>{title}</title>
      {description && <meta name="description" content={description} />}
      {noindex ? <meta name="robots" content="noindex, nofollow" /> : <meta name="robots" content="index, follow, max-image-preview:large" />}
      {url && <link rel="canonical" href={url} />}
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:type" content={type === "product" ? "product" : "website"} />
      <meta property="og:title" content={title} />
      {description && <meta property="og:description" content={description} />}
      {url && <meta property="og:url" content={url} />}
      {image && <meta property="og:image" content={image} />}
      <meta name="twitter:card" content={image ? "summary_large_image" : "summary"} />
      {jsonLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} /> : null}
    </>
  );
}
