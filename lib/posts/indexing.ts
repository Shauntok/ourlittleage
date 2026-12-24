import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/site";
import { getCanonicalShareUrl, getShareExcerpt, getShareTitle } from "@/lib/sharing/model";

export type IndexablePost = {
  id: number;
  type: "article" | "diary";
  slug: string | null;
  title: string | null;
  content: string | null;
  created_at: string;
  published_at: string | null;
  edited_at: string | null;
  status: string;
  visibility: string;
  deleted_at: string | null;
};

export function isIndexablePost(post: IndexablePost | null | undefined): post is IndexablePost {
  return Boolean(post && post.status === "published" && post.visibility === "public" &&
    post.deleted_at === null &&
    (post.type === "diary" ? Number.isSafeInteger(post.id) && post.id > 0 : post.type === "article" && post.slug));
}

export function postIndexMetadata(post: IndexablePost | null, type: "article" | "diary"): Metadata {
  const label = type === "diary" ? "日记" : "文章";
  if (!isIndexablePost(post) || post.type !== type) {
    // No private/unlisted title, body, or canonical inherited from a parent.
    return { title: label, description: "此内容不公开收录。", robots: { index: false, follow: false } };
  }

  const url = getCanonicalShareUrl(post);
  const baseTitle = getShareTitle({
    id: post.id, type: post.type, slug: post.slug, title: post.title, content: post.content,
    createdAt: post.created_at, publishedAt: post.published_at, editedAt: post.edited_at,
  });
  const diaryExcerpt = type === "diary" && !post.title?.trim() ? getShareExcerpt(post.content, 36) : "";
  const title = diaryExcerpt ? `${baseTitle}：${diaryExcerpt}` : baseTitle;
  const description = getShareExcerpt(post.content, 110) || `有人在小时代留下了一篇${label}。`;
  const brandedTitle = `${title}｜${SITE_NAME}`;

  return {
    title, description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: {
      title: brandedTitle, description, url, siteName: SITE_NAME,
      locale: "zh_CN", type: "article", images: ["/og-cover.png"],
    },
    twitter: { card: "summary_large_image", title: brandedTitle, description, images: ["/og-cover.png"] },
  };
}
