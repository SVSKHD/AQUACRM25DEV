import type { PagePlan } from "../../../utils/seoAutopilot";

const preview = (value: unknown) => {
  if (Array.isArray(value)) return value.join(", ");
  if (value && typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value ?? "");
};

/** The changes, copy issues and catalog edits for one page (shared). */
export function PlanDetail({ plan }: { plan: PagePlan }) {
  return (
    <div className="space-y-3 text-sm">
      {plan.misKeyed && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
          Its SEO record is saved under “{plan.target?.pageKey}”, so readiness
          ignores it; applying renames it.
        </p>
      )}
      {plan.weakCopy.length > 0 && (
        <p className="text-xs text-amber-700 dark:text-amber-300">
          Copy issues: {plan.weakCopy.join(" · ")}
        </p>
      )}
      <ul className="space-y-1.5">
        {plan.changes.map((item) => (
          <li
            key={item.field}
            className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-white/10 dark:bg-white/5"
          >
            <p className="font-semibold text-neutral-950 dark:text-white">
              {item.label}{" "}
              <span className="text-xs font-normal text-slate-500">
                · {item.reason}
              </span>
            </p>
            {item.current && item.field !== "schemaJson" && (
              <p className="truncate text-xs text-slate-400 line-through">
                {item.current}
              </p>
            )}
            {item.field === "schemaJson" ? (
              <details>
                <summary className="cursor-pointer text-xs text-blue-700 dark:text-blue-300">
                  Show JSON-LD
                </summary>
                <pre className="mt-1 max-h-48 overflow-auto rounded bg-slate-50 p-2 text-xs dark:bg-black/30">
                  {preview(item.value)}
                </pre>
              </details>
            ) : (
              <p className="break-words text-xs text-emerald-700 dark:text-emerald-300">
                {preview(item.value)}
              </p>
            )}
          </li>
        ))}
      </ul>
      {plan.manual.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-white/50">
            Still needs a catalog edit
          </p>
          <ul className="list-disc space-y-0.5 pl-5 text-xs text-slate-700 dark:text-white/70">
            {plan.manual.map(({ issue, hint }) => (
              <li key={`${issue.code}-${issue.field}`}>{hint}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
