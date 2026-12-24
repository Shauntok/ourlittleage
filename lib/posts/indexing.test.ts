import { describe, expect, it } from "vitest";
import { isIndexablePost, postIndexMetadata, type IndexablePost } from "./indexing";

const post: IndexablePost = {
  id: 129, type: "diary", slug: null, title: null, content: "这是第129篇日记。 **不同的内容**",
  created_at: "2026-12-23T18:00:00Z", published_at: "2026-12-23T18:00:00Z", edited_at: null,
  status: "published", visibility: "public", deleted_at: null,
};

describe("post indexing rules", () => {
  it("gives every new diary a self-canonical and its own content summary", () => {
    const first = postIndexMetadata(post, "diary");
    const other = postIndexMetadata({ ...post, id: 10001, content: "另一段独立内容" }, "diary");
    expect(first.alternates?.canonical).toBe("https://www.ourlittleage.com/diary/129");
    expect(other.alternates?.canonical).toBe("https://www.ourlittleage.com/diary/10001");
    expect(first.description).toContain("不同的内容");
    expect(other.description).toBe("另一段独立内容");
    expect(first.robots).toMatchObject({ index: true, follow: true });
    expect(first.title).toContain("2026年12月24日");
  });

  it("keeps an article's canonical identical to its share URL, including non-ASCII slugs", () => {
    const metadata = postIndexMetadata({ ...post, type: "article", slug: "一篇文章", title: "故事" }, "article");
    expect(metadata.alternates?.canonical).toBe("https://www.ourlittleage.com/articles/" + encodeURIComponent("一篇文章"));
    expect(metadata.title).toBe("故事");
    expect(metadata.robots).toMatchObject({ index: true, follow: true });
  });

  it.each([
    { visibility: "private" }, { visibility: "hidden" }, { visibility: "neighbors" },
    { visibility: "unlisted" }, { status: "draft" }, { deleted_at: "2026-12-24" },
  ])("excludes nonpublic or unavailable content: %j", (change) => {
    const secret = { ...post, ...change, title: "PRIVATE_TITLE", content: "PRIVATE_BODY" };
    expect(isIndexablePost(secret)).toBe(false);
    const metadata = postIndexMetadata(secret, "diary");
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
    expect(metadata.alternates?.canonical).toBeUndefined();
    expect(JSON.stringify(metadata)).not.toMatch(/PRIVATE_TITLE|PRIVATE_BODY/);
  });
  it("does not index missing or mismatched posts", () => {
    expect(postIndexMetadata(null, "diary").robots).toMatchObject({ index: false });
    expect(postIndexMetadata(post, "article").robots).toMatchObject({ index: false });
  });
});
