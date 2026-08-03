import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/about", "/contact", "/how-it-works", "/industries", "/packages", "/pricing", "/resources", "/solutions"],
        disallow: ["/admin", "/api", "/activation", "/billing", "/dashboard", "/login", "/onboarding", "/signup"]
      }
    ]
  };
}
