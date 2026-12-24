type Cursor = string | number;
type Page<T> = PromiseLike<{ data: T[] | null; error: unknown }>;
const PAGE_SIZE = 500;

// A keyset request always starts at offset zero. An exhausted PostgREST range
// request can instead return HTTP 416, even though the previous page succeeded.
export async function allSitemapRows<T extends { id: Cursor }>(
  table: "posts" | "profiles",
  load: (after: T["id"] | null, limit: number) => Page<T>,
): Promise<T[]> {
  const rows: T[] = [];
  let after: T["id"] | null = null;
  for (;;) {
    const { data, error } = await load(after, PAGE_SIZE);
    if (error || !data) {
      const code = typeof error === "object" && error && "code" in error &&
        typeof error.code === "string" && /^[A-Z0-9_]+$/.test(error.code) ? error.code : "unknown";
      throw new Error(`Could not load sitemap rows (${table}: ${code})`);
    }
    if (data.length === 0) return rows;
    const next = data[data.length - 1].id;
    if (next === null || next === undefined || next === after) {
      throw new Error(`Could not load sitemap rows (${table}: cursor did not advance)`);
    }
    rows.push(...data);
    after = next;
  }
}
