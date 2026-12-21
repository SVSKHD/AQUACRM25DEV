import { useMemo } from "react";
import type { SeoReadinessReport } from "../../../services/seoService";
import type { SiteAnalysis } from "../../../utils/siteAnalysis";
import {
  parseSlot,
  snapshotPercent,
  type Coverage,
  type CoverageSnapshot,
  type SlotChange,
} from "../../../utils/seoCoverage";

export const LIST_LIMIT = 30;

export interface Labels {
  page: (pageKey: string) => { title: string; route: string };
  slot: (slot: string) => {
    title: string;
    route: string;
    keyword: string | null;
  };
}

export const useLabels = (
  analysis: SiteAnalysis,
  readiness: SeoReadinessReport | null,
): Labels =>
  useMemo(() => {
    const items = new Map(
      readiness?.items.map((item) => [item.pageKey, item]) || [],
    );
    const rows = new Map(analysis.keywords.map((row) => [row.id, row]));
    const page = (pageKey: string) => {
      const known = analysis.pageByKey.get(pageKey) || items.get(pageKey);
      return { title: known?.title || pageKey, route: known?.route || "" };
    };
    return {
      page,
      slot: (slot: string) => {
        const { pageKey, rowId } = parseSlot(slot);
        return {
          ...page(pageKey),
          keyword: rowId
            ? rows.get(rowId)?.keyword || rowId.split("::")[1]
            : null,
        };
      },
    };
  }, [analysis, readiness]);

/** Totals for the summary: before/after percent, fixed and regressed counts. */
export const coverageTotals = (
  coverage: Coverage,
  baseline: CoverageSnapshot | null,
  changes: SlotChange[],
) => ({
  before: baseline ? snapshotPercent(baseline) : null,
  fixed: changes.reduce((sum, change) => sum + change.fixed.length, 0),
  regressed: changes.reduce((sum, change) => sum + change.regressed.length, 0),
  total: coverage.filled + coverage.missing,
});

/** One coverage group's checks and sums (null when the group has none). */
export const coverageGroup = (
  coverage: Coverage,
  baseline: CoverageSnapshot | null,
  groupId: string,
) => {
  const checks = coverage.checks.filter((check) => check.group === groupId);
  if (!checks.length) return null;
  const filled = checks.reduce((sum, check) => sum + check.filled, 0);
  const total = checks.reduce((sum, check) => sum + check.total, 0);
  const beforeFilled = baseline
    ? checks.reduce(
        (sum, check) => sum + (baseline.counts[check.id]?.[0] ?? 0),
        0,
      )
    : null;
  return { checks, filled, total, beforeFilled };
};

/** Changes grouped by page, most fixes first. */
export const useChangesByPage = (changes: SlotChange[]) =>
  useMemo(() => {
    const map = new Map<string, SlotChange[]>();
    changes.forEach((change) =>
      map.set(change.pageKey, [...(map.get(change.pageKey) || []), change]),
    );
    return [...map.entries()].sort(
      ([, a], [, b]) =>
        b.reduce((sum, change) => sum + change.fixed.length, 0) -
        a.reduce((sum, change) => sum + change.fixed.length, 0),
    );
  }, [changes]);
