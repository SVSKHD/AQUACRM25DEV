import { describe, expect, it } from "vitest";
import { donutSegments, trendBars } from "./overviewModel";
import type { MonthBucket } from "../../utils/dashboardStats";

const bucket = (year: number, month: number, revenue: number): MonthBucket => ({
  key: `${year}-${month}`,
  label: "m",
  start: new Date(year, month, 1),
  revenue,
  invoices: revenue > 0 ? 1 : 0,
});

describe("trendBars", () => {
  const buckets = [
    bucket(2026, 9, 50_000),
    bucket(2026, 10, 0),
    bucket(2026, 11, 180_000),
  ];

  it("scales bars to a clean axis maximum", () => {
    const { bars, axisMax } = trendBars(buckets, null);
    expect(axisMax).toBe(200_000);
    expect(bars.map((bar) => bar.heightPct)).toEqual([25, 0, 90]);
  });

  it("highlights only months that overlap the period (end exclusive)", () => {
    const december = {
      start: new Date(2026, 11, 1),
      end: new Date(2027, 0, 1),
    };
    expect(
      trendBars(buckets, december).bars.map((bar) => bar.inPeriod),
    ).toEqual([false, false, true]);
    // A quarter that starts mid-October still includes October.
    const quarter = {
      start: new Date(2026, 9, 15),
      end: new Date(2026, 11, 1),
    };
    expect(trendBars(buckets, quarter).bars.map((bar) => bar.inPeriod)).toEqual(
      [true, true, false],
    );
  });

  it("handles a year with no revenue", () => {
    const { bars, axisMax } = trendBars([bucket(2026, 0, 0)], null);
    expect(axisMax).toBe(1);
    expect(bars[0].heightPct).toBe(0);
  });
});

describe("donutSegments", () => {
  it("lays segments end to end on a 100-unit circle", () => {
    expect(donutSegments([10, 4, 6])).toEqual([
      { length: 50, offset: 0 },
      { length: 20, offset: 50 },
      { length: 30, offset: 70 },
    ]);
  });

  it("returns empty segments when there is nothing to show", () => {
    expect(donutSegments([0, 0])).toEqual([
      { length: 0, offset: 0 },
      { length: 0, offset: 0 },
    ]);
  });
});
