import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  posts: [] as Record<string, unknown>[], users: [] as Record<string, unknown>[],
  cursors: [] as [string, number | string | null, number][], filters: [] as unknown[][],
  error: false,
}));
vi.mock("@/lib/posts/anonymous", () => ({
  createAnonymousReadClient: () => ({
    from: (table: string) => {
      let after: number | string | null = null;
      let pageSize = 500;
      const query = {
        select: (columns: string) => {
          // Production grants anon access to id and username, but not updated_at.
          if (table === "profiles" && columns !== "id,username") {
            throw new Error("Profile select exceeded anonymous column grants");
          }
          return query;
        },
        eq: (...args: unknown[]) => { state.filters.push([table, "eq", ...args]); return query; },
        in: (...args: unknown[]) => { state.filters.push([table, "in", ...args]); return query; },
        is: (...args: unknown[]) => { state.filters.push([table, "is", ...args]); return query; },
        not: () => query,
        order: () => query,
        limit: (limit: number) => { pageSize = limit; return query; },
        gt: (column: string, cursor: number | string) => {
          expect(column).toBe("id"); after = cursor; return query;
        },
        then: (resolve: (page: { data: Record<string, unknown>[] | null; error: unknown }) => void) => {
          state.cursors.push([table, after, pageSize]);
          const rows = table === "posts" ? state.posts : state.users;
          const filtered = rows.filter(row => after === null || (typeof row.id === "number" && typeof after === "number" ? row.id > after : String(row.id) > String(after)));
          resolve({ data: state.error ? null : filtered.slice(0, Math.min(pageSize, 300)), error: state.error ? { code: "PGRST001" } : null });
        },
        range: () => { throw new Error("Offset range must never be used"); },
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
  beforeEach(() => { state.posts = []; state.users = []; state.cursors = []; state.filters = []; state.error = false; });
  it("includes all pages beyond the Supabase response cap, with matching canonical URLs", async () => {
    state.posts = Array.from({ length: 1202 }, (_, n) => diary(n + 1));
    state.posts.push({ ...diary(1203), type: "article", slug: "中文" });
    state.users = [{ id: "00000000-0000-0000-0000-000000000001", username: "中文用户" }];
    const urls = await sitemap();
    expect(urls.filter(entry => entry.url.includes("/diary/"))).toHaveLength(1202);
    expect(urls.find(entry => entry.url.endsWith("/diary/1202"))?.lastModified).toEqual(new Date("2026-12-24T00:00:00Z"));
    expect(urls.some(entry => entry.url.endsWith("/articles/" + encodeURIComponent("中文")))).toBe(true);
    expect(urls.some(entry => entry.url.endsWith("/u/" + encodeURIComponent("中文用户")))).toBe(true);
    expect(state.cursors).toContainEqual(["posts", 1200, 500]);
    expect(state.cursors).toContainEqual(["posts", 1203, 500]);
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
