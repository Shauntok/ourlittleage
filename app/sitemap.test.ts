import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  posts: [] as Record<string, unknown>[], users: [] as Record<string, unknown>[],
  ranges: [] as [string, number, number][], filters: [] as unknown[][],
  error: false,
}));
vi.mock("@/lib/posts/anonymous", () => ({
  createAnonymousReadClient: () => ({
    from: (table: string) => {
      const query = {
        select: () => query,
        eq: (...args: unknown[]) => { state.filters.push([table, "eq", ...args]); return query; },
        in: (...args: unknown[]) => { state.filters.push([table, "in", ...args]); return query; },
        is: (...args: unknown[]) => { state.filters.push([table, "is", ...args]); return query; },
        not: () => query,
        order: () => query,
        range: async (start: number, end: number) => {
          state.ranges.push([table, start, end]);
          const rows = table === "posts" ? state.posts : state.users;
          return { data: state.error ? null : rows.slice(start, Math.min(end + 1, start + 300)), error: state.error ? "error" : null };
        },
      };
      return query;
    },
  }),
}));

import sitemap from "./sitemap";

function diary(id: number) {
  return {
    id, type: "diary", slug: null, status: "published", visibility: "public", deleted_at: null,
    published_at: "2026-12-20T00:00:00Z", edited_at: "2026-12-24T00:00:00Z",
  };
}
describe("sitemap public content and growth", () => {
  beforeEach(() => { state.posts = []; state.users = []; state.ranges = []; state.filters = []; state.error = false; });
  it("includes all pages beyond the Supabase response cap, with matching canonical URLs", async () => {
    state.posts = Array.from({ length: 1202 }, (_, n) => diary(n + 1));
    state.posts.push({ ...diary(1203), type: "article", slug: "中文" });
    state.users = [{ username: "中文用户", updated_at: "2026-12-20T00:00:00Z" }];
    const urls = await sitemap();
    expect(urls.filter(entry => entry.url.includes("/diary/"))).toHaveLength(1202);
    expect(urls.find(entry => entry.url.endsWith("/diary/1202"))?.lastModified).toEqual(new Date("2026-12-24T00:00:00Z"));
    expect(urls.some(entry => entry.url.endsWith("/articles/" + encodeURIComponent("中文")))).toBe(true);
    expect(urls.some(entry => entry.url.endsWith("/u/" + encodeURIComponent("中文用户")))).toBe(true);
    expect(state.ranges).toContainEqual(["posts", 1200, 1699]);
    expect(state.filters).toContainEqual(["posts", "eq", "visibility", "public"]);
    expect(state.filters).toContainEqual(["posts", "eq", "status", "published"]);
    expect(state.filters).toContainEqual(["posts", "is", "deleted_at", null]);
  });
  it("never emits drafts, private, hidden, unlisted, neighbor-only, or deleted posts", async () => {
    state.posts = [
      diary(1), { ...diary(2), status: "draft" }, { ...diary(3), visibility: "private" },
      { ...diary(4), visibility: "hidden" }, { ...diary(5), visibility: "unlisted" },
      { ...diary(6), visibility: "neighbors" }, { ...diary(7), deleted_at: "2026-12-24" },
    ];
    expect((await sitemap()).filter(entry => entry.url.includes("/diary/")).map(entry => entry.url)).toEqual(["https://www.ourlittleage.com/diary/1"]);
    state.posts[0].visibility = "private";
    expect((await sitemap()).filter(entry => entry.url.includes("/diary/"))).toEqual([]);
  });
  it("rejects partial sitemap generation when any query fails", async () => {
    state.error = true;
    await expect(sitemap()).rejects.toThrow("Could not load sitemap rows");
  });
});
