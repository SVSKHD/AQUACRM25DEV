import { describe, expect, it } from "vitest";
import {
  catalogOptions,
  applyItemText,
  itemTextLines,
  pickProduct,
  searchProducts,
  splitItemText,
  stockQuantities,
  type QuickReviewLine,
} from "./quickInvoice";

const line = (patch: Partial<QuickReviewLine> = {}): QuickReviewLine => ({
  line: 1,
  rawName: "",
  quantity: 1,
  quantityAssumed: false,
  price: "",
  serialNo: "",
  confidence: "none",
  choice: "",
  options: [],
  ...patch,
});

describe("picking products by hand", () => {
  it("reads stock per productId, including populated products", () => {
    const stock = stockQuantities({
      data: [
        { productId: "a", quantity: 4 },
        { product: { _id: "b" }, quantity: "2" },
        { productId: { $oid: "c" }, quantity: 0 },
      ],
    });
    expect([...stock]).toEqual([
      ["a", 4],
      ["b", 2],
      ["c", 0],
    ]);
  });

  it("turns the catalog into sorted options with stock (null when unknown)", () => {
    const options = catalogOptions(
      [
        { id: "b", name: "Pressure pump", price: 8500 },
        { id: "a", name: "Bathroom softener", price: 14950, slug: "soft" },
        { id: "x", name: "  ", price: 1 },
      ],
      new Map([["a", 3]]),
    );
    expect(options.map((o) => [o.productId, o.stock])).toEqual([
      ["a", 3],
      ["b", null],
    ]);
    expect(options[0].slug).toBe("soft");
  });

  it("links a catalog product, keeps the typed price, names a blank line", () => {
    const all = catalogOptions(
      [{ id: "a", name: "Bathroom softener", price: 14950 }],
      new Map([["a", 3]]),
    );
    const patch = pickProduct(line({ price: "14000" }), "a", all);
    expect(patch).toMatchObject({
      choice: "a",
      confidence: "high",
      rawName: "Bathroom softener",
    });
    expect(patch.options).toHaveLength(1);
    expect(patch).not.toHaveProperty("price");
  });

  it("keeps what staff wrote and switches back to a custom item", () => {
    const all = catalogOptions(
      [{ id: "a", name: "Bathroom softener", price: 14950 }],
      null,
    );
    const current = line({ rawName: "bathroo soft" });
    expect(pickProduct(current, "a", all).rawName).toBe("bathroo soft");
    expect(pickProduct(current, "", all)).toEqual({ choice: "" });
    expect(pickProduct(current, "missing", all)).toEqual({});
  });

  it("searches every typed word in any order and case, starts-with first", () => {
    const all = catalogOptions(
      [
        { id: "a", name: "Bathroom Water Softener", price: 14950 },
        { id: "b", name: "Softener salt", price: 500 },
        { id: "c", name: "Pressure pump", price: 8500 },
      ],
      null,
    );
    expect(
      searchProducts(all, "softener BATH").map((p) => p.productId),
    ).toEqual(["a"]);
    expect(searchProducts(all, "soft").map((p) => p.productId)).toEqual([
      "b",
      "a",
    ]);
    expect(searchProducts(all, "  ")).toHaveLength(3);
    expect(searchProducts(all, "", 2)).toHaveLength(2);
  });
});

describe("typing or pasting an item", () => {
  it.each([
    ["pump 2 8500", "pump", 2, 8500],
    ["Pressure pump 8500", "Pressure pump", null, 8500],
    ["kent 25l ₹65,000", "kent 25l", null, 65000],
    ["kent 25l rs 65000/-", "kent 25l", null, 65000],
    ["softener x2 @ 14950", "softener", 2, 14950],
    ["filter 3 nos 450", "filter", 3, 450],
    ["salt 2pcs 1.5k", "salt", 2, 1500],
    ["RO service - 1 - 999", "RO service", 1, 999],
    ["pump 2", "pump", 2, null],
    ["Bathroom water softener", "Bathroom water softener", null, null],
  ])("%s", (text, name, quantity, price) => {
    expect(splitItemText(text)).toEqual({ name, quantity, price });
  });

  it("ignores text without letters", () => {
    expect(splitItemText("8500")).toBeNull();
    expect(splitItemText("  ")).toBeNull();
  });

  it("splits a pasted list into lines, dropping bullets and numbers", () => {
    const pasted = ["1. pump 2 8500", "- salt 500", "", "• filter; tap 300"];
    expect(itemTextLines(pasted.join("\n"))).toEqual([
      "pump 2 8500",
      "salt 500",
      "filter",
      "tap 300",
    ]);
  });

  it("links only a single clear match, as a best guess, keeping typed qty and price", () => {
    const all = catalogOptions(
      [
        { id: "a", name: "Pressure pump", price: 8500 },
        { id: "b", name: "Bathroom softener", price: 14950 },
        { id: "c", name: "Kitchen softener", price: 12000 },
      ],
      new Map([["a", 5]]),
    );
    const linked = applyItemText(line(), "pressure pump 2 9000", all);
    expect(linked).toMatchObject({
      choice: "a",
      confidence: "low",
      quantity: 2,
      price: "9000",
    });
    const custom = applyItemText(line(), "softener 14950", all);
    expect(custom).toMatchObject({
      choice: "",
      rawName: "softener",
      price: "14950",
    });
  });
});
