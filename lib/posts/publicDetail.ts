import "server-only";

import { cache } from "react";
import { createAnonymousReadClient } from "@/lib/posts/anonymous";
import { isIndexablePost, type IndexablePost } from "@/lib/posts/indexing";

const FIELDS = "id,type,slug,title,content,created_at,published_at,edited_at,status,visibility,deleted_at,author_id,edit_count";

type PublicDetail = IndexablePost & {
  author_id: string;
  edit_count: number | null;
  authorProfile: { username: string | null; avatar_url: string | null } | null;
  likeCount: number;
  commentCount: number;
};

export const getPublicPostDetail = cache(async (
  type: "article" | "diary",
  key: string,
): Promise<PublicDetail | null> => {
  if (type === "diary" && (!/^[1-9]\d*$/.test(key) || !Number.isSafeInteger(Number(key)))) return null;

  const db = createAnonymousReadClient();
  const { data, error } = await db.from("posts")
    .select(FIELDS)
    .eq(type === "diary" ? "id" : "slug", type === "diary" ? Number(key) : key)
    .eq("type", type)
    .eq("status", "published")
    .eq("visibility", "public")
    .is("deleted_at", null)
    .maybeSingle();

  if (error || !data || !isIndexablePost(data as IndexablePost) || data.type !== type) return null;
  const post = data as unknown as Omit<PublicDetail, "authorProfile" | "likeCount" | "commentCount">;

  const [profile, likes, comments] = await Promise.all([
    db.from("profiles").select("username, avatar_url").eq("id", post.author_id).maybeSingle(),
    db.from("post_likes").select("id", { count: "exact", head: true }).eq("post_id", post.id).eq("is_active", true),
    db.from("comments").select("id", { count: "exact", head: true }).eq("post_id", post.id).eq("is_deleted", false).eq("is_hidden", false),
  ]);

  return { ...post, authorProfile: profile.data, likeCount: likes.count || 0, commentCount: comments.count || 0 };
});
