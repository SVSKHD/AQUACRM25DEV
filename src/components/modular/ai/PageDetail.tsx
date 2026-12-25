import type { ReactNode } from "react";
import type { SitePage } from "../../../utils/siteAnalysis";
import { Pill } from "./SiteParts";

export function PageDetail({
  page,
  recordTitle,
  recordDescription,
  inboundFrom,
  issues,
}: {
  page: SitePage;
  recordTitle?: string;
  recordDescription?: string;
  inboundFrom: { title: string; anchor: string }[];
  issues: { severity: string; message: string }[];
}) {
  return (
    <div className="grid gap-4 text-sm md:grid-cols-2">
      <div className="space-y-2">
        <Detail label="SEO title">
          {recordTitle || (
            <span className="text-rose-600 dark:text-rose-300">Not set</span>
          )}
        </Detail>
        <Detail label="Meta description">
          {recordDescription || (
            <span className="text-rose-600 dark:text-rose-300">Not set</span>
          )}
        </Detail>
        <Detail label="Catalog keywords">
          {page.keywords.length ? (
            page.keywords.join(", ")
          ) : (
            <span className="text-slate-400">None</span>
          )}
        </Detail>
        {issues.length > 0 && (
          <Detail label="Readiness issues">
            <ul className="space-y-1">
              {issues.map((issue) => (
                <li key={issue.message} className="flex items-center gap-2">
                  <Pill value={issue.severity} /> {issue.message}
                </li>
              ))}
            </ul>
          </Detail>
        )}
      </div>
      <div className="space-y-2">
        <Detail label={`Linked from (${inboundFrom.length})`}>
          {inboundFrom.length ? (
            <ul className="space-y-0.5">
              {inboundFrom.map((link, index) => (
                <li key={`${link.title}-${index}`}>
                  {link.title}{" "}
                  <span className="text-slate-400">
                    “{link.anchor || "no anchor text"}”
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-slate-400">
              No contextual links point here
            </span>
          )}
        </Detail>
        <Detail label={`Links out (${page.outbound.length})`}>
          {page.outbound.length ? (
            <ul className="space-y-0.5">
              {page.outbound.map((link, index) => (
                <li key={`${link.href}-${index}`} className="break-all">
                  {link.routeKey}{" "}
                  <span className="text-slate-400">“{link.anchor}”</span>
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-slate-400">
              No internal links in the content
            </span>
          )}
        </Detail>
      </div>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-white/50">
        {label}
      </p>
      <div className="text-neutral-950 dark:text-white">{children}</div>
    </div>
  );
}
