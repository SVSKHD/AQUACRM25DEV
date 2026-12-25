import { describe, expect, it } from "vitest";
import { inr, numberFormat } from "./intlCache";

describe("intlCache", () => {
  it("formats like toLocaleString / a new formatter", () => {
    for (const n of [0, 7, 1234567.891, -4500])
      expect(inr(n)).toBe(n.toLocaleString("en-IN"));
    const opts = {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    } as const;
    expect(numberFormat("en-IN", opts).format(123456.7)).toBe(
      new Intl.NumberFormat("en-IN", opts).format(123456.7),
    );
  });
  it("reuses the same formatter for the same options", () => {
    expect(numberFormat("en-IN", { maximumFractionDigits: 2 })).toBe(
      numberFormat("en-IN", { maximumFractionDigits: 2 }),
    );
  });
});
