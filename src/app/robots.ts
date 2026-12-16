import type { MetadataRoute } from "next";

/** A INEZ não aparece no Google: links de música são para divulgação direta. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", disallow: "/" }] };
}
