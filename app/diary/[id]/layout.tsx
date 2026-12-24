import type { Metadata } from "next";

// Subroutes (e.g. edit) never inherit the public diary's indexing metadata.
// The detail page overrides this metadata for confirmed public posts.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function DiaryDetailLayout({ children }: { children: React.ReactNode }) {
  return children;
}
