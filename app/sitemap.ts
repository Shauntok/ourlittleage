import type { MetadataRoute } from "next";
import { createAnonymousReadClient } from "@/lib/posts/anonymous";
import { SITE_URL } from "@/lib/site";
import { getCanonicalShareUrl } from "@/lib/sharing/model";
import { allSitemapRows } from "@/lib/posts/sitemapPagination";

// Rebuild from currently eligible public rows. No user session or stale public cache.
export const dynamic = "force-dynamic";

type SitemapPost = {
  id: number; type: string; slug: string | null; status: string; visibility: string;
  deleted_at: string | null; published_at: string | null; edited_at: string | null; created_at: string | null;
};
type SitemapProfile = { id: string; username: string | null; updated_at: string | null };

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_URL;
  const db = createAnonymousReadClient();
  const staticPages: MetadataRoute.Sitemap = [
    { url: baseUrl, changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/space`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${baseUrl}/space/diaries`, changeFrequency: "hourly", priority: 0.8 },
    { url: `${baseUrl}/space/articles`, changeFrequency: "hourly", priority: 0.8 },
    { url: `${baseUrl}/announcements`, changeFrequency: "weekly", priority: 0.7 },
  ];

  const [posts, users] = await Promise.all([
    allSitemapRows<SitemapPost>("posts", (after, limit) => {
      const query = db.from("posts")
        .select("id,type,slug,published_at,edited_at,created_at,status,visibility,deleted_at")
        .in("type", ["article", "diary"])
        .eq("status", "published")
        .eq("visibility", "public")
        .is("deleted_at", null)
        .order("id", { ascending: true })
        .limit(limit);
      return after === null ? query : query.gt("id", after);
    }),
    allSitemapRows<SitemapProfile>("profiles", (after, limit) => {
      const query = db.from("profiles")
        .select("id,username,updated_at")
        .not("username", "is", null)
        .order("id", { ascending: true })
        .limit(limit);
      return after === null ? query : query.gt("id", after);
    }),
  ]);

  const postPages: MetadataRoute.Sitemap = posts.flatMap((post) => {
    // Defense in depth: never advertise a draft, deleted row, or non-public content.
    if (post.status !== "published" || post.visibility !== "public" || post.deleted_at !== null ||
      (post.type !== "diary" && post.type !== "article") ||
      (post.type === "article" && !post.slug)) return [];
    const url = getCanonicalShareUrl({ id: post.id, type: post.type, slug: post.slug });
    const lastModified = post.edited_at || post.published_at || post.created_at;
    return [{
      url,
      ...(lastModified ? { lastModified: new Date(lastModified) } : {}),
      changeFrequency: "monthly",
      priority: post.type === "article" ? 0.7 : 0.6,
    }];
  });

  const userPages: MetadataRoute.Sitemap = users.flatMap((user) => user.username ? [{
    url: `${baseUrl}/u/${encodeURIComponent(user.username)}`,
    ...(user.updated_at ? { lastModified: new Date(user.updated_at) } : {}),
    changeFrequency: "weekly",
    priority: 0.5,
  }] : []);

  return [...new Map([...staticPages, ...postPages, ...userPages].map((entry) => [entry.url, entry])).values()];
}
