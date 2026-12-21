import { Fragment, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Info,
  MinusCircle,
  Search,
  Sparkles,
  Wrench,
  XCircle,
} from "lucide-react";
import type {
  SeoReadinessItem,
  SeoReadinessReport,
  SeoRecord,
} from "../../../services/seoService";
import type { ReadinessChange } from "../../../hooks/useSiteData";
import type {
  KeywordRow,
  KeywordStatus,
  SiteAnalysis,
} from "../../../utils/siteAnalysis";
import type { KeyphraseReport } from "../../../utils/keyphrases";
import KeywordSuggestions from "./KeywordSuggestions";
import PageFixPanel from "./PageFixPanel";
import ChangeBanner from "./ChangeBanner";
import KeyphrasePanel from "./KeyphrasePanel";
import CoverageReport, { CoverageSummary } from "./CoverageReport";
import { Pill, RouteLink, ScoreBar, StatCard, TypeBadge } from "./SiteParts";
import {
  KEYWORD_PAGE_TYPE_OPTIONS,
  KEYWORD_SOURCE_OPTIONS,
  KEYWORD_STATUS_OPTIONS,
  ORDER_OPTIONS,
  PAGE_SIZE,
  PAGE_TYPE_OPTIONS,
  PRIORITY_OPTIONS,
  useKeywordTable,
  usePageRankings,
  useSeoCoverage,
  type SeoViewProps,
} from "./useSeoKeywords";
import {
  LiquidButton,
  LiquidDropdown,
  LiquidIconButton,
  LiquidInput,
} from "../../ui/liquid";

export default function SeoView({
  analysis,
  readiness,
  records,
  change,
  seoError,
  onSeoRecordSaved,
  onSeoRecordsSaved,
  onCatalogChanged,
}: SeoViewProps) {
  const [segment, setSegment] = useState<"coverage" | "keywords" | "pages">(
    "coverage",
  );
  const {
    keywords,
    coverage,
    baseline,
    resetBaseline,
    coverageChanges,
    uncounted,
    counts,
  } = useSeoCoverage({ analysis, readiness, records, seoError });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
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
          label="Keywords"
          value={keywords.length}
          hint={`avg score ${counts.average}`}
          tone="violet"
        />
        <StatCard
          label="Strong"
          value={counts.strong}
          hint="score 75+"
          tone="emerald"
        />
        <StatCard
          label="Weak"
          value={counts.weak}
          hint="score 50–74"
          tone="amber"
        />
        <StatCard
          label="Failing"
          value={counts.failing}
          hint="score under 50"
          tone="rose"
        />
      </div>

      <p className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800 dark:border-blue-400/20 dark:bg-blue-500/10 dark:text-blue-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        Rankings here are on-page SEO scores computed from your titles,
        descriptions, content, URLs and internal links. They show why a keyword
        can't rank well, not its live Google position, which needs a Google
        Search Console connection.
      </p>

      {change && <ChangeBanner change={change} />}

      <CoverageSummary
        coverage={coverage}
        baseline={baseline}
        changes={coverageChanges}
        onResetBaseline={resetBaseline}
      />

      {uncounted.length > 0 && (
        <details className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-100">
          <summary className="cursor-pointer">
            <AlertTriangle className="mr-1 inline h-4 w-4" aria-hidden="true" />
            {uncounted.length} SEO record
            {uncounted.length === 1 ? " isn't" : "s aren't"} counted in
            readiness because the page key doesn't match any page. Open that
            page in Page rankings and use Fix to re-key it.
          </summary>
          <ul className="mt-2 space-y-0.5 pl-6 text-xs">
            {uncounted.slice(0, 50).map((record) => (
              <li key={record._id}>
                <code>{record.pageKey}</code> → {record.route}
              </li>
            ))}
          </ul>
        </details>
      )}

      {seoError && (
        <p
          className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200"
          role="alert"
        >
          {seoError} Keyword scores below use catalog keywords only.
        </p>
      )}

      <div
        className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-white/5"
        role="tablist"
        aria-label="SEO view"
      >
        <LiquidButton
          type="button"
          role="tab"
          aria-selected={segment === "coverage"}
          variant={segment === "coverage" ? "primary" : "ghost"}
          onClick={() => setSegment("coverage")}
          className="min-h-0 px-4 py-1.5 text-sm"
        >
          Filled &amp; missing
        </LiquidButton>
        <LiquidButton
          type="button"
          role="tab"
          aria-selected={segment === "keywords"}
          variant={segment === "keywords" ? "primary" : "ghost"}
          onClick={() => setSegment("keywords")}
          className="min-h-0 px-4 py-1.5 text-sm"
        >
          Keyword rankings
        </LiquidButton>
        <LiquidButton
          type="button"
          role="tab"
          aria-selected={segment === "pages"}
          variant={segment === "pages" ? "primary" : "ghost"}
          onClick={() => setSegment("pages")}
          className="min-h-0 px-4 py-1.5 text-sm"
        >
          Page rankings
        </LiquidButton>
      </div>

      {segment === "coverage" ? (
        <CoverageReport
          coverage={coverage}
          baseline={baseline}
          changes={coverageChanges}
          analysis={analysis}
          readiness={readiness}
        />
      ) : segment === "keywords" ? (
        <KeywordTable
          analysis={analysis}
          onSeoRecordSaved={onSeoRecordSaved}
          onCatalogChanged={onCatalogChanged}
        />
      ) : (
        <PageTable
          analysis={analysis}
          readiness={readiness}
          records={records}
          change={change}
          onSeoRecordSaved={onSeoRecordSaved}
          onSeoRecordsSaved={onSeoRecordsSaved}
          onCatalogChanged={onCatalogChanged}
        />
      )}
    </div>
  );
}

function KeywordTable({
  analysis,
  onSeoRecordSaved,
  onCatalogChanged,
}: {
  analysis: SiteAnalysis;
  onSeoRecordSaved: (record: SeoRecord) => void;
  onCatalogChanged: () => void;
}) {
  const {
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
  } = useKeywordTable(analysis);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [visible, setVisible] = useState(PAGE_SIZE);

  return (
    <div className="glass-card overflow-hidden border border-slate-200 shadow-xl dark:border-white/10">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-white/10 dark:bg-white/5">
        <div className="seo-search-field w-52">
          <Search aria-hidden="true" />
          <LiquidInput
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setVisible(PAGE_SIZE);
            }}
            placeholder="Keyword or page"
            aria-label="Search keywords"
          />
        </div>
        <LiquidDropdown
          ariaLabel="Status"
          value={status}
          options={KEYWORD_STATUS_OPTIONS}
          onChange={(value) => {
            setStatus(value as "" | KeywordStatus);
            setVisible(PAGE_SIZE);
          }}
          wrapperClassName="w-40"
        />
        <LiquidDropdown
          ariaLabel="Page type"
          value={type}
          options={KEYWORD_PAGE_TYPE_OPTIONS}
          onChange={(value) => {
            setType(value);
            setVisible(PAGE_SIZE);
          }}
          wrapperClassName="w-48"
        />
        <LiquidDropdown
          ariaLabel="Keyword source"
          value={source}
          options={KEYWORD_SOURCE_OPTIONS}
          onChange={(value) => {
            setSource(value);
            setVisible(PAGE_SIZE);
          }}
          wrapperClassName="w-56"
        />
        <LiquidDropdown
          ariaLabel="Order"
          value={order}
          options={ORDER_OPTIONS}
          onChange={(value) => setOrder(value as "worst" | "best")}
          wrapperClassName="w-40"
        />
        <span className="ml-auto text-xs text-slate-500 dark:text-white/50">
          {rows.length} keywords
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead className="border-b border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-white/5">
            <tr>
              <th className="w-8 px-2 py-3" aria-label="Expand" />
              <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-black dark:text-white/60">
                Rank
              </th>
              <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-black dark:text-white/60">
                Keyword
              </th>
              <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-black dark:text-white/60">
                Page
              </th>
              <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-black dark:text-white/60">
                Score
              </th>
              <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-black dark:text-white/60">
                Why it's failing
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-white/10">
            {rows.slice(0, visible).map((row) => {
              const isOpen = expanded === row.id;
              const failed = row.checks.filter((check) => check.pass === false);
              return (
                <Fragment key={row.id}>
                  <tr
                    className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-white/5"
                    onClick={() => setExpanded(isOpen ? null : row.id)}
                  >
                    <td className="px-2 py-3 text-slate-500">
                      <LiquidIconButton
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={isOpen ? "Hide details" : "Show details"}
                        className="h-8 w-8"
                      >
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </LiquidIconButton>
                    </td>
                    <td className="px-3 py-3 text-sm font-semibold tabular-nums text-slate-600 dark:text-white/60">
                      #{rankById.get(row.id)}
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-sm font-semibold text-neutral-950 dark:text-white">
                        {row.keyword}
                      </p>
                      <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                        {row.source === "seo"
                          ? "SEO keyword"
                          : "Catalog keyword"}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5">
                        <TypeBadge type={row.type} />
                        <span className="max-w-[220px] truncate text-sm text-neutral-950 dark:text-white">
                          {row.pageTitle}
                        </span>
                      </div>
                      <RouteLink route={row.route} />
                    </td>
                    <td className="px-3 py-3">
                      <ScoreBar score={row.score} />
                      <div className="mt-1">
                        <Pill value={row.status} />
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600 dark:text-white/60">
                      {failed.length === 0 ? (
                        <span className="text-emerald-600 dark:text-emerald-300">
                          All checks pass
                        </span>
                      ) : (
                        <>
                          {failed.slice(0, 2).map((check) => (
                            <span key={check.id} className="block">
                              ✗ {check.label}
                            </span>
                          ))}
                          {failed.length > 2 && (
                            <span className="text-slate-400">
                              +{failed.length - 2} more
                            </span>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                  {isOpen && (
                    <tr className="bg-slate-50/60 dark:bg-white/[0.02]">
                      <td />
                      <td colSpan={5} className="px-3 py-4">
                        <KeywordDetail
                          row={row}
                          analysis={analysis}
                          onSeoRecordSaved={onSeoRecordSaved}
                          onCatalogChanged={onCatalogChanged}
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-8 text-center text-sm text-slate-500 dark:text-white/60"
                >
                  {analysis.keywords.length
                    ? "No keywords match these filters."
                    : "No target keywords found. Add keywords to SEO records or products."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {rows.length > visible && (
        <div className="border-t border-slate-200 px-4 py-3 text-center dark:border-white/10">
          <LiquidButton
            type="button"
            variant="soft"
            onClick={() => setVisible((count) => count + PAGE_SIZE)}
          >
            Show {Math.min(PAGE_SIZE, rows.length - visible)} more
          </LiquidButton>
        </div>
      )}
    </div>
  );
}

export function KeywordDetail({
  row,
  analysis,
  onSeoRecordSaved,
  onCatalogChanged,
}: {
  row: KeywordRow;
  analysis: SiteAnalysis;
  onSeoRecordSaved: (record: SeoRecord) => void;
  onCatalogChanged: () => void;
}) {
  return (
    <div className="space-y-4">
      <ul className="grid gap-2 md:grid-cols-2">
        {row.checks.map((check) => (
          <li
            key={check.id}
            className="flex gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-sm dark:border-white/10 dark:bg-white/5"
          >
            {check.pass === null ? (
              <MinusCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                aria-label="Not applicable"
              />
            ) : check.pass ? (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500"
                aria-label="Passed"
              />
            ) : (
              <XCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-500"
                aria-label="Failed"
              />
            )}
            <div className="min-w-0">
              <p className="font-semibold text-neutral-950 dark:text-white">
                {check.label}
                {check.weight > 0 && (
                  <span className="ml-1 text-xs font-normal text-slate-400">
                    ({check.weight} pts)
                  </span>
                )}
              </p>
              <p className="break-words text-xs text-slate-500 dark:text-white/50">
                {check.detail}
              </p>
              {check.pass === false && (
                <p className="mt-1 text-xs text-blue-700 dark:text-blue-300">
                  → {check.fix}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      {row.readiness && row.readiness.issues.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-white/50">
            Page readiness issues
          </p>
          <div className="flex flex-wrap gap-1.5">
            {row.readiness.issues.map((issue) => (
              <span
                key={`${issue.code}-${issue.field}`}
                className="inline-flex items-center gap-1 text-xs"
              >
                <Pill value={issue.severity} />{" "}
                <span className="text-slate-600 dark:text-white/60">
                  {issue.message}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}
      <KeyphrasePanel
        pageKey={row.pageKey}
        title={row.pageTitle}
        route={row.route}
        page={row.page}
        record={row.seoRecord}
        analysis={analysis}
        catalogKeywordsMissing={Boolean(
          row.readiness?.issues.some(
            (issue) => issue.code === "MISSING_TOPIC_TERMS",
          ),
        )}
        onSeoRecordSaved={onSeoRecordSaved}
        onCatalogChanged={onCatalogChanged}
      />
      <KeywordSuggestions
        key={row.id}
        row={row}
        analysis={analysis}
        onSeoRecordSaved={onSeoRecordSaved}
      />
    </div>
  );
}

export function ScoreDelta({
  change,
  pageKey,
}: {
  change: ReadinessChange | null;
  pageKey: string;
}) {
  const moved = change?.pages.get(pageKey);
  if (!moved) return null;
  const [before, after] = moved;
  return (
    <span
      className={`mt-0.5 block text-xs font-semibold ${after > before ? "text-emerald-600 dark:text-emerald-300" : "text-rose-600 dark:text-rose-300"}`}
    >
      {after > before ? "▲ +" : "▼ "}
      {after - before} (was {before})
    </span>
  );
}

function PageTable({
  analysis,
  readiness,
  records,
  change,
  onSeoRecordSaved,
  onSeoRecordsSaved,
  onCatalogChanged,
}: {
  analysis: SiteAnalysis;
  readiness: SeoReadinessReport | null;
  records: SeoRecord[];
  change: ReadinessChange | null;
  onSeoRecordSaved: (record: SeoRecord) => void;
  onSeoRecordsSaved: (records: SeoRecord[]) => void;
  onCatalogChanged: () => void;
}) {
  const {
    search,
    setSearch,
    type,
    setType,
    priority,
    setPriority,
    openClaudeFill,
    claudeFillDialog,
    rankByKey,
    keywordsByPage,
    recordByKey,
    keyphrases,
    rows,
    claudeTarget,
    fillable,
    visibleClaudeTargets,
  } = usePageRankings({ analysis, readiness, records, onSeoRecordsSaved });
  const [expanded, setExpanded] = useState<string | null>(null);
  const [visible, setVisible] = useState(PAGE_SIZE);

  if (!readiness) {
    return (
      <div className="glass-card p-8 text-center text-sm text-slate-500 dark:text-white/60">
        Page readiness scores need the seo.read permission.
      </div>
    );
  }

  return (
    <div className="glass-card overflow-hidden border border-slate-200 shadow-xl dark:border-white/10">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-white/10 dark:bg-white/5">
        <div className="seo-search-field w-52">
          <Search aria-hidden="true" />
          <LiquidInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Page title or URL"
            aria-label="Search pages"
          />
        </div>
        <LiquidDropdown
          ariaLabel="Page type"
          value={type}
          options={PAGE_TYPE_OPTIONS}
          onChange={setType}
          wrapperClassName="w-48"
        />
        <LiquidDropdown
          ariaLabel="Priority"
          value={priority}
          options={PRIORITY_OPTIONS}
          onChange={setPriority}
          wrapperClassName="w-44"
        />
        <LiquidButton
          type="button"
          variant="primary"
          disabled={visibleClaudeTargets.length === 0}
          title="Claude fills SEO for the critical (P0) and no-SEO pages in this list (up to 10). It asks first and you approve before anything is saved."
          onClick={() => openClaudeFill(visibleClaudeTargets)}
          className="text-sm"
        >
          <Sparkles className="h-4 w-4" /> Fill critical with Claude
          {visibleClaudeTargets.length > 0 &&
            ` (${visibleClaudeTargets.length})`}
        </LiquidButton>
        <span className="ml-auto text-xs text-slate-500 dark:text-white/50">
          Report generated{" "}
          {new Date(readiness.generatedAt).toLocaleString("en-IN")}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead className="border-b border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-white/5">
            <tr>
              <th className="w-8 px-2 py-3" aria-label="Expand" />
              <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-black dark:text-white/60">
                Rank
              </th>
              <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-black dark:text-white/60">
                Page
              </th>
              <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-black dark:text-white/60">
                Score
              </th>
              <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-black dark:text-white/60">
                Priority
              </th>
              <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-black dark:text-white/60">
                Breakdown
              </th>
              <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-black dark:text-white/60">
                Missing keyphrases
              </th>
              <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-black dark:text-white/60">
                Top issue
              </th>
              <th className="px-3 py-3 text-right text-xs font-semibold uppercase text-black dark:text-white/60">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-white/10">
            {rows.slice(0, visible).map((item) => {
              const isOpen = expanded === item.pageKey;
              const pageKeywords = keywordsByPage.get(item.pageKey) || [];
              const phraseReport = keyphrases.get(item.pageKey);
              const phraseGaps = phraseReport?.targetsWithGaps.length || 0;
              const phraseIdeas = phraseReport?.suggestions.length || 0;
              return (
                <Fragment key={item.pageKey}>
                  <tr
                    className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-white/5"
                    onClick={() => setExpanded(isOpen ? null : item.pageKey)}
                  >
                    <td className="px-2 py-3 text-slate-500">
                      <LiquidIconButton
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={isOpen ? "Hide details" : "Show details"}
                        className="h-8 w-8"
                      >
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </LiquidIconButton>
                    </td>
                    <td className="px-3 py-3 text-sm font-semibold tabular-nums text-slate-600 dark:text-white/60">
                      #{rankByKey.get(item.pageKey)}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5">
                        <TypeBadge type={item.entityType} />
                        <span className="max-w-[240px] truncate text-sm font-semibold text-neutral-950 dark:text-white">
                          {item.title}
                        </span>
                      </div>
                      <RouteLink route={item.route} />
                    </td>
                    <td className="px-3 py-3">
                      <ScoreBar score={item.score} />
                      <ScoreDelta change={change} pageKey={item.pageKey} />
                    </td>
                    <td className="px-3 py-3">
                      <Pill value={item.priority} />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1 text-[10px] text-slate-500 dark:text-white/50">
                        {Object.entries(item.scores)
                          .filter(([, value]) => value !== null)
                          .map(([key, value]) => (
                            <span
                              key={key}
                              className={`rounded px-1.5 py-0.5 ${Number(value) >= 75 ? "bg-emerald-50 dark:bg-emerald-500/10" : Number(value) >= 50 ? "bg-amber-50 dark:bg-amber-500/10" : "bg-rose-50 dark:bg-rose-500/10"}`}
                            >
                              {key} {value}
                            </span>
                          ))}
                      </div>
                    </td>
                    <td className="max-w-[220px] px-3 py-3 text-xs">
                      {phraseGaps ||
                      phraseIdeas ||
                      phraseReport?.catalogKeywordsMissing ? (
                        <>
                          <span className="text-slate-600 dark:text-white/60">
                            {phraseGaps > 0 && (
                              <span className="font-semibold text-rose-600 dark:text-rose-300">
                                {phraseGaps} keyword gap
                                {phraseGaps === 1 ? "" : "s"}
                              </span>
                            )}
                            {phraseGaps > 0 && phraseIdeas > 0 && " · "}
                            {phraseIdeas > 0 && `${phraseIdeas} to add`}
                            {phraseReport?.catalogKeywordsMissing && (
                              <span className="block text-amber-700 dark:text-amber-300">
                                No catalog keywords
                              </span>
                            )}
                          </span>
                          <span className="mt-1 flex flex-wrap gap-1">
                            {phraseReport?.suggestions
                              .slice(0, 2)
                              .map((suggestion) => (
                                <span
                                  key={suggestion.phrase}
                                  className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-200"
                                >
                                  {suggestion.phrase}
                                </span>
                              ))}
                          </span>
                        </>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-300">
                          Covered
                        </span>
                      )}
                    </td>
                    <td className="max-w-[260px] px-3 py-3 text-xs text-slate-600 dark:text-white/60">
                      {item.issues[0]?.message || "No issues"}
                    </td>
                    <td className="space-y-1 px-3 py-3 text-right">
                      {fillable(item) && (
                        <LiquidButton
                          type="button"
                          variant="soft"
                          onClick={(event) => {
                            event.stopPropagation();
                            openClaudeFill([claudeTarget(item)]);
                          }}
                          className="min-h-0 gap-1 whitespace-nowrap px-2.5 py-1 text-xs"
                        >
                          <Sparkles className="h-3.5 w-3.5" /> Fill with Claude
                        </LiquidButton>
                      )}
                      {(item.issues.length > 0 ||
                        phraseGaps > 0 ||
                        phraseIdeas > 0) && (
                        <LiquidButton
                          type="button"
                          variant="primary"
                          onClick={(event) => {
                            event.stopPropagation();
                            setExpanded(isOpen ? null : item.pageKey);
                          }}
                          className="min-h-0 gap-1 px-2.5 py-1 text-xs"
                        >
                          <Wrench className="h-3.5 w-3.5" /> Fix
                        </LiquidButton>
                      )}
                    </td>
                  </tr>
                  {isOpen && (
                    <tr className="bg-slate-50/60 dark:bg-white/[0.02]">
                      <td />
                      <td colSpan={8} className="space-y-3 px-3 py-4 text-sm">
                        <PageRankDetail
                          item={item}
                          analysis={analysis}
                          records={records}
                          record={recordByKey.get(item.pageKey)}
                          phraseReport={phraseReport}
                          pageKeywords={pageKeywords}
                          onSeoRecordSaved={onSeoRecordSaved}
                          onCatalogChanged={onCatalogChanged}
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={9}
                  className="px-4 py-8 text-center text-sm text-slate-500 dark:text-white/60"
                >
                  No pages match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {rows.length > visible && (
        <div className="border-t border-slate-200 px-4 py-3 text-center dark:border-white/10">
          <LiquidButton
            type="button"
            variant="soft"
            onClick={() => setVisible((count) => count + PAGE_SIZE)}
          >
            Show {Math.min(PAGE_SIZE, rows.length - visible)} more
          </LiquidButton>
        </div>
      )}
      {claudeFillDialog}
    </div>
  );
}

/** A ranked page's keyphrases, fix panel, readiness issues and keywords. */
export function PageRankDetail({
  item,
  analysis,
  records,
  record,
  phraseReport,
  pageKeywords,
  onSeoRecordSaved,
  onCatalogChanged,
}: {
  item: SeoReadinessItem;
  analysis: SiteAnalysis;
  records: SeoRecord[];
  record: SeoRecord | undefined;
  phraseReport: KeyphraseReport | undefined;
  pageKeywords: KeywordRow[];
  onSeoRecordSaved: (record: SeoRecord) => void;
  onCatalogChanged: () => void;
}) {
  return (
    <>
      <KeyphrasePanel
        pageKey={item.pageKey}
        title={item.title}
        route={item.route}
        page={analysis.pageByKey.get(item.pageKey)}
        record={record}
        analysis={analysis}
        catalogKeywordsMissing={Boolean(phraseReport?.catalogKeywordsMissing)}
        onSeoRecordSaved={onSeoRecordSaved}
        onCatalogChanged={onCatalogChanged}
      />
      <PageFixPanel
        item={item}
        page={analysis.pageByKey.get(item.pageKey)}
        records={records}
        onSeoRecordSaved={onSeoRecordSaved}
      />
      {item.issues.length > 0 ? (
        <ul className="space-y-1">
          {item.issues.map((issue) => (
            <li
              key={`${issue.code}-${issue.field}`}
              className="flex flex-wrap items-center gap-2"
            >
              <Pill value={issue.severity} />
              <span className="text-neutral-950 dark:text-white">
                {issue.message}
              </span>
              <code className="text-xs text-slate-400">{issue.field}</code>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-emerald-600 dark:text-emerald-300">
          This page passes every readiness check.
        </p>
      )}
      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-white/50">
          Keywords on this page
        </p>
        {pageKeywords.length ? (
          <div className="flex flex-wrap gap-1.5">
            {pageKeywords.map((row) => (
              <span
                key={row.id}
                className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs dark:bg-white/10"
              >
                <span className="text-neutral-950 dark:text-white">
                  {row.keyword}
                </span>
                <Pill value={row.status}>{row.score}</Pill>
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-white/50">
            No target keywords. Add keywords to this page's SEO record.
          </p>
        )}
      </div>
    </>
  );
}
