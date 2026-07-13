import type { MetadataRoute } from "next";

import { industryItems, resourceItems, solutionItems } from "@/lib/site-data";

function getSiteUrl() {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (!configured) return "https://caprilinks.com";

  try {
    return new URL(configured).origin;
  } catch {
    return "https://caprilinks.com";
  }
}

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getSiteUrl();
  const staticPaths = [
    "",
    "/about",
    "/contact",
    "/cookies",
    "/get-started",
    "/how-it-works",
    "/industries",
    "/packages",
    "/pricing",
    "/privacy",
    "/privacy-choices",
    "/resources",
    "/solutions",
    "/terms"
  ];
  const dynamicPaths = [
    ...solutionItems.map((item) => `/solutions/${item.slug}`),
    ...industryItems.map((item) => `/industries/${item.slug}`),
    ...resourceItems.map((item) => `/resources/${item.slug}`)
  ];

  return [...staticPaths, ...dynamicPaths].map((path) => ({
    url: `${origin}${path}`,
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : 0.7
  }));
}
