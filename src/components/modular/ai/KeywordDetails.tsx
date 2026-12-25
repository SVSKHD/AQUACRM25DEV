import { CheckCircle2, MinusCircle, XCircle } from "lucide-react";
import type { SeoReadinessItem, SeoRecord } from "../../../services/seoService";
import type { KeywordRow, SiteAnalysis } from "../../../utils/siteAnalysis";
import type { KeyphraseReport } from "../../../utils/keyphrases";
import KeywordSuggestions from "./KeywordSuggestions";
import PageFixPanel from "./PageFixPanel";
import KeyphrasePanel from "./KeyphrasePanel";
import { Pill } from "./SiteParts";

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
