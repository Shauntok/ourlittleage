import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getPublicPostDetail: vi.fn() }));
vi.mock("@/lib/posts/publicDetail", () => mocks);
vi.mock("@/components/diary/DiaryDetailClient", () => ({
  default: ({ initialDiary }: { initialDiary: { content: string } | null }) => (
    <main>{initialDiary?.content ?? "unavailable"}</main>
  ),
}));

import { renderToStaticMarkup } from "react-dom/server";
import DiaryDetailPage, { generateMetadata } from "./page";

describe("diary server entry point", () => {
  const params = Promise.resolve({ id: "129" });
  it("uses the same public detail for the first HTML and canonical", async () => {
    mocks.getPublicPostDetail.mockResolvedValue({
      id: 129, type: "diary", slug: null, status: "published", visibility: "public", deleted_at: null,
      title: "我的独立日记", content: "首屏独立正文", created_at: "2026-12-24T10:00:00Z", published_at: null, edited_at: null,
    });
    const page = await DiaryDetailPage({ params });
    expect(renderToStaticMarkup(page)).toContain("首屏独立正文");
    const metadata = await generateMetadata({ params });
    expect(metadata.alternates?.canonical).toBe("https://www.ourlittleage.com/diary/129");
    expect(metadata.robots).toMatchObject({ index: true });
    expect(mocks.getPublicPostDetail).toHaveBeenCalledWith("diary", "129");
  });
  it("does not serialize private content into initial HTML", async () => {
    mocks.getPublicPostDetail.mockResolvedValue(null);
    const page = await DiaryDetailPage({ params });
    expect(renderToStaticMarkup(page)).toContain("unavailable");
    expect((await generateMetadata({ params })).robots).toMatchObject({ index: false, follow: false });
  });
});
