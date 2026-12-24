import type { Metadata } from "next";
import DiaryDetailClient from "@/components/diary/DiaryDetailClient";
import { postIndexMetadata } from "@/lib/posts/indexing";
import { getPublicPostDetail } from "@/lib/posts/publicDetail";

type Props = { params: Promise<{ id: string }> };

// Visibility changes must take effect on every request; no persistent public HTML cache.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return postIndexMetadata(await getPublicPostDetail("diary", id), "diary");
}

export default async function DiaryDetailPage({ params }: Props) {
  const { id } = await params;
  const diary = await getPublicPostDetail("diary", id);
  // Private and link-only posts keep the existing authenticated client-side RLS flow.
  return <DiaryDetailClient key={id} initialDiary={diary ? { ...diary, isOwner: false } : null} />;
}
