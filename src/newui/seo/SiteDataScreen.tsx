import { useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  FileText,
  FilterX,
  Search,
  Sparkles,
  XCircle,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import SidebarDialog from "../../components/ui/SidebarDialog";
import { LiquidButton } from "../../components/ui/liquid";
import {
  RouteLink,
  ScoreBar,
  StatCard,
  TypeBadge,
} from "../../components/modular/ai/SiteParts";
import { PageDetail } from "../../components/modular/ai/SiteDataView";
import { SiteUiContext } from "../../components/modular/ai/siteUi";
import {
  PAGE_TYPE_OPTIONS,
  useSiteDataView,
} from "../../components/modular/ai/useSiteDataView";
import type { SiteData } from "../../hooks/useSiteData";
import type { SeoRecord } from "../../services/seoService";
import type {
  PageType,
  SiteAnalysis,
  SitePage,
} from "../../utils/siteAnalysis";
import { useSlashFocus } from "./useSlashFocus";
import "./seoScreens.css";

import { inr } from "../../utils/intlCache";

/**
 * SEO → Site data in the new UI. Filters, look-ups and Claude fill come
 * from useSiteDataView (shared with the classic SiteDataView); a row opens
 * the same page details in a drawer (classic expands the row).
 */
export default function SiteDataScreen({
  analysis,
  data,
  onSeoRecordsSaved,
}: {
  analysis: SiteAnalysis;
  data: SiteData;
  onSeoRecordsSaved: (records: SeoRecord[]) => void;
}) {
  const s = useSiteDataView({ analysis, data, onSeoRecordsSaved });
  const searchRef = useRef<HTMLInputElement>(null);
  useSlashFocus(searchRef);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const openPage = openKey ? analysis.pageByKey.get(openKey) : undefined;

  const withoutRecord = analysis.pages.filter(
    (page) => !s.recordByKey.has(page.pageKey),
  ).length;

  const columns: AquaTableColumn<SitePage>[] = [
    {
      key: "title",
      header: "Page",
      wrap: true,
      sortValue: (page) => page.title.toLowerCase(),
      render: (page) => (
        <span className="ni-cell-stack">
          <span className="nseo-page-title">
            <TypeBadge type={page.type} /> {page.title}
          </span>
          <RouteLink route={page.route} />
        </span>
      ),
    },
    {
      key: "record",
      header: "SEO record",
      sortValue: (page) => (s.recordByKey.has(page.pageKey) ? 1 : 0),
      render: (page) =>
        s.recordByKey.has(page.pageKey) ? (
          <span className="ni-chip is-good">
            <CheckCircle2 aria-hidden="true" /> Yes
          </span>
        ) : (
          <span className="ni-chip is-bad">
            <XCircle aria-hidden="true" /> Missing
          </span>
        ),
    },
    {
      key: "readiness",
      header: "Readiness",
      sortValue: (page) => s.readinessByKey.get(page.pageKey)?.score ?? -1,
      render: (page) => {
        const readiness = s.readinessByKey.get(page.pageKey);
        return readiness ? (
          <ScoreBar score={readiness.score} />
        ) : (
          <span className="ni-muted">—</span>
        );
      },
    },
    {
      key: "words",
      header: "Words",
      align: "right",
      sortValue: (page) => (page.type === "static" ? -1 : page.wordCount),
      render: (page) => (
        <span className="ni-num">
          {page.type === "static" ? "—" : page.wordCount}
        </span>
      ),
    },
    {
      key: "keywords",
      header: "Keywords",
      align: "right",
      sortValue: (page) => s.keywordCount.get(page.pageKey) || 0,
      render: (page) => (
        <span className="ni-num">{s.keywordCount.get(page.pageKey) || 0}</span>
      ),
    },
    {
      key: "in",
      header: "Links in",
      align: "right",
      sortValue: (page) =>
        analysis.interlinking.inbound.get(page.pageKey)?.content.length || 0,
      render: (page) => {
        const inbound = analysis.interlinking.inbound.get(page.pageKey);
        return (
          <span className="ni-cell-stack nseo-right">
            <span className="ni-num">{inbound?.content.length || 0}</span>
            <span className="ni-muted">
              +{inbound?.taxonomy.length || 0} listing
            </span>
          </span>
        );
      },
    },
    {
      key: "out",
      header: "Links out",
      align: "right",
      sortValue: (page) => page.outbound.length,
      render: (page) => <span className="ni-num">{page.outbound.length}</span>,
    },
  ];

  const actions: AquaTableAction<SitePage>[] = [
    {
      label: "Details",
      icon: <FileText aria-hidden="true" />,
      onClick: (page) => setOpenKey(page.pageKey),
    },
    {
      label: "Fill with Claude",
      icon: <Sparkles aria-hidden="true" />,
      hidden: (page) => !s.fillable(page.pageKey),
      onClick: (page) => s.openClaudeFill([s.claudeTarget(page)]),
    },
  ];

  const renderRowActions = (page: SitePage) => (
    <div
      className="ni-row-actions"
      role="group"
      aria-label={`Actions for ${page.title}`}
    >
      {actions
        .filter((action) => !action.hidden?.(page))
        .map((action) => (
          <button
            key={action.label}
            type="button"
            className="ni-row-action"
            aria-label={`${action.label}: ${page.title}`}
            onClick={(event) => {
              event.stopPropagation();
              action.onClick(page);
            }}
          >
            {action.icon}
            {action.label}
          </button>
        ))}
    </div>
  );

  const filtersActive = Boolean(
    s.type || s.missingSeo || s.criticalOnly || s.search.trim(),
  );

  return (
    <>
      <div className="ni-stats is-6" aria-label="Site data summary">
        <StatCard label="Products" value={s.counts.product || 0} />
        <StatCard label="Categories" value={s.counts.category || 0} />
        <StatCard label="Subcategories" value={s.counts.subcategory || 0} />
        <StatCard label="Blogs" value={s.counts.blog || 0} />
        <StatCard
          label="SEO records"
          value={data.seoRecords.length}
          hint={`${withoutRecord} pages without one`}
          tone={withoutRecord ? "amber" : "slate"}
        />
        <StatCard label="Target keywords" value={analysis.keywords.length} />
      </div>

      <div className="ni-filterbar" role="group" aria-label="Find pages">
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={s.search}
            onChange={(event) => s.setSearch(event.target.value)}
            placeholder="Title, URL or keyword"
            aria-label="Search pages"
            aria-keyshortcuts="/"
          />
          {!s.search && <kbd aria-hidden="true">/</kbd>}
        </label>
        <div className="ni-filters">
          <label className={`ni-filter${s.type ? " is-active" : ""}`}>
            <span className="ni-filter-label">Page type:</span>
            <select
              value={s.type}
              onChange={(event) =>
                s.setType(event.target.value as "" | PageType)
              }
            >
              {PAGE_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          <label className={`ni-filter${s.missingSeo ? " is-active" : ""}`}>
            <span className="ni-filter-label">SEO record:</span>
            <select
              value={s.missingSeo ? "missing" : ""}
              onChange={(event) =>
                s.setMissingSeo(event.target.value === "missing")
              }
            >
              <option value="">Any</option>
              <option value="missing">Missing only</option>
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          <button
            type="button"
            className="nseo-toggle"
            aria-pressed={s.criticalOnly}
            onClick={() => s.setCriticalOnly(!s.criticalOnly)}
          >
            Critical only ({s.criticalCount})
          </button>
          {filtersActive && (
            <button
              type="button"
              className="ni-row-action"
              onClick={() => {
                s.setType("");
                s.setMissingSeo(false);
                s.setCriticalOnly(false);
                s.setSearch("");
              }}
            >
              <FilterX aria-hidden="true" /> Clear filters
            </button>
          )}
          <button
            type="button"
            className="nui-pill-btn is-primary"
            disabled={s.visibleClaudeTargets.length === 0}
            title="Claude fills SEO for the critical and no-SEO pages in this list (up to 10). It asks first and you approve before anything is saved."
            onClick={() => s.openClaudeFill(s.visibleClaudeTargets)}
          >
            <Sparkles aria-hidden="true" /> Fill with Claude
            {s.visibleClaudeTargets.length > 0 &&
              ` (${s.visibleClaudeTargets.length})`}
          </button>
        </div>
      </div>

      <AquaGenericTable
        heading="Pages"
        subHeading={`${inr(s.rows.length)} of ${inr(analysis.pages.length)} pages · select a row for details`}
        columns={columns}
        data={s.rows}
        emptyMessage="No pages match these filters"
        emptyHint="Change the page type, SEO record or search."
        onRowClick={(page) => setOpenKey(page.pageKey)}
        actions={actions}
        rowFooter={renderRowActions}
        getRowId={(page) => page.pageKey}
        pageSizeOptions={[25, 50, 100]}
      />

      {/* The drawer is always dark and outside the new-UI tokens: classic parts. */}
      <SiteUiContext.Provider value="classic">
        <SidebarDialog
          open={Boolean(openPage)}
          onClose={() => setOpenKey(null)}
          title={openPage?.title || "Page"}
          description={openPage?.route}
          widthStorageKey="aquacrm:site-data-detail-width"
          footer={
            openPage && s.fillable(openPage.pageKey) ? (
              <LiquidButton
                type="button"
                variant="primary"
                onClick={() => s.openClaudeFill([s.claudeTarget(openPage)])}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" /> Fill with
                Claude
              </LiquidButton>
            ) : undefined
          }
        >
          {openPage && <PageDetail {...s.detailFor(openPage)} />}
        </SidebarDialog>
      </SiteUiContext.Provider>

      {s.claudeFillDialog}
    </>
  );
}
