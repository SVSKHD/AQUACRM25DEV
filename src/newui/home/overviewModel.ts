import type { Invoice } from "../../components/modular/invoices/invoice.types";
import {
  computeKpis,
  inRange,
  monthlyTrend,
  niceMax,
  percentChange,
  periodRanges,
  statusShares,
  topCustomers,
  topProducts,
  type MonthBucket,
  type PeriodKey,
} from "../../utils/dashboardStats";

/*
 * View model for the new UI's Home → Overview. Same figures as the classic
 * DashboardOverview (dashboardStats), plus chart geometry that is easy to test.
 */

export interface TrendBar extends MonthBucket {
  /** 0–100, bar height as a share of the axis maximum. */
  heightPct: number;
  /** Month lies in the selected period (drawn in the accent colour). */
  inPeriod: boolean;
}

export const trendBars = (
  buckets: MonthBucket[],
  /** End exclusive, as in dashboardStats; null (all time) highlights every month. */
  range: { start: Date; end: Date } | null,
): { bars: TrendBar[]; axisMax: number } => {
  const axisMax = niceMax(Math.max(0, ...buckets.map((b) => b.revenue)));
  const bars = buckets.map((bucket) => ({
    ...bucket,
    heightPct:
      axisMax > 0 ? Math.min(100, (bucket.revenue / axisMax) * 100) : 0,
    inPeriod:
      !range ||
      (bucket.start.getTime() < range.end.getTime() &&
        new Date(
          bucket.start.getFullYear(),
          bucket.start.getMonth() + 1,
          1,
        ).getTime() > range.start.getTime()),
  }));
  return { bars, axisMax };
};

export const buildOverview = (invoices: Invoice[], period: PeriodKey) => {
  const ranges = periodRanges(period);
  const current = inRange(invoices, ranges.current);
  const previous = ranges.previous ? inRange(invoices, ranges.previous) : null;
  const kpis = computeKpis(current);
  const previousKpis = previous ? computeKpis(previous) : null;
  const change = (key: keyof typeof kpis) =>
    percentChange(kpis[key], previousKpis?.[key]);
  return {
    ranges,
    kpis,
    changes: {
      revenue: change("revenue"),
      invoices: change("invoices"),
      average: change("average"),
      paidValue: change("paidValue"),
      outstanding: change("outstanding"),
    },
    trend: trendBars(monthlyTrend(invoices), ranges.current),
    shares: statusShares(current),
    products: topProducts(current),
    customers: topCustomers(current),
    allTimeRevenue: computeKpis(invoices).revenue,
  };
};

export type OverviewModel = ReturnType<typeof buildOverview>;

/** Stroke segments for an SVG donut (circumference 100), in legend order. */
export const donutSegments = (counts: number[]) => {
  const total = counts.reduce((sum, value) => sum + value, 0);
  let offset = 0;
  return counts.map((count) => {
    const length = total > 0 ? (count / total) * 100 : 0;
    const segment = { length, offset };
    offset += length;
    return segment;
  });
};
