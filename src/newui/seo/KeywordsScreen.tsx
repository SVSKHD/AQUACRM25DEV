import { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  FileText,
  FilterX,
  Info,
  RotateCcw,
  Search,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wrench,
  XCircle,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import SidebarDialog from "../../components/ui/SidebarDialog";
import { LiquidButton } from "../../components/ui/liquid";
import ChangeBanner from "../../components/modular/ai/ChangeBanner";
import {
  Pill,
  RouteLink,
  ScoreBar,
  StatCard,
  TypeBadge,
} from "../../components/modular/ai/SiteParts";
import {
  KeywordDetail,
  PageRankDetail,
} from "../../components/modular/ai/SeoView";
import { SiteUiContext } from "../../components/modular/ai/siteUi";
import {
  KEYWORD_PAGE_TYPE_OPTIONS,
  KEYWORD_SOURCE_OPTIONS,
  KEYWORD_STATUS_OPTIONS,
  ORDER_OPTIONS,
  PAGE_TYPE_OPTIONS,
  PRIORITY_OPTIONS,
  useKeywordTable,
  usePageRankings,
  useSeoCoverage,
  type SeoViewProps,
} from "../../components/modular/ai/useSeoKeywords";
import {
  LIST_LIMIT,
  coverageGroup,
  coverageTotals,
  useChangesByPage,
  useLabels,
  type Labels,
} from "../../components/modular/ai/useCoverage";
import {
  COVERAGE_GROUPS,
  checkLabel,
  type Coverage,
  type CoverageCheckRow,
  type CoverageSnapshot,
  type SlotChange,
} from "../../utils/seoCoverage";
import type { SeoReadinessItem } from "../../services/seoService";
import type { KeywordRow, KeywordStatus } from "../../utils/siteAnalysis";
import { useSlashFocus } from "./useSlashFocus";
import "./seoScreens.css";

type Segment = "coverage" | "keywords" | "pages";

const SEGMENTS: { value: Segment; label: string }[] = [
  { value: "coverage", label: "Filled & missing" },
  { value: "keywords", label: "Keyword rankings" },
  { value: "pages", label: "Page rankings" },
];

/**
 * SEO → Keywords in the new UI. Coverage, keyword and page rankings come
 * from useSeoKeywords (shared with the classic SeoView); the keyword and page
 * details open in a drawer (classic expands the row).
 */
export default function KeywordsScreen(props: SeoViewProps) {
  const { analysis, readiness, records, change, seoError } = props;
  const [segment, setSegment] = useState<Segment>("coverage");
  const c = useSeoCoverage({ analysis, readiness, records, seoError });

  return (
    <>
      <div className="ni-stats is-6" aria-label="Keyword summary">
        <StatCard
          label="Site readiness"
          value={readiness ? `${readiness.summary.overallScore}/100` : "—"}
          hint={
            readiness
              ? `${readiness.summary.ready}/${readiness.summary.totalPages} pages ready`
              : undefined
          }
          tone="blue"
        />
        <StatCard
          label="Critical pages"
          value={readiness?.summary.critical ?? "—"}
          hint="P0 priority"
          tone="rose"
        />
        <StatCard
          label="Keywords tracked"
          value={c.keywords.length}
          hint={`avg score ${c.counts.average}`}
          tone="violet"
        />
        <StatCard
          label="Strong"
          value={c.counts.strong}
          hint="score 75+"
          tone="emerald"
        />
        <StatCard
          label="Weak"
          value={c.counts.weak}
          hint="score 50–74"
          tone="amber"
        />
        <StatCard
          label="Failing"
          value={c.counts.failing}
          hint="score under 50"
          tone="rose"
        />
      </div>

      <p className="nkw-info">
        <Info aria-hidden="true" />
        Rankings here are on-page SEO scores computed from your titles,
        descriptions, content, URLs and internal links. They show why a keyword
        can't rank well, not its live Google position, which needs a Google
        Search Console connection.
      </p>

      {change && (
        <div className="nseo-change">
          <ChangeBanner change={change} />
        </div>
      )}

      <CoveragePanel
        coverage={c.coverage}
        baseline={c.baseline}
        changes={c.coverageChanges}
        onResetBaseline={c.resetBaseline}
      />

      {c.uncounted.length > 0 && (
        <details className="nkw-warn">
          <summary>
            <AlertTriangle aria-hidden="true" />
            {c.uncounted.length} SEO record
            {c.uncounted.length === 1 ? " isn't" : "s aren't"} counted in
            readiness because the page key doesn't match any page. Open that
            page in Page rankings and use Fix to re-key it.
          </summary>
          <ul>
            {c.uncounted.slice(0, 50).map((record) => (
              <li key={record._id}>
                <code>{record.pageKey}</code> → {record.route}
              </li>
            ))}
          </ul>
        </details>
      )}

      {seoError && (
        <p className="nkw-alert" role="alert">
          {seoError} Keyword scores below use catalog keywords only.
        </p>
      )}

      <div
        className="nui-segmented nkw-segments"
        role="tablist"
        aria-label="SEO view"
      >
        {SEGMENTS.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={segment === item.value}
            aria-pressed={segment === item.value}
            onClick={() => setSegment(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {segment === "coverage" ? (
        <CoverageDetail
          coverage={c.coverage}
          baseline={c.baseline}
          changes={c.coverageChanges}
          {...props}
        />
      ) : segment === "keywords" ? (
        <KeywordRankings {...props} />
      ) : (
        <PageRankings {...props} />
      )}
    </>
  );
}

function Delta({ value, suffix = "" }: { value: number; suffix?: string }) {
  if (!value) return <span className="ni-muted">±0{suffix}</span>;
  return (
    <span className={value > 0 ? "nkw-up" : "nkw-down"}>
      {value > 0 ? "▲ +" : "▼ "}
      {value}
      {suffix}
    </span>
  );
}

function BeforeAfter({
  label,
  before,
  after,
  suffix = "",
}: {
  label: string;
  before: number | null;
  after: number | null;
  suffix?: string;
}) {
  return (
    <div className="ni-stat">
      <p className="ni-stat-label">{label}</p>
      <p className="ni-stat-value">
        {after ?? "—"}
        {after !== null && suffix}
      </p>
      <p className="ni-stat-foot">
        was {before ?? "—"}
        {before !== null && suffix}
        {before !== null && after !== null && (
          <>
            {" · "}
            <Delta value={after - before} suffix={suffix} />
          </>
        )}
      </p>
    </div>
  );
}

/** Same totals as the classic CoverageSummary. */
function CoveragePanel({
  coverage,
  baseline,
  changes,
  onResetBaseline,
}: {
  coverage: Coverage;
  baseline: CoverageSnapshot | null;
  changes: SlotChange[];
  onResetBaseline: () => void;
}) {
  const { before, fixed, regressed, total } = coverageTotals(
    coverage,
    baseline,
    changes,
  );
  return (
    <section className="nseo-panel" aria-labelledby="nkw-coverage-title">
      <div className="nkw-panel-head">
        <div>
          <h2 id="nkw-coverage-title" className="nkw-panel-title">
            SEO checks: filled vs missing
          </h2>
          <p className="nkw-panel-lede">
            Every page field, content, merchant, linking and keyword check
            across the site.
            {baseline &&
              ` Compared with the baseline from ${new Date(baseline.at).toLocaleString("en-IN")}.`}
          </p>
        </div>
        <button
          type="button"
          className="nui-pill-btn"
          onClick={onResetBaseline}
          title="Use the current numbers as the starting point for tracking improvements"
        >
          <RotateCcw aria-hidden="true" /> New baseline
        </button>
      </div>

      <div className="nkw-bar" aria-hidden="true">
        <span
          style={{ width: `${total ? (coverage.filled / total) * 100 : 0}%` }}
        />
      </div>
      <p className="nkw-legend">
        <span>
          <CheckCircle2 aria-hidden="true" className="nkw-good-icon" />
          {coverage.filled.toLocaleString("en-IN")} filled
        </span>
        <span>
          <XCircle aria-hidden="true" className="nkw-bad-icon" />
          {coverage.missing.toLocaleString("en-IN")} missing
        </span>
        <span>
          {total.toLocaleString("en-IN")} checks · {coverage.percent}% complete
        </span>
      </p>

      <div className="ni-stats is-5 nkw-mini">
        <BeforeAfter
          label="Complete"
          before={before?.percent ?? null}
          after={coverage.percent}
          suffix="%"
        />
        <BeforeAfter
          label="Missing"
          before={before?.missing ?? null}
          after={coverage.missing}
        />
        <BeforeAfter
          label="Site readiness"
          before={baseline?.readinessScore ?? null}
          after={coverage.snapshot.readinessScore}
        />
        <BeforeAfter
          label="Keyword score"
          before={baseline?.keywordScore ?? null}
          after={coverage.snapshot.keywordScore}
        />
        <div className="ni-stat">
          <p className="ni-stat-label">Fixed since baseline</p>
          <p className="ni-stat-value is-good">{fixed}</p>
          <p className="ni-stat-foot">
            {regressed ? (
              <span className="nkw-down">
                {regressed} new gap{regressed === 1 ? "" : "s"}
              </span>
            ) : (
              "no new gaps"
            )}
          </p>
        </div>
      </div>

      {!coverage.complete && (
        <p className="nseo-warn-text nkw-incomplete">
          Readiness data isn't loaded, so SEO record, content and merchant
          checks aren't counted.
        </p>
      )}
    </section>
  );
}

function CoverageBar({ filled, total }: { filled: number; total: number }) {
  const percent = total ? Math.round((filled / total) * 100) : 0;
  const tone = percent >= 75 ? "is-good" : percent >= 50 ? "is-warn" : "is-bad";
  return (
    <span className={`nseo-score ${tone}`}>
      <span className="nseo-score-track" aria-hidden="true">
        <span style={{ width: `${Math.max(2, percent)}%` }} />
      </span>
      <span className="nseo-score-value">{percent}%</span>
    </span>
  );
}

/** "Filled & missing": what improved, then every check by group. */
function CoverageDetail({
  coverage,
  baseline,
  changes,
  analysis,
  readiness,
}: SeoViewProps & {
  coverage: Coverage;
  baseline: CoverageSnapshot | null;
  changes: SlotChange[];
}) {
  const labels = useLabels(analysis, readiness);
  const [openCheck, setOpenCheck] = useState<{
    check: CoverageCheckRow;
    keywords: boolean;
  } | null>(null);
  const missingOpen = openCheck
    ? openCheck.check.total - openCheck.check.filled
    : 0;

  return (
    <>
      <ImprovementList changes={changes} baseline={baseline} labels={labels} />

      <div className="nkw-table-wrap">
        <table className="nkw-checks">
          <caption className="nkw-sr">
            SEO checks by group: filled, missing and coverage
          </caption>
          <thead>
            <tr>
              <th scope="col">Check</th>
              <th scope="col" className="nkw-num">
                Filled
              </th>
              <th scope="col" className="nkw-num">
                Missing
              </th>
              <th scope="col">Coverage</th>
              <th scope="col" className="nkw-num">
                Filled since baseline
              </th>
              <th scope="col">
                <span className="nkw-sr">Missing pages</span>
              </th>
            </tr>
          </thead>
          {COVERAGE_GROUPS.map((group) => {
            const sums = coverageGroup(coverage, baseline, group.id);
            if (!sums) return null;
            const { checks, filled, total, beforeFilled } = sums;
            return (
              <tbody key={group.id}>
                <tr className="nkw-group">
                  <th scope="rowgroup">{group.label}</th>
                  <td className="nkw-num nkw-good">{filled}</td>
                  <td className="nkw-num nkw-bad">{total - filled}</td>
                  <td>
                    <CoverageBar filled={filled} total={total} />
                  </td>
                  <td className="nkw-num">
                    {beforeFilled !== null && (
                      <Delta value={filled - beforeFilled} />
                    )}
                  </td>
                  <td />
                </tr>
                {checks.map((check) => {
                  const missing = check.total - check.filled;
                  const before = baseline?.counts[check.id];
                  return (
                    <tr key={check.id}>
                      <th scope="row">{check.label}</th>
                      <td className="nkw-num">{check.filled}</td>
                      <td
                        className={`nkw-num${missing ? " nkw-bad" : " ni-muted"}`}
                      >
                        {missing}
                      </td>
                      <td>
                        <CoverageBar
                          filled={check.filled}
                          total={check.total}
                        />
                      </td>
                      <td className="nkw-num">
                        {before && <Delta value={check.filled - before[0]} />}
                      </td>
                      <td className="nkw-num">
                        {missing > 0 && (
                          <button
                            type="button"
                            className="ni-row-action"
                            aria-label={`Show where ${check.label} is missing`}
                            onClick={() =>
                              setOpenCheck({
                                check,
                                keywords: group.id === "keywords",
                              })
                            }
                          >
                            <FileText aria-hidden="true" /> Where
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            );
          })}
        </table>
      </div>

      {/* The drawer is always dark and outside the new-UI tokens: classic parts. */}
      <SiteUiContext.Provider value="classic">
        <SidebarDialog
          open={Boolean(openCheck)}
          onClose={() => setOpenCheck(null)}
          title={openCheck?.check.label || "Missing"}
          description={
            openCheck
              ? `Missing on ${missingOpen} ${openCheck.keywords ? "keyword" : "page"}${missingOpen === 1 ? "" : "s"}`
              : undefined
          }
          widthStorageKey="aquacrm:seo-coverage-missing-width"
        >
          {openCheck && (
            <MissingList slots={openCheck.check.missingSlots} labels={labels} />
          )}
        </SidebarDialog>
      </SiteUiContext.Provider>
    </>
  );
}

/** Pages missing a check, in the drawer (classic expands the row). */
function MissingList({ slots, labels }: { slots: string[]; labels: Labels }) {
  const [visible, setVisible] = useState(LIST_LIMIT);
  return (
    <div className="space-y-2">
      <ul className="space-y-2">
        {slots.slice(0, visible).map((slot) => {
          const label = labels.slot(slot);
          return (
            <li key={slot} className="min-w-0 text-sm">
              <span className="text-white">
                {label.keyword && <strong>“{label.keyword}” · </strong>}
                {label.title}
              </span>
              <RouteLink route={label.route} />
            </li>
          );
        })}
      </ul>
      {slots.length > visible && (
        <button
          type="button"
          className="text-sm font-semibold text-sky-300 underline-offset-2 hover:underline"
          onClick={() => setVisible((count) => count + LIST_LIMIT)}
        >
          Show {Math.min(LIST_LIMIT, slots.length - visible)} more
        </button>
      )}
    </div>
  );
}

function ImprovementList({
  changes,
  baseline,
  labels,
}: {
  changes: SlotChange[];
  baseline: CoverageSnapshot | null;
  labels: Labels;
}) {
  const [visible, setVisible] = useState(LIST_LIMIT);
  // Page fields and keyword checks on the same page are shown together.
  const byPage = useChangesByPage(changes);

  if (!baseline) return null;
  return (
    <section className="nseo-panel" aria-labelledby="nkw-improved-title">
      <h2 id="nkw-improved-title" className="nkw-panel-title">
        <TrendingUp aria-hidden="true" className="nkw-good-icon" /> What
        improved since {new Date(baseline.at).toLocaleString("en-IN")}
      </h2>
      {byPage.length === 0 ? (
        <p className="nkw-panel-lede">
          Nothing has changed yet. Fix a missing item and it will show up here.
        </p>
      ) : (
        <ul className="nkw-improved">
          {byPage.slice(0, visible).map(([pageKey, pageChanges]) => {
            const page = labels.page(pageKey);
            return (
              <li key={pageKey}>
                <span className="nseo-page-title">{page.title}</span>
                <RouteLink route={page.route} />
                <div className="nkw-improved-tags">
                  {pageChanges.map((item) => {
                    const keyword = item.rowId
                      ? labels.slot(item.slot).keyword
                      : null;
                    return (
                      <div key={item.slot} className="nseo-tags">
                        {keyword && (
                          <span className="ni-muted">“{keyword}”:</span>
                        )}
                        {item.fixed.map((id) => (
                          <span key={id} className="ni-chip is-good">
                            <CheckCircle2 aria-hidden="true" /> {checkLabel(id)}
                          </span>
                        ))}
                        {item.regressed.map((id) => (
                          <span key={id} className="ni-chip is-bad">
                            <TrendingDown aria-hidden="true" /> {checkLabel(id)}{" "}
                            now missing
                          </span>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {byPage.length > visible && (
        <button
          type="button"
          className="ni-row-action"
          onClick={() => setVisible((count) => count + LIST_LIMIT)}
        >
          Show {Math.min(LIST_LIMIT, byPage.length - visible)} more pages
        </button>
      )}
    </section>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
  active,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  active?: boolean;
}) {
  return (
    <label className={`ni-filter${active ? " is-active" : ""}`}>
      <span className="ni-filter-label">{label}:</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" />
    </label>
  );
}

function SearchPill({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useSlashFocus(ref);
  return (
    <label className="ni-search">
      <Search aria-hidden="true" />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        aria-keyshortcuts="/"
      />
      {!value && <kbd aria-hidden="true">/</kbd>}
    </label>
  );
}

function RowActions<T>({
  row,
  title,
  actions,
}: {
  row: T;
  title: string;
  actions: AquaTableAction<T>[];
}) {
  return (
    <div
      className="ni-row-actions"
      role="group"
      aria-label={`Actions for ${title}`}
    >
      {actions
        .filter((action) => !action.hidden?.(row))
        .map((action) => (
          <button
            key={action.label}
            type="button"
            className="ni-row-action"
            aria-label={`${action.label}: ${title}`}
            onClick={(event) => {
              event.stopPropagation();
              action.onClick(row);
            }}
          >
            {action.icon}
            {action.label}
          </button>
        ))}
    </div>
  );
}

function FailingChecks({ row }: { row: KeywordRow }) {
  const failed = row.checks.filter((check) => check.pass === false);
  if (failed.length === 0)
    return <span className="nseo-good-text">All checks pass</span>;
  return (
    <span className="ni-cell-stack nkw-why">
      {failed.slice(0, 2).map((check) => (
        <span key={check.id}>✗ {check.label}</span>
      ))}
      {failed.length > 2 && (
        <span className="ni-muted">+{failed.length - 2} more</span>
      )}
    </span>
  );
}

function KeywordRankings({
  analysis,
  onSeoRecordSaved,
  onCatalogChanged,
}: SeoViewProps) {
  const k = useKeywordTable(analysis);
  const [openId, setOpenId] = useState<string | null>(null);
  const openRow = openId
    ? analysis.keywords.find((row) => row.id === openId)
    : undefined;
  const filtersActive = Boolean(
    k.search.trim() || k.status || k.type || k.source,
  );

  const columns: AquaTableColumn<KeywordRow>[] = [
    {
      key: "rank",
      header: "Rank",
      sortValue: (row) => k.rankById.get(row.id) || 0,
      render: (row) => (
        <span className="ni-num ni-muted">#{k.rankById.get(row.id)}</span>
      ),
    },
    {
      key: "keyword",
      header: "Keyword",
      wrap: true,
      sortValue: (row) => row.keyword.toLowerCase(),
      render: (row) => (
        <span className="ni-cell-stack">
          <span className="nseo-page-title">{row.keyword}</span>
          <span className="ni-muted">
            {row.source === "seo" ? "SEO keyword" : "Catalog keyword"}
          </span>
        </span>
      ),
    },
    {
      key: "page",
      header: "Page",
      wrap: true,
      sortValue: (row) => row.pageTitle.toLowerCase(),
      render: (row) => (
        <span className="ni-cell-stack">
          <span className="nseo-page-title">
            <TypeBadge type={row.type} /> {row.pageTitle}
          </span>
          <RouteLink route={row.route} />
        </span>
      ),
    },
    {
      key: "score",
      header: "Score",
      sortValue: (row) => row.score,
      render: (row) => (
        <span className="ni-cell-stack">
          <ScoreBar score={row.score} />
          <Pill value={row.status} />
        </span>
      ),
    },
    {
      key: "why",
      header: "Why it's failing",
      wrap: true,
      render: (row) => <FailingChecks row={row} />,
    },
  ];

  const actions: AquaTableAction<KeywordRow>[] = [
    {
      label: "Details",
      icon: <FileText aria-hidden="true" />,
      onClick: (row) => setOpenId(row.id),
    },
  ];

  return (
    <>
      <div className="ni-filterbar" role="group" aria-label="Find keywords">
        <SearchPill
          value={k.search}
          onChange={k.setSearch}
          placeholder="Keyword or page"
          label="Search keywords"
        />
        <div className="ni-filters">
          <FilterSelect
            label="Status"
            value={k.status}
            options={KEYWORD_STATUS_OPTIONS}
            onChange={(value) => k.setStatus(value as "" | KeywordStatus)}
            active={Boolean(k.status)}
          />
          <FilterSelect
            label="Page type"
            value={k.type}
            options={KEYWORD_PAGE_TYPE_OPTIONS}
            onChange={k.setType}
            active={Boolean(k.type)}
          />
          <FilterSelect
            label="Keyword source"
            value={k.source}
            options={KEYWORD_SOURCE_OPTIONS}
            onChange={k.setSource}
            active={Boolean(k.source)}
          />
          <FilterSelect
            label="Sort"
            value={k.order}
            options={ORDER_OPTIONS}
            onChange={(value) => k.setOrder(value as "worst" | "best")}
          />
          {filtersActive && (
            <button
              type="button"
              className="ni-row-action"
              onClick={() => {
                k.setSearch("");
                k.setStatus("");
                k.setType("");
                k.setSource("");
              }}
            >
              <FilterX aria-hidden="true" /> Clear filters
            </button>
          )}
        </div>
      </div>

      <AquaGenericTable
        heading="Keyword rankings"
        subHeading={`${k.rows.length.toLocaleString("en-IN")} of ${analysis.keywords.length.toLocaleString("en-IN")} keywords · select a row for its checks`}
        columns={columns}
        data={k.rows}
        emptyMessage={
          analysis.keywords.length
            ? "No keywords match these filters"
            : "No target keywords found"
        }
        emptyHint={
          analysis.keywords.length
            ? "Change the status, page type, source or search."
            : "Add keywords to SEO records or products."
        }
        onRowClick={(row) => setOpenId(row.id)}
        actions={actions}
        rowFooter={(row) => (
          <RowActions row={row} title={row.keyword} actions={actions} />
        )}
        getRowId={(row) => row.id}
        pageSizeOptions={[25, 50, 100]}
      />

      {/* The drawer is always dark and outside the new-UI tokens: classic parts. */}
      <SiteUiContext.Provider value="classic">
        <SidebarDialog
          open={Boolean(openRow)}
          onClose={() => setOpenId(null)}
          title={openRow ? `“${openRow.keyword}”` : "Keyword"}
          description={
            openRow
              ? `${openRow.pageTitle} · score ${openRow.score}`
              : undefined
          }
          size="lg"
          widthStorageKey="aquacrm:seo-keyword-detail-width"
        >
          {openRow && (
            <KeywordDetail
              key={openRow.id}
              row={openRow}
              analysis={analysis}
              onSeoRecordSaved={onSeoRecordSaved}
              onCatalogChanged={onCatalogChanged}
            />
          )}
        </SidebarDialog>
      </SiteUiContext.Provider>
    </>
  );
}

function ScoreMove({
  change,
  pageKey,
}: {
  change: SeoViewProps["change"];
  pageKey: string;
}) {
  const moved = change?.pages.get(pageKey);
  if (!moved) return null;
  const [before, after] = moved;
  return (
    <span className={after > before ? "nkw-up" : "nkw-down"}>
      {after > before ? "▲ +" : "▼ "}
      {after - before} (was {before})
    </span>
  );
}

function PageRankings({
  analysis,
  readiness,
  records,
  change,
  onSeoRecordSaved,
  onSeoRecordsSaved,
  onCatalogChanged,
}: SeoViewProps) {
  const p = usePageRankings({
    analysis,
    readiness,
    records,
    onSeoRecordsSaved,
  });
  const [openKey, setOpenKey] = useState<string | null>(null);
  const openItem = openKey
    ? p.ranked.find((item) => item.pageKey === openKey)
    : undefined;

  if (!readiness) {
    return (
      <p className="nseo-empty" role="status">
        <Info aria-hidden="true" /> Page readiness scores need the seo.read
        permission.
      </p>
    );
  }

  const filtersActive = Boolean(p.search.trim() || p.type || p.priority);
  const needsFix = (item: SeoReadinessItem) => {
    const { gaps, ideas } = p.phraseInfo(item.pageKey);
    return item.issues.length > 0 || gaps > 0 || ideas > 0;
  };

  const columns: AquaTableColumn<SeoReadinessItem>[] = [
    {
      key: "rank",
      header: "Rank",
      sortValue: (item) => p.rankByKey.get(item.pageKey) || 0,
      render: (item) => (
        <span className="ni-num ni-muted">
          #{p.rankByKey.get(item.pageKey)}
        </span>
      ),
    },
    {
      key: "page",
      header: "Page",
      wrap: true,
      sortValue: (item) => item.title.toLowerCase(),
      render: (item) => (
        <span className="ni-cell-stack">
          <span className="nseo-page-title">
            <TypeBadge type={item.entityType} /> {item.title}
          </span>
          <RouteLink route={item.route} />
        </span>
      ),
    },
    {
      key: "score",
      header: "Score",
      sortValue: (item) => item.score,
      render: (item) => (
        <span className="ni-cell-stack">
          <ScoreBar score={item.score} />
          <ScoreMove change={change} pageKey={item.pageKey} />
        </span>
      ),
    },
    {
      key: "priority",
      header: "Priority",
      sortValue: (item) => item.priority,
      render: (item) => <Pill value={item.priority} />,
    },
    {
      key: "breakdown",
      header: "Breakdown",
      wrap: true,
      render: (item) => (
        <span className="nseo-tags">
          {Object.entries(item.scores)
            .filter(([, value]) => value !== null)
            .map(([key, value]) => (
              <span
                key={key}
                className={`nseo-tag nkw-score-tag ${Number(value) >= 75 ? "is-good" : Number(value) >= 50 ? "is-warn" : "is-bad"}`}
              >
                {key} {value}
              </span>
            ))}
        </span>
      ),
    },
    {
      key: "phrases",
      header: "Missing keyphrases",
      wrap: true,
      sortValue: (item) => p.phraseInfo(item.pageKey).gaps,
      render: (item) => {
        const { report, gaps, ideas } = p.phraseInfo(item.pageKey);
        if (!gaps && !ideas && !report?.catalogKeywordsMissing)
          return <span className="nseo-good-text">Covered</span>;
        return (
          <span className="ni-cell-stack">
            <span>
              {gaps > 0 && (
                <span className="nkw-down">
                  {gaps} keyword gap{gaps === 1 ? "" : "s"}
                </span>
              )}
              {gaps > 0 && ideas > 0 && " · "}
              {ideas > 0 && `${ideas} to add`}
            </span>
            {report?.catalogKeywordsMissing && (
              <span className="nseo-warn-text">No catalog keywords</span>
            )}
            {report && report.suggestions.length > 0 && (
              <span className="nseo-tags">
                {report.suggestions.slice(0, 2).map((suggestion) => (
                  <span key={suggestion.phrase} className="ni-chip is-warn">
                    {suggestion.phrase}
                  </span>
                ))}
              </span>
            )}
          </span>
        );
      },
    },
    {
      key: "issue",
      header: "Top issue",
      wrap: true,
      render: (item) => (
        <span className="nkw-issue">
          {item.issues[0]?.message || "No issues"}
        </span>
      ),
    },
  ];

  const actions: AquaTableAction<SeoReadinessItem>[] = [
    {
      label: "Fix",
      icon: <Wrench aria-hidden="true" />,
      hidden: (item) => !needsFix(item),
      onClick: (item) => setOpenKey(item.pageKey),
    },
    {
      label: "Details",
      icon: <FileText aria-hidden="true" />,
      hidden: (item) => needsFix(item),
      onClick: (item) => setOpenKey(item.pageKey),
    },
    {
      label: "Fill with Claude",
      icon: <Sparkles aria-hidden="true" />,
      hidden: (item) => !p.fillable(item),
      onClick: (item) => p.openClaudeFill([p.claudeTarget(item)]),
    },
  ];

  const openInfo = openItem ? p.phraseInfo(openItem.pageKey) : null;

  return (
    <>
      <div className="ni-filterbar" role="group" aria-label="Find pages">
        <SearchPill
          value={p.search}
          onChange={p.setSearch}
          placeholder="Page title or URL"
          label="Search pages"
        />
        <div className="ni-filters">
          <FilterSelect
            label="Page type"
            value={p.type}
            options={PAGE_TYPE_OPTIONS}
            onChange={p.setType}
            active={Boolean(p.type)}
          />
          <FilterSelect
            label="Priority"
            value={p.priority}
            options={PRIORITY_OPTIONS}
            onChange={p.setPriority}
            active={Boolean(p.priority)}
          />
          {filtersActive && (
            <button
              type="button"
              className="ni-row-action"
              onClick={() => {
                p.setSearch("");
                p.setType("");
                p.setPriority("");
              }}
            >
              <FilterX aria-hidden="true" /> Clear filters
            </button>
          )}
          <button
            type="button"
            className="nui-pill-btn is-primary"
            disabled={p.visibleClaudeTargets.length === 0}
            title="Claude fills SEO for the critical (P0) and no-SEO pages in this list (up to 10). It asks first and you approve before anything is saved."
            onClick={() => p.openClaudeFill(p.visibleClaudeTargets)}
          >
            <Sparkles aria-hidden="true" /> Fill critical with Claude
            {p.visibleClaudeTargets.length > 0 &&
              ` (${p.visibleClaudeTargets.length})`}
          </button>
        </div>
      </div>

      <AquaGenericTable
        heading="Page rankings"
        subHeading={`${p.rows.length.toLocaleString("en-IN")} of ${p.ranked.length.toLocaleString("en-IN")} pages · report generated ${new Date(readiness.generatedAt).toLocaleString("en-IN")}`}
        columns={columns}
        data={p.rows}
        emptyMessage="No pages match these filters"
        emptyHint="Change the page type, priority or search."
        onRowClick={(item) => setOpenKey(item.pageKey)}
        actions={actions}
        rowFooter={(item) => (
          <RowActions row={item} title={item.title} actions={actions} />
        )}
        getRowId={(item) => item.pageKey}
        pageSizeOptions={[25, 50, 100]}
      />

      {/* The drawer is always dark and outside the new-UI tokens: classic parts. */}
      <SiteUiContext.Provider value="classic">
        <SidebarDialog
          open={Boolean(openItem)}
          onClose={() => setOpenKey(null)}
          title={openItem?.title || "Page"}
          description={
            openItem
              ? `${openItem.route} · score ${openItem.score} · ${openItem.priority}`
              : undefined
          }
          size="lg"
          widthStorageKey="aquacrm:seo-page-rank-width"
          footer={
            openItem && p.fillable(openItem) ? (
              <LiquidButton
                type="button"
                variant="primary"
                onClick={() => p.openClaudeFill([p.claudeTarget(openItem)])}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" /> Fill with
                Claude
              </LiquidButton>
            ) : undefined
          }
        >
          {openItem && openInfo && (
            <div className="space-y-3 text-sm">
              <PageRankDetail
                item={openItem}
                analysis={analysis}
                records={records}
                record={p.recordByKey.get(openItem.pageKey)}
                phraseReport={openInfo.report}
                pageKeywords={p.keywordsByPage.get(openItem.pageKey) || []}
                onSeoRecordSaved={onSeoRecordSaved}
                onCatalogChanged={onCatalogChanged}
              />
            </div>
          )}
        </SidebarDialog>
      </SiteUiContext.Provider>

      {p.claudeFillDialog}
    </>
  );
}
