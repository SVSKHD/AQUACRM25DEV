import { describe, expect, it } from "vitest";
import {
  MAX_CLAUDE_FILL_PAGES,
  claudeFillErrorText,
  filledText,
  normalizeClaudeFill,
  pickClaudeFillTargets,
} from "./seoClaudeFill";

describe("normalizeClaudeFill", () => {
  it("reads the server envelope and fills defaults", () => {
    const result = normalizeClaudeFill({
      success: true,
      data: {
        mode: "missing",
        model: "claude-haiku-5-5",
        items: [
          {
            pageKey: "product.aquasoft",
            label: "AquaSoft",
            exists: false,
            filled: ["title", "schemaJson"],
            missingImage: false,
            seo: {
              route: "/product/aquasoft",
              title: "AquaSoft Softener",
              keywords: ["water softener"],
              schemaJson: { "@type": "Product" },
            },
          },
          { label: "no key" },
        ],
        failed: [{ pageKey: "contact", error: "Claude returned nothing" }],
      },
    });
    expect(result.items).toHaveLength(1);
    expect(result.items[0].seo.pageKey).toBe("product.aquasoft");
    expect(result.items[0].seo.active).toBe(true);
    expect(result.items[0].seo.description).toBe("");
    expect(result.failed[0].pageKey).toBe("contact");
    expect(result.model).toBe("claude-haiku-5-5");
  });

  it("survives an empty or odd payload", () => {
    expect(normalizeClaudeFill(null)).toEqual({
      mode: "missing",
      items: [],
      failed: [],
      model: "",
    });
  });
});

describe("claudeFillErrorText", () => {
  it("explains known codes and older servers", () => {
    expect(claudeFillErrorText({ code: "CLAUDE_NOT_CONFIGURED" })).toMatch(
      /Providers & keys/,
    );
    expect(claudeFillErrorText({ status: 404, error: "Not found" })).toMatch(
      /isn't available on the server/,
    );
    expect(claudeFillErrorText({ error: "Something else" })).toBe(
      "Something else",
    );
  });
});

describe("pickClaudeFillTargets", () => {
  it("skips complete pages and caps the batch", () => {
    const targets = Array.from({ length: 14 }, (_, index) => ({
      pageKey: `p${index}`,
      label: `Page ${index}`,
      status: index === 0 ? ("COMPLETE" as const) : ("NEEDS SEO" as const),
    }));
    const picked = pickClaudeFillTargets(targets);
    expect(picked).toHaveLength(MAX_CLAUDE_FILL_PAGES);
    expect(picked[0].pageKey).toBe("p1");
  });
});

it("filledText uses readable field names", () => {
  expect(filledText(["ogTitle", "schemaJson"])).toBe("OG title, schema");
  expect(filledText([])).toBe("nothing new");
});
