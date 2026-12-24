import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.BETTER_AUTH_URL || "http://127.0.0.1:4310";
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/app/", "/sign-in"] }, sitemap: new URL("/sitemap.xml", base).href };
}
