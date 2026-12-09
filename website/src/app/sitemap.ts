import type { MetadataRoute } from "next";
import { docUrl, getDocs } from "@/lib/content";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE.url, changeFrequency: "weekly", priority: 1 },
    ...getDocs().map((d) => ({
      url: `${SITE.url}${docUrl(d)}`,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
