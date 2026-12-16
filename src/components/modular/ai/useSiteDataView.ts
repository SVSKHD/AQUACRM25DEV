import { useMemo, useState } from "react";
import type { SiteData } from "../../../hooks/useSiteData";
import type { SeoRecord } from "../../../services/seoService";
import {
  claudeStatusFor,
  needsClaudeFill,
  useClaudeSeoFill,
} from "../seo/useClaudeSeoFill";
import { pickClaudeFillTargets } from "../../../utils/seoClaudeFill";
import type {
  PageType,
  SiteAnalysis,
  SitePage,
} from "../../../utils/siteAnalysis";

export const PAGE_SIZE = 60;

export const PAGE_TYPE_OPTIONS = [
  { value: "", label: "All page types" },
  { value: "product", label: "Products" },
  { value: "category", label: "Categories" },
  { value: "subcategory", label: "Subcategories" },
  { value: "blog", label: "Blogs" },
  { value: "static", label: "Static pages" },
];

/** Filters, look-ups and Claude fill for Site data (classic and new UI). */
export function useSiteDataView({
  analysis,
  data,
  onSeoRecordsSaved,
}: {
  analysis: SiteAnalysis;
  data: SiteData;
  onSeoRecordsSaved: (records: SeoRecord[]) => void;
}) {
  const [type, setType] = useState<"" | PageType>("");
  const [missingSeo, setMissingSeo] = useState(false);
  const [criticalOnly, setCriticalOnly] = useState(false);
  const { openClaudeFill, claudeFillDialog } = useClaudeSeoFill({
    records: data.seoRecords,
    onSaved: onSeoRecordsSaved,
  });
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [visible, setVisible] = useState(PAGE_SIZE);

  const recordByKey = useMemo(
    () => new Map(data.seoRecords.map((record) => [record.pageKey, record])),
    [data.seoRecords],
  );
  const readinessByKey = useMemo(
    () =>
      new Map(
        (data.readiness?.items || []).map((item) => [item.pageKey, item]),
      ),
    [data.readiness],
  );
  const keywordCount = useMemo(() => {
    const map = new Map<string, number>();
    analysis.keywords.forEach((row) =>
      map.set(row.pageKey, (map.get(row.pageKey) || 0) + 1),
    );
    return map;
  }, [analysis.keywords]);

  const counts = useMemo(() => {
    const byType: Record<string, number> = {};
    analysis.pages.forEach((page) => {
      byType[page.type] = (byType[page.type] || 0) + 1;
    });
    return byType;
  }, [analysis.pages]);

  const needle = search.trim().toLowerCase();
  const rows = analysis.pages.filter(
    (page) =>
      (!type || page.type === type) &&
      (!missingSeo || !recordByKey.has(page.pageKey)) &&
      (!criticalOnly || readinessByKey.get(page.pageKey)?.priority === "P0") &&
      (!needle ||
        page.title.toLowerCase().includes(needle) ||
        page.route.toLowerCase().includes(needle) ||
        page.keywords.some((keyword) =>
          keyword.toLowerCase().includes(needle),
        )),
  );

  const fillable = (pageKey: string) =>
    needsClaudeFill(
      recordByKey.has(pageKey),
      readinessByKey.get(pageKey)?.priority,
    );
  const claudeTarget = (page: SitePage) => ({
    pageKey: page.pageKey,
    label: page.title,
    status: claudeStatusFor(
      recordByKey.has(page.pageKey),
      readinessByKey.get(page.pageKey)?.priority,
    ),
  });
  const visibleClaudeTargets = pickClaudeFillTargets(
    rows.filter((page) => fillable(page.pageKey)).map(claudeTarget),
  );
  const criticalCount = data.readiness?.summary.critical ?? 0;

  const titleFor = (pageKey: string) =>
    analysis.pageByKey.get(pageKey)?.title || pageKey;

  /** What the details panel shows for a page (same as the classic row). */
  const detailFor = (page: SitePage) => {
    const record = recordByKey.get(page.pageKey);
    const readiness = readinessByKey.get(page.pageKey);
    const inbound = analysis.interlinking.inbound.get(page.pageKey);
    return {
      page,
      recordTitle: record?.title,
      recordDescription: record?.description,
      inboundFrom: (inbound?.content || []).map((link) => ({
        title: titleFor(link.from),
        anchor: link.anchor,
      })),
      issues:
        readiness?.issues.map((issue) => ({
          severity: issue.severity,
          message: issue.message,
        })) || [],
    };
  };

  return {
    type,
    setType,
    missingSeo,
    setMissingSeo,
    criticalOnly,
    setCriticalOnly,
    search,
    setSearch,
    expanded,
    setExpanded,
    visible,
    setVisible,
    recordByKey,
    readinessByKey,
    keywordCount,
    counts,
    rows,
    fillable,
    claudeTarget,
    visibleClaudeTargets,
    criticalCount,
    titleFor,
    detailFor,
    openClaudeFill,
    claudeFillDialog,
  };
}
