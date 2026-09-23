import type { MetadataRoute } from "next";
import { getAppUrl } from "@/lib/env/public";

export default function robots(): MetadataRoute.Robots {
  const base = getAppUrl();

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/auth/", "/admin/"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
