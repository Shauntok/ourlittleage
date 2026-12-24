import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ row: null as Record<string, unknown> | null, calls: [] as unknown[][] }));
vi.mock("@/lib/posts/anonymous", () => ({
  createAnonymousReadClient: () => ({
    from: (table: string) => {
      const query = {
        select: (...args: unknown[]) => { state.calls.push([table, "select", ...args]); return query; },
        eq: (...args: unknown[]) => { state.calls.push([table, "eq", ...args]); return query; },
        is: (...args: unknown[]) => { state.calls.push([table, "is", ...args]); return query; },
        maybeSingle: async () => ({ data: table === "posts" ? state.row : null, error: null }),
      };
      return query;
    },
  }),
}));
import { getPublicPostDetail } from "./publicDetail";

describe("server public post read fails closed", () => {
  beforeEach(() => { state.calls = []; state.row = null; });
  it("requires all public gates before requesting supporting data", async () => {
    state.row = { id: 129, type: "diary", visibility: "private", status: "published", deleted_at: null };
    expect(await getPublicPostDetail("diary", "129")).toBeNull();
    expect(state.calls).toContainEqual(["posts", "eq", "id", 129]);
    expect(state.calls).toContainEqual(["posts", "eq", "status", "published"]);
    expect(state.calls).toContainEqual(["posts", "eq", "visibility", "public"]);
    expect(state.calls).toContainEqual(["posts", "is", "deleted_at", null]);
    expect(state.calls.every(call => call[0] === "posts")).toBe(true);
  });
  it("does not query invalid or leading zero IDs", async () => {
    expect(await getPublicPostDetail("diary", "00129")).toBeNull();
    expect(await getPublicPostDetail("diary", "abc")).toBeNull();
    expect(state.calls).toEqual([]);
  });
});
