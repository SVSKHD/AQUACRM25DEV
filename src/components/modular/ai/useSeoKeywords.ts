import { useEffect, useMemo, useState } from "react";
import {
  claudeStatusFor,
  needsClaudeFill,
  useClaudeSeoFill,
} from "../seo/useClaudeSeoFill";
import { pickClaudeFillTargets } from "../../../utils/seoClaudeFill";
import type {
  SeoReadinessItem,
  SeoReadinessReport,
  SeoRecord,
} from "../../../services/seoService";
import type {
  KeywordRow,
  KeywordStatus,
  SiteAnalysis,
} from "../../../utils/siteAnalysis";
import type { ReadinessChange } from "../../../hooks/useSiteData";
import { analyzeKeyphrases } from "../../../utils/keyphrases";
import {
  computeCoverage,
  diffCoverage,
  loadBaseline,
  saveBaseline,
  type CoverageSnapshot,
} from "../../../utils/seoCoverage";

export const PAGE_SIZE = 50;

export const KEYWORD_STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "failing", label: "Failing" },
  { value: "weak", label: "Weak" },
  { value: "strong", label: "Strong" },
];

export const PAGE_TYPE_OPTIONS = [
  { value: "", label: "All page types" },
  { value: "product", label: "Products" },
  { value: "category", label: "Categories" },
  { value: "subcategory", label: "Subcategories" },
  { value: "blog", label: "Blogs" },
  { value: "static", label: "Static pages" },
];

export const KEYWORD_PAGE_TYPE_OPTIONS = [
  ...PAGE_TYPE_OPTIONS,
  { value: "custom", label: "Custom SEO pages" },
];

export const KEYWORD_SOURCE_OPTIONS = [
  { value: "", label: "SEO & catalog keywords" },
  { value: "seo", label: "SEO record keywords" },
  { value: "content", label: "Catalog keywords only" },
];

export const ORDER_OPTIONS = [
  { value: "worst", label: "Worst first" },
  { value: "best", label: "Best first" },
];

export const PRIORITY_OPTIONS = [
  { value: "", label: "All priorities" },
  { value: "P0", label: "P0 critical" },
  { value: "P1", label: "P1 high" },
  { value: "P2", label: "P2 medium" },
  { value: "P3", label: "P3 ready" },
];

export interface SeoViewProps {
  analysis: SiteAnalysis;
  readiness: SeoReadinessReport | null;
  records: SeoRecord[];
  change: ReadinessChange | null;
  seoError: string;
  onSeoRecordSaved: (record: SeoRecord) => void;
  onSeoRecordsSaved: (records: SeoRecord[]) => void;
  onCatalogChanged: () => void;
}

/** Coverage, its baseline and the keyword counts shown above the tabs. */
export function useSeoCoverage({
  analysis,
  readiness,
  records,
  seoError,
}: Pick<SeoViewProps, "analysis" | "readiness" | "records" | "seoError">) {
  const keywords = analysis.keywords;
  const coverage = useMemo(
    () => computeCoverage(analysis, readiness, records),
    [analysis, readiness, records],
  );
  const [baseline, setBaseline] = useState<CoverageSnapshot | null>(
    loadBaseline,
  );
  // The first complete load becomes the baseline that later fixes are measured against.
  useEffect(() => {
    if (baseline || !coverage.complete || seoError) return;
    saveBaseline(coverage.snapshot);
    setBaseline(coverage.snapshot);
  }, [baseline, coverage, seoError]);
  const resetBaseline = () => {
    saveBaseline(coverage.snapshot);
    setBaseline(coverage.snapshot);
  };
  const coverageChanges = useMemo(
    () => (baseline ? diffCoverage(baseline, coverage) : []),
    [baseline, coverage],
  );
  // Readiness joins records to pages by exact pageKey; anything else is silently ignored.
  const uncounted = useMemo(() => {
    if (!readiness) return [];
    const keys = new Set(readiness.items.map((item) => item.pageKey));
    return records.filter((record) => !keys.has(record.pageKey));
  }, [readiness, records]);
  const counts = useMemo(
    () => ({
      strong: keywords.filter((row) => row.status === "strong").length,
      weak: keywords.filter((row) => row.status === "weak").length,
      failing: keywords.filter((row) => row.status === "failing").length,
      average: keywords.length
        ? Math.round(
            keywords.reduce((sum, row) => sum + row.score, 0) / keywords.length,
          )
        : 0,
    }),
    [keywords],
  );
  return {
    keywords,
    coverage,
    baseline,
    resetBaseline,
    coverageChanges,
    uncounted,
    counts,
  };
}

/** Keyword rankings: filters and the rank of each keyword across the site. */
export function useKeywordTable(analysis: SiteAnalysis) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | KeywordStatus>("");
  const [type, setType] = useState("");
  const [source, setSource] = useState("");
  const [order, setOrder] = useState<"worst" | "best">("worst");

  // Rank is the position by score across all keywords, independent of filters.
  const rankById = useMemo(
    () => new Map(analysis.keywords.map((row, index) => [row.id, index + 1])),
    [analysis.keywords],
  );

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const filtered = analysis.keywords.filter(
      (row) =>
        (!status || row.status === status) &&
        (!type || row.type === type) &&
        (!source || row.source === source) &&
        (!needle ||
          row.keyword.toLowerCase().includes(needle) ||
          row.pageTitle.toLowerCase().includes(needle) ||
          row.route.toLowerCase().includes(needle)),
    );
    return order === "best" ? filtered : [...filtered].reverse();
  }, [analysis.keywords, search, status, type, source, order]);

  return {
    search,
    setSearch,
    status,
    setStatus,
    type,
    setType,
    source,
    setSource,
    order,
    setOrder,
    rankById,
    rows,
  };
}

/** Page rankings: readiness items ranked by score, filters, keyphrases and Claude fill. */
export function usePageRankings({
  analysis,
  readiness,
  records,
  onSeoRecordsSaved,
}: Pick<
  SeoViewProps,
  "analysis" | "readiness" | "records" | "onSeoRecordsSaved"
>) {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [priority, setPriority] = useState("");
  const { openClaudeFill, claudeFillDialog } = useClaudeSeoFill({
    records,
    onSaved: onSeoRecordsSaved,
  });

  const ranked = useMemo(
    () =>
      [...(readiness?.items || [])].sort(
        (a, b) => b.score - a.score || a.title.localeCompare(b.title),
      ),
    [readiness],
  );
  const rankByKey = useMemo(
    () => new Map(ranked.map((item, index) => [item.pageKey, index + 1])),
    [ranked],
  );
  const keywordsByPage = useMemo(() => {
    const map = new Map<string, KeywordRow[]>();
    analysis.keywords.forEach((row) =>
      map.set(row.pageKey, [...(map.get(row.pageKey) || []), row]),
    );
    return map;
  }, [analysis.keywords]);

  const recordByKey = useMemo(
    () => new Map(records.map((record) => [record.pageKey, record])),
    [records],
  );
  // Missing-keyphrase counts for every ranked page, shown in the table.
  const keyphrases = useMemo(
    () =>
      new Map(
        ranked.map((item) => [
          item.pageKey,
          analyzeKeyphrases(
            analysis.pageByKey.get(item.pageKey),
            recordByKey.get(item.pageKey),
            analysis,
            item.issues.some((issue) => issue.code === "MISSING_TOPIC_TERMS"),
          ),
        ]),
      ),
    [ranked, recordByKey, analysis],
  );

  const needle = search.trim().toLowerCase();
  const rows = ranked.filter(
    (item) =>
      (!type || item.entityType === type) &&
      (!priority || item.priority === priority) &&
      (!needle ||
        item.title.toLowerCase().includes(needle) ||
        item.route.toLowerCase().includes(needle)),
  );
  const claudeTarget = (item: SeoReadinessItem) => ({
    pageKey: item.pageKey,
    label: item.title,
    status: claudeStatusFor(recordByKey.has(item.pageKey), item.priority),
  });
  const fillable = (item: SeoReadinessItem) =>
    needsClaudeFill(recordByKey.has(item.pageKey), item.priority);
  const visibleClaudeTargets = pickClaudeFillTargets(
    rows.filter(fillable).map(claudeTarget),
  );
  /** Keyphrase gaps and ideas for one page (the "Missing keyphrases" column). */
  const phraseInfo = (pageKey: string) => {
    const report = keyphrases.get(pageKey);
    return {
      report,
      gaps: report?.targetsWithGaps.length || 0,
      ideas: report?.suggestions.length || 0,
    };
  };

  return {
    search,
    setSearch,
    type,
    setType,
    priority,
    setPriority,
    openClaudeFill,
    claudeFillDialog,
    ranked,
    rankByKey,
    keywordsByPage,
    recordByKey,
    keyphrases,
    rows,
    claudeTarget,
    fillable,
    visibleClaudeTargets,
    phraseInfo,
  };
}
