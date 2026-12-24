import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.BETTER_AUTH_URL || "http://127.0.0.1:4310";
  return ["/"].map(path => ({
    url: new URL(path, base).href,
  }));
}
