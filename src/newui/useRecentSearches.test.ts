import { describe, expect, it } from "vitest";
import { addRecent, RECENT_LIMIT } from "./useRecentSearches";

describe("addRecent", () => {
  it("puts the newest first and drops case-insensitive duplicates", () => {
    expect(addRecent(["smtp", "JWT"], "jwt")).toEqual(["jwt", "smtp"]);
  });

  it("ignores blanks and single characters, and trims", () => {
    const list = ["smtp"];
    expect(addRecent(list, " ")).toBe(list);
    expect(addRecent(list, "a")).toBe(list);
    expect(addRecent(list, "  phone ")).toEqual(["phone", "smtp"]);
  });

  it("keeps at most the limit", () => {
    let list: string[] = [];
    for (let i = 0; i < RECENT_LIMIT + 3; i += 1)
      list = addRecent(list, `key${i}`);
    expect(list).toHaveLength(RECENT_LIMIT);
    expect(list[0]).toBe(`key${RECENT_LIMIT + 2}`);
  });
});
