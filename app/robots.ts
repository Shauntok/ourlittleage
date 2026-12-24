import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/space",
          "/articles",
          "/announcements",
          // Let Google read the existing noindex response on the exact dashboard URL.
          // It is still protected by authentication; all other private paths remain blocked.
          "/home$",
        ],
        disallow: [
          "/home",
          "/admin",
          "/admin-login",
          "/settings",
          "/notifications",
          "/drafts",
          "/trash",
          "/login",
          "/forgot-password",
          "/reset-password",
          "/feedback",
          "/search",
        ],
      },
    ],
    host: SITE_URL,
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
