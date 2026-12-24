import type { MetadataRoute } from "next";
import { createAnonymousReadClient } from "@/lib/posts/anonymous";
import { SITE_URL } from "@/lib/site";
import { getCanonicalShareUrl } from "@/lib/sharing/model";

// Rebuild from currently eligible public rows. No user session or stale public cache.
export const dynamic = "force-dynamic";

const PAGE_SIZE = 500;

type Page<T> = PromiseLike<{ data: T[] | null; error: unknown }>;
async function allRows<T>(load: (start: number, end: number) => Page<T>): Promise<T[]> {
  const rows: T[] = [];
  for (let start = 0; ; ) {
    const { data, error } = await load(start, start + PAGE_SIZE - 1);
    if (error || !data) throw new Error("Could not load sitemap rows");
    rows.push(...data);
    if (data.length === 0) return rows;
    // Advance by rows actually received, even if a server-side response limit is smaller.
    start += data.length;
  }
}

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
    allRows((start, end) => db.from("posts")
      .select("id,type,slug,published_at,edited_at,created_at,status,visibility,deleted_at")
      .in("type", ["article", "diary"])
      .eq("status", "published")
      .eq("visibility", "public")
      .is("deleted_at", null)
      .order("id", { ascending: true })
      .range(start, end)),
    allRows((start, end) => db.from("profiles")
      .select("username,updated_at")
      .not("username", "is", null)
      .order("id", { ascending: true })
      .range(start, end)),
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
