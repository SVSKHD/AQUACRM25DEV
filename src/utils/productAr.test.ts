import { describe, expect, it } from "vitest";
import type { ArItem } from "../services/productArService";
import {
  arCategories,
  canRequestModel,
  fileSize,
  filterArItems,
  isDoubtfulSize,
  sizeText,
} from "./productAr";

const item = (patch: Partial<ArItem>) =>
  ({
    productId: "1",
    title: "Kent Softener",
    sku: "K-1",
    brand: "Kent",
    slug: "kent-softener",
    categoryId: "c1",
    category: "Softeners",
    status: "pending_dimensions",
    dimensionsMm: null,
    dimensionsVerified: false,
    ...patch,
  }) as ArItem;
const all = { search: "", category: "", status: "" };

describe("filterArItems", () => {
  const items = [
    item({}),
    item({
      productId: "2",
      title: "Sterling",
      sku: "S-9",
      categoryId: "c2",
      category: "Purifiers",
      status: "ar_enabled",
    }),
  ];
  const ids = (filters: Partial<typeof all>) =>
    filterArItems(items, { ...all, ...filters }).map((i) => i.productId);

  it("combines search, category and readiness", () => {
    expect(ids({})).toEqual(["1", "2"]);
    expect(ids({ search: " s-9 " })).toEqual(["2"]);
    expect(ids({ category: "c1" })).toEqual(["1"]);
    expect(ids({ status: "ar_enabled" })).toEqual(["2"]);
    expect(ids({ category: "c1", status: "ar_enabled" })).toEqual([]);
  });

  it("lists each category once, by name", () => {
    expect(arCategories([...items, item({})]).map((c) => c.label)).toEqual([
      "Purifiers",
      "Softeners",
    ]);
  });
});

describe("canRequestModel", () => {
  const size = { length: 380, width: 220, height: 890 };
  it("needs a verified size and no open request", () => {
    expect(canRequestModel(item({}))).toBe(false);
    expect(canRequestModel(item({ dimensionsMm: size }))).toBe(false);
    const ready = { dimensionsMm: size, dimensionsVerified: true };
    expect(
      canRequestModel(item({ ...ready, status: "ready_for_generation" })),
    ).toBe(true);
    expect(canRequestModel(item({ ...ready, status: "generating" }))).toBe(
      false,
    );
  });
});

it("flags impossible catalogue sizes", () => {
  const size = { length: 52, width: 34, height: 68 };
  expect(
    isDoubtfulSize({
      status: "unverified",
      dimensionsMm: size,
      issues: ["DIMENSIONS_IMPLAUSIBLE"],
    }),
  ).toBe(true);
  expect(
    isDoubtfulSize({ status: "found", dimensionsMm: size, issues: [] }),
  ).toBe(false);
  expect(isDoubtfulSize(null)).toBe(false);
});

it("formats sizes", () => {
  expect(sizeText({ length: 380, width: 220, height: 890 })).toBe(
    "380 × 220 × 890 mm",
  );
  expect(sizeText(null)).toBe("");
  expect(fileSize(223 * 1024)).toBe("223 KB");
  expect(fileSize(5 * 1024 * 1024)).toBe("5.0 MB");
});
