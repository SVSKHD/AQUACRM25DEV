import { describe, expect, it } from "vitest";
import { legacyToNewPath, newToLegacyPath } from "./legacyRoutes";
import { WORKSPACES } from "./workspaces";

describe("legacyToNewPath", () => {
  it("maps plain classic tabs", () => {
    expect(legacyToNewPath("?tab=invoices")).toBe("/app/billing/invoices");
    expect(legacyToNewPath("?tab=social-posts")).toBe("/app/social/posts");
    expect(legacyToNewPath("?tab=content-automation")).toBe(
      "/app/content/slots",
    );
    expect(legacyToNewPath("?tab=notifications")).toBe(
      "/app/customers/broadcasts",
    );
    expect(legacyToNewPath("?tab=settings")).toBe("/app/admin/environment");
  });

  it("prefers the exact view over the loose match", () => {
    expect(legacyToNewPath("?tab=products&view=categories")).toBe(
      "/app/catalog/categories",
    );
    expect(legacyToNewPath("?tab=products&view=blogs")).toBe(
      "/app/content/blogs",
    );
    expect(legacyToNewPath("?tab=products")).toBe("/app/catalog/products");
    expect(legacyToNewPath("?tab=blogs")).toBe("/app/content/blogs");
    expect(legacyToNewPath("?tab=ai")).toBe("/app/seo/keywords");
    expect(legacyToNewPath("?tab=commerce-admin")).toBe("/app/admin/coupons");
  });

  it("carries a record id and falls back to Home", () => {
    expect(legacyToNewPath("?tab=pre-invoices&preInvoice=abc")).toBe(
      "/app/billing/pre-invoices?record=abc",
    );
    expect(legacyToNewPath("")).toBe("/app/home/overview");
    expect(legacyToNewPath("?tab=nope")).toBe("/app/home/overview");
  });
});

describe("newToLegacyPath", () => {
  it("returns the classic address and the record", () => {
    expect(newToLegacyPath("catalog", "categories")).toBe(
      "/dashboard?tab=products&view=categories",
    );
    expect(newToLegacyPath("billing", "quotations", "?record=q1")).toBe(
      "/dashboard?tab=quotations&quotation=q1",
    );
    expect(newToLegacyPath("admin", "overview")).toBe("/dashboard");
  });

  it("round-trips every classic tab address", () => {
    for (const workspace of WORKSPACES) {
      for (const subtab of workspace.subtabs) {
        const legacy = newToLegacyPath(workspace.id, subtab.id);
        if (legacy === "/dashboard" || subtab.legacy[0]?.sub) continue;
        expect(legacyToNewPath(legacy.split("?")[1])).toBe(
          `/app/${workspace.id}/${subtab.id}`,
        );
      }
    }
  });
});
