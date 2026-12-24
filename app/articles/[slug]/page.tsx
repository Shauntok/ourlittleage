import type { Metadata } from "next";
import { cache } from "react";
import { createAnonymousReadClient } from "@/lib/posts/anonymous";
import { postIndexMetadata } from "@/lib/posts/indexing";
import ArticleDetailClient from "@/components/articles/ArticleDetailClient";

type Props = {
  params: Promise<{ slug: string }>;
};

export const dynamic = "force-dynamic";

const getPublicArticle = cache(async (slug: string) => {
  const supabase = createAnonymousReadClient();
  const { data: article } = await supabase
    .from("posts")
    .select("*")
    .eq("slug", slug)
    .eq("type", "article")
    .eq("status", "published")
    .in("visibility", ["public", "unlisted"])
    .is("deleted_at", null)
    .maybeSingle();

  if (!article) return null;

  const [profileResult, likesResult, commentsResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("username, avatar_url")
      .eq("id", article.author_id)
      .maybeSingle(),
    supabase
      .from("post_likes")
      .select("id", { count: "exact", head: true })
      .eq("post_id", article.id)
      .eq("is_active", true),
    supabase
      .from("comments")
      .select("id", { count: "exact", head: true })
      .eq("post_id", article.id)
      .eq("is_deleted", false)
      .eq("is_hidden", false),
  ]);

  return {
    ...article,
    profiles: profileResult.data,
    isAuthor: false,
    likeCount: likesResult.count || 0,
    commentCount: commentsResult.count || 0,
  };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublicArticle(slug);

  return postIndexMetadata(article, "article");
}

export default async function ArticleDetailPage({ params }: Props) {
  const { slug } = await params;
  const article = await getPublicArticle(slug);

  return <ArticleDetailClient initialArticle={article} />;
}
