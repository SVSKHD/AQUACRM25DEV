import { describe, expect, it } from "vitest";
import { legacyToNewPath } from "./legacyRoutes";
import { WORKSPACES, appPath } from "./workspaces";

describe("legacyToNewPath", () => {
  it("maps plain classic tabs", () => {
    expect(legacyToNewPath("?tab=invoices")).toBe("/app/billing/invoices");
    expect(legacyToNewPath("?tab=social-posts")).toBe("/app/social/posts");
    expect(legacyToNewPath("?tab=content-automation&sub=calendar")).toBe(
      "/app/content/calendar",
    );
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

describe("old addresses", () => {
  it("every screen's first old address opens that screen", () => {
    for (const workspace of WORKSPACES)
      for (const subtab of workspace.subtabs) {
        const address = subtab.legacy[0];
        if (!address) continue;
        const params = new URLSearchParams({ tab: address.tab });
        if (address.view) params.set("view", address.view);
        if (address.sub) params.set("sub", address.sub);
        expect(legacyToNewPath(params)).toBe(appPath(workspace.id, subtab.id));
      }
  });
});
