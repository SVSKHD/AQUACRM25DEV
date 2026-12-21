import { useMemo, useState } from "react";
import { useToast } from "../../Toast";
import type { LinkIssueKind, SiteAnalysis } from "../../../utils/siteAnalysis";

export const PAGE_SIZE = 60;

export const SEVERITY_OPTIONS = [
  { value: "", label: "All severities" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

export const KIND_LABELS: Record<LinkIssueKind, string> = {
  orphan: "Orphan pages",
  "broken-link": "Broken links",
  "missing-category": "Missing category",
  "missing-subcategory": "Missing subcategory",
  "taxonomy-mismatch": "Category mismatch",
  "unknown-reference": "Deleted references",
  "empty-category": "Empty categories",
  "empty-subcategory": "Empty subcategories",
  "blog-unlinked": "Unlinked blogs",
  "no-supporting-content": "No supporting blog",
  "link-opportunity": "Unlinked mentions",
};

export type LinkIssue = SiteAnalysis["interlinking"]["issues"][number];

/** The link HTML staff can paste, when the finding has a target and anchor. */
export const linkSnippet = (issue: LinkIssue) =>
  issue.target && issue.anchor
    ? `<a href="${issue.target.route}">${issue.anchor}</a>`
    : "";

/** Filters, counts and copy for Interlinking (classic and new UI). */
export function useInterlinking(analysis: SiteAnalysis) {
  const { showToast } = useToast();
  const { issues, stats } = analysis.interlinking;
  const [kind, setKind] = useState<"" | LinkIssueKind>("");
  const [severity, setSeverity] = useState("");
  const [search, setSearch] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [copied, setCopied] = useState("");

  const kindCounts = useMemo(() => {
    const counts = new Map<LinkIssueKind, number>();
    issues.forEach((issue) =>
      counts.set(issue.kind, (counts.get(issue.kind) || 0) + 1),
    );
    return counts;
  }, [issues]);

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return issues.filter(
      (issue) =>
        (!kind || issue.kind === kind) &&
        (!severity || issue.severity === severity) &&
        (!needle ||
          issue.page.title.toLowerCase().includes(needle) ||
          issue.page.route.toLowerCase().includes(needle) ||
          issue.target?.title.toLowerCase().includes(needle)),
    );
  }, [issues, kind, severity, search]);

  const copy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(""), 1500);
    } catch {
      showToast("Could not copy to clipboard", "error");
    }
  };

  const resetPaging = () => setVisible(PAGE_SIZE);

  return {
    issues,
    stats,
    kind,
    setKind,
    severity,
    setSeverity,
    search,
    setSearch,
    visible,
    setVisible,
    copied,
    kindCounts,
    rows,
    copy,
    resetPaging,
  };
}
