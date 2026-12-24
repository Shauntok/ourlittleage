import { describe, expect, it } from "vitest";
import robots from "./robots";

describe("robots and dashboard de-indexing", () => {
  it("lets Google read only the exact dashboard noindex response, not other private paths", () => {
    const rules = robots().rules;
    const rule = Array.isArray(rules) ? rules[0] : rules;
    expect(rule.allow).toContain("/home$");
    expect(rule.disallow).toContain("/home");
    expect(rule.disallow).toContain("/admin");
    expect(rule.disallow).toContain("/settings");
    expect(rule.disallow).toContain("/drafts");
    expect(rule.disallow).toContain("/search");
  });
});
