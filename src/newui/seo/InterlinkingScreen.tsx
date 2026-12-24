import { useRef } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  FilterX,
  Search,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import {
  Pill,
  RouteLink,
  StatCard,
  TypeBadge,
} from "../../components/modular/ai/SiteParts";
import {
  KIND_LABELS,
  SEVERITY_OPTIONS,
  linkSnippet,
  useInterlinking,
  type LinkIssue,
} from "../../components/modular/ai/useInterlinking";
import type { LinkIssueKind, SiteAnalysis } from "../../utils/siteAnalysis";
import { useSlashFocus } from "./useSlashFocus";
import "./seoScreens.css";

import { inr } from "../../utils/intlCache";

const SEVERITY_RANK: Record<string, number> = { high: 0, medium: 1, low: 2 };

/**
 * SEO → Interlinking in the new UI. Filters, counts and copy come from
 * useInterlinking (shared with the classic InterlinkingView).
 */
export default function InterlinkingScreen({
  analysis,
}: {
  analysis: SiteAnalysis;
}) {
  const s = useInterlinking(analysis);
  const searchRef = useRef<HTMLInputElement>(null);
  useSlashFocus(searchRef);
  const { stats } = s;

  const columns: AquaTableColumn<LinkIssue>[] = [
    {
      key: "severity",
      header: "Severity",
      sortValue: (row) => SEVERITY_RANK[row.severity] ?? 3,
      render: (row) => <Pill value={row.severity} />,
    },
    {
      key: "page",
      header: "Page",
      wrap: true,
      sortValue: (row) => row.page.title.toLowerCase(),
      render: (row) => (
        <span className="ni-cell-stack">
          <span className="nseo-page-title">
            <TypeBadge type={row.page.type} /> {row.page.title}
          </span>
          <RouteLink route={row.page.route} />
        </span>
      ),
    },
    {
      key: "issue",
      header: "Issue",
      wrap: true,
      sortValue: (row) => KIND_LABELS[row.kind],
      render: (row) => (
        <span className="ni-cell-stack">
          <span className="nseo-kind">{KIND_LABELS[row.kind]}</span>
          <span>{row.message}</span>
          <span className="nseo-suggestion">{row.suggestion}</span>
        </span>
      ),
    },
    {
      key: "target",
      header: "Link to",
      wrap: true,
      sortValue: (row) => row.target?.title.toLowerCase() || "",
      render: (row) =>
        row.target ? (
          <span className="ni-cell-stack">
            <span className="nseo-page-title">
              <ArrowRight aria-hidden="true" className="nseo-arrow" />
              <TypeBadge type={row.target.type} /> {row.target.title}
            </span>
            {row.anchor && (
              <span className="ni-muted">Anchor: “{row.anchor}”</span>
            )}
          </span>
        ) : (
          <span className="ni-muted">—</span>
        ),
    },
  ];

  // Phone cards use `actions`; desktop rows use the row footer.
  const actions: AquaTableAction<LinkIssue>[] = [
    {
      label: "Copy link HTML",
      icon: <Copy aria-hidden="true" />,
      hidden: (row) => !linkSnippet(row),
      onClick: (row) => void s.copy(row.id, linkSnippet(row)),
    },
  ];

  const renderRowActions = (row: LinkIssue) => {
    const snippet = linkSnippet(row);
    if (!snippet) return null;
    return (
      <div
        className="ni-row-actions"
        role="group"
        aria-label={`Actions for ${row.page.title}`}
      >
        <button
          type="button"
          className="ni-row-action"
          title={snippet}
          onClick={(event) => {
            event.stopPropagation();
            void s.copy(row.id, snippet);
          }}
        >
          {s.copied === row.id ? (
            <Check aria-hidden="true" />
          ) : (
            <Copy aria-hidden="true" />
          )}
          {s.copied === row.id ? "Copied" : "Copy link HTML"}
        </button>
      </div>
    );
  };

  const filtersActive = Boolean(s.kind || s.severity || s.search.trim());

  return (
    <>
      <div className="ni-stats is-6" aria-label="Interlinking summary">
        <StatCard
          label="Contextual links"
          value={stats.contentLinks}
          hint={`across ${stats.pages} pages`}
          tone="blue"
        />
        <StatCard
          label="Orphan pages"
          value={stats.orphans}
          hint="nothing links to them"
          tone={stats.orphans ? "amber" : "slate"}
        />
        <StatCard
          label="Broken links"
          value={stats.brokenLinks}
          tone={stats.brokenLinks ? "rose" : "slate"}
        />
        <StatCard
          label="Taxonomy gaps"
          value={stats.taxonomyGaps}
          hint="category/subcategory"
          tone={stats.taxonomyGaps ? "amber" : "slate"}
        />
        <StatCard
          label="Unlinked mentions"
          value={stats.opportunities}
          hint="easy links to add"
        />
        <StatCard
          label="No contextual links"
          value={stats.withoutContextualLinks}
          hint="only reached via listings"
        />
      </div>

      <div className="ni-filterbar" role="group" aria-label="Find findings">
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={s.search}
            onChange={(event) => s.setSearch(event.target.value)}
            placeholder="Search page or target"
            aria-label="Search page or target"
            aria-keyshortcuts="/"
          />
          {!s.search && <kbd aria-hidden="true">/</kbd>}
        </label>
        <div className="ni-filters">
          <label className={`ni-filter${s.kind ? " is-active" : ""}`}>
            <span className="ni-filter-label">Issue:</span>
            <select
              value={s.kind}
              onChange={(event) =>
                s.setKind(event.target.value as "" | LinkIssueKind)
              }
            >
              <option value="">All issues ({s.issues.length})</option>
              {(Object.keys(KIND_LABELS) as LinkIssueKind[])
                .filter((key) => s.kindCounts.get(key))
                .map((key) => (
                  <option key={key} value={key}>
                    {KIND_LABELS[key]} ({s.kindCounts.get(key)})
                  </option>
                ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          <label className={`ni-filter${s.severity ? " is-active" : ""}`}>
            <span className="ni-filter-label">Severity:</span>
            <select
              value={s.severity}
              onChange={(event) => s.setSeverity(event.target.value)}
            >
              {SEVERITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          {filtersActive && (
            <button
              type="button"
              className="ni-row-action"
              onClick={() => {
                s.setKind("");
                s.setSeverity("");
                s.setSearch("");
              }}
            >
              <FilterX aria-hidden="true" /> Clear filters
            </button>
          )}
        </div>
      </div>

      <AquaGenericTable
        heading="Findings"
        subHeading={`${inr(s.rows.length)} of ${inr(s.issues.length)} findings`}
        columns={columns}
        data={s.rows}
        emptyMessage={
          s.issues.length
            ? "No findings match these filters"
            : "No interlinking problems found"
        }
        emptyHint={
          s.issues.length ? "Change the issue, severity or search." : undefined
        }
        actions={actions}
        rowFooter={renderRowActions}
        getRowId={(row) => row.id}
        pageSizeOptions={[20, 50, 100]}
      />
    </>
  );
}
