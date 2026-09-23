import type { MetadataRoute } from "next";
import { getAppUrl } from "@/lib/env/public";
import { locales } from "@/lib/i18n/config";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getAppUrl();
  const paths = ["", "stores", "auth/login", "become-merchant"];

  return locales.flatMap((locale) =>
    paths.map((path) => ({
      url: `${base}/${locale}${path ? `/${path}` : ""}`,
      lastModified: new Date(),
      changeFrequency: "daily" as const,
      priority: path === "" ? 1 : 0.7,
    }))
  );
}
