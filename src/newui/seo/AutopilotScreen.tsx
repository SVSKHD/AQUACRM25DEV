import { useState } from "react";
import {
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  Rocket,
  Sparkles,
  Square,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import SidebarDialog from "../../components/ui/SidebarDialog";
import ChangeBanner from "../../components/modular/ai/ChangeBanner";
import {
  Pill,
  RouteLink,
  StatCard,
  TypeBadge,
} from "../../components/modular/ai/SiteParts";
import { PlanDetail } from "../../components/modular/ai/AutopilotView";
import { SiteUiContext } from "../../components/modular/ai/siteUi";
import {
  draftMinutes,
  useAutopilot,
  type AutopilotViewProps,
  type Scope,
} from "../../components/modular/ai/useAutopilot";
import type { AutopilotOptions, PagePlan } from "../../utils/seoAutopilot";
import "./seoScreens.css";

import { inr } from "../../utils/intlCache";

const SCOPES: { value: Scope; label: (count: number) => string }[] = [
  { value: "all", label: (count) => `All pages (${count})` },
  { value: "top10", label: () => "Top 10" },
  { value: "critical", label: () => "Critical only" },
];

/**
 * SEO → Autopilot in the new UI. Plans, AI drafting and apply come from
 * useAutopilot (shared with the classic AutopilotView); a row opens the
 * same change list in a drawer (classic expands the row).
 */
export default function AutopilotScreen(props: AutopilotViewProps) {
  const { readiness, change } = props;
  const s = useAutopilot(props);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const openPlan = openKey
    ? s.plans.find((plan) => plan.item.pageKey === openKey)
    : undefined;

  if (!readiness) {
    return (
      <p className="nseo-empty" role="status">
        The autopilot needs the seo.read permission to load readiness scores.
      </p>
    );
  }

  const optionRows: [keyof AutopilotOptions, string, string][] = [
    [
      "fixRecords",
      "Fix SEO records",
      "Canonical, robots, Open Graph, structured data, missing records, wrong page keys.",
    ],
    [
      "aiCopy",
      "Rewrite weak copy with AI",
      s.configured === false
        ? "AI isn't configured on the server."
        : "Titles/descriptions that are missing, the wrong length, or lack the primary keyword.",
    ],
    [
      "addKeyphrases",
      "Add top keyphrases",
      "Up to 3 high-intent or already-in-content phrases per page to SEO keywords.",
    ],
  ];

  const draftsDone = [...s.drafts.values()].filter(
    (draft) => "copy" in draft,
  ).length;
  const weakCopy = s.includedPlans.filter(
    (plan) => plan.weakCopy.length,
  ).length;
  const progress = s.drafting || s.applying;

  const copyState = (plan: PagePlan) => {
    const draft = s.drafts.get(plan.item.pageKey);
    if (draft && "copy" in draft)
      return <span className="ni-chip is-info">AI drafted</span>;
    if (draft && "error" in draft)
      return (
        <span className="ni-chip is-bad" title={draft.error}>
          Draft failed
        </span>
      );
    if (plan.weakCopy.length)
      return (
        <span className="nseo-warn-text">
          {plan.weakCopy[0]}
          {plan.weakCopy.length > 1 && ` (+${plan.weakCopy.length - 1})`}
        </span>
      );
    return <span className="nseo-good-text">Copy OK</span>;
  };

  const rank = new Map(
    s.plans.map((plan, index) => [plan.item.pageKey, index]),
  );

  const columns: AquaTableColumn<PagePlan>[] = [
    {
      key: "include",
      header: "Include",
      render: (plan) => {
        const pageKey = plan.item.pageKey;
        return (
          <input
            type="checkbox"
            className="nseo-check"
            checked={s.included.has(pageKey)}
            disabled={s.busy || !s.inScope.has(pageKey)}
            onChange={() => s.toggle(pageKey)}
            onClick={(event) => event.stopPropagation()}
            aria-label={`Include ${plan.item.title}`}
          />
        );
      },
    },
    {
      key: "rank",
      header: "#",
      sortValue: (plan) => rank.get(plan.item.pageKey) ?? 0,
      render: (plan) => (
        <span className="ni-num ni-muted">
          {(rank.get(plan.item.pageKey) ?? 0) + 1}
        </span>
      ),
    },
    {
      key: "page",
      header: "Page",
      wrap: true,
      sortValue: (plan) => plan.item.title.toLowerCase(),
      render: (plan) => (
        <span
          className={`ni-cell-stack${s.inScope.has(plan.item.pageKey) ? "" : " nseo-out"}`}
        >
          <span className="nseo-page-title">
            <TypeBadge type={plan.item.entityType} /> {plan.item.title}{" "}
            <Pill value={plan.item.priority} />
          </span>
          <RouteLink route={plan.item.route} />
        </span>
      ),
    },
    {
      key: "score",
      header: "Score",
      sortValue: (plan) => plan.projected,
      render: (plan) => (
        <span className="ni-num nseo-nowrap">
          <span className="ni-muted">{plan.current}</span> →{" "}
          <strong>{plan.projected}</strong>
        </span>
      ),
    },
    {
      key: "gain",
      header: "Gain",
      sortValue: (plan) => plan.gain,
      render: (plan) =>
        plan.gain > 0 ? (
          <span className="ni-chip is-good">+{plan.gain}</span>
        ) : (
          <span className="ni-muted">—</span>
        ),
    },
    {
      key: "changes",
      header: "Changes",
      wrap: true,
      sortValue: (plan) => plan.changes.length,
      render: (plan) =>
        plan.changes.length ? (
          <span className="nseo-tags">
            {plan.changes.slice(0, 4).map((item) => (
              <span key={item.field} className="nseo-tag">
                {item.label}
              </span>
            ))}
            {plan.changes.length > 4 && (
              <span className="ni-muted">+{plan.changes.length - 4}</span>
            )}
          </span>
        ) : (
          <span className="ni-muted">Copy only</span>
        ),
    },
    {
      key: "copy",
      header: "Copy",
      wrap: true,
      render: copyState,
    },
  ];

  const actions: AquaTableAction<PagePlan>[] = [
    {
      label: "Changes",
      icon: <FileText aria-hidden="true" />,
      onClick: (plan) => setOpenKey(plan.item.pageKey),
    },
  ];

  const renderRowActions = (plan: PagePlan) => (
    <div
      className="ni-row-actions"
      role="group"
      aria-label={`Actions for ${plan.item.title}`}
    >
      <button
        type="button"
        className="ni-row-action"
        aria-label={`Changes for ${plan.item.title}`}
        onClick={(event) => {
          event.stopPropagation();
          setOpenKey(plan.item.pageKey);
        }}
      >
        <FileText aria-hidden="true" /> Changes ({plan.changes.length})
      </button>
    </div>
  );

  return (
    <>
      {change && (
        <div className="nseo-change">
          <ChangeBanner change={change} />
        </div>
      )}

      <div className="ni-stats" aria-label="Autopilot summary">
        <StatCard label="Site score now" value={s.siteNow} />
        <StatCard
          label="Projected"
          value={s.siteProjected}
          hint="after applying selected"
          tone={s.siteProjected > s.siteNow ? "emerald" : "slate"}
        />
        <StatCard
          label="Pages to improve"
          value={s.plans.length}
          hint={`${s.included.size} selected`}
        />
        <StatCard
          label="Total score gain"
          value={`+${s.totalGain}`}
          hint="sum across selected pages"
        />
        <StatCard
          label="Weak copy"
          value={weakCopy}
          hint="titles/descriptions to rewrite"
          tone={weakCopy ? "amber" : "slate"}
        />
        <StatCard
          label="AI drafts"
          value={draftsDone}
          hint={`${s.needsDraft.length} still needed`}
        />
        <StatCard
          label="Catalog edits"
          value={s.manualCount}
          hint="manual: brand, GTIN, content…"
          tone={s.manualCount ? "rose" : "slate"}
        />
      </div>

      <section className="nseo-panel" aria-label="Autopilot plan">
        <div className="nseo-options">
          {optionRows.map(([key, label, hint]) => (
            <label key={key} className="nseo-option">
              <input
                type="checkbox"
                className="nseo-check"
                checked={s.options[key]}
                disabled={
                  s.busy || (key === "aiCopy" && s.configured === false)
                }
                onChange={(event) =>
                  s.setOptions((current) => ({
                    ...current,
                    [key]: event.target.checked,
                  }))
                }
              />
              <span>
                <span className="nseo-option-label">{label}</span>
                <span className="nseo-option-hint">{hint}</span>
              </span>
            </label>
          ))}
        </div>

        <div className="nseo-plan-actions">
          <div
            className="nui-segmented"
            role="group"
            aria-label="Pages to include"
          >
            {SCOPES.map((scope) => (
              <button
                key={scope.value}
                type="button"
                aria-pressed={s.scope === scope.value}
                disabled={s.busy}
                onClick={() => s.setScope(scope.value)}
              >
                {scope.label(s.plans.length)}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="ni-row-action"
            onClick={() => s.setExcluded(new Set())}
            disabled={s.busy}
          >
            Select all
          </button>
          <button
            type="button"
            className="ni-row-action"
            onClick={() => s.setExcluded(new Set(s.inScope))}
            disabled={s.busy}
          >
            Select none
          </button>
          <span className="nseo-spacer" />
          {s.drafting && (
            <button
              type="button"
              className="nui-pill-btn"
              onClick={() => {
                s.cancelRef.current = true;
              }}
            >
              <Square aria-hidden="true" /> Stop drafting
            </button>
          )}
          {s.aiEnabled && (
            <button
              type="button"
              className="nui-pill-btn"
              onClick={() => void s.draftCopy()}
              disabled={s.busy || s.needsDraft.length === 0}
            >
              <Sparkles aria-hidden="true" />
              1. Draft AI copy ({s.needsDraft.length})
              {s.needsDraft.length > 0 && (
                <span className="nseo-light">
                  ~{draftMinutes(s.needsDraft.length)} min
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            className="nui-pill-btn is-primary"
            onClick={() => void s.apply()}
            disabled={s.busy || s.toApply.length === 0}
          >
            <Rocket aria-hidden="true" />
            {s.aiEnabled ? "2. " : ""}Apply {s.toApply.length} page
            {s.toApply.length === 1 ? "" : "s"}
          </button>
        </div>

        {progress && (
          <div className="nseo-progress" role="status">
            <span>
              <Loader2 aria-hidden="true" className="ni-spin" />
              {s.drafting
                ? `Drafting copy ${s.drafting.done}/${s.drafting.total}`
                : `Applying ${s.applying?.done}/${s.applying?.total}`}
            </span>
            <progress
              max={Math.max(1, progress.total)}
              value={progress.done}
              aria-label={s.drafting ? "Drafting progress" : "Apply progress"}
            />
          </div>
        )}

        <p className="nseo-note">
          <Info aria-hidden="true" />
          Pages are ranked by predicted readiness gain, keyword gaps, weak copy
          and priority. Predicted scores use the same rules as the backend
          scorer. Nothing is saved until you click Apply.
        </p>

        {s.failures.length > 0 && (
          <div className="nseo-failures" role="alert">
            <p>
              {s.failures.length} page{s.failures.length === 1 ? "" : "s"}{" "}
              failed
            </p>
            <ul>
              {s.failures.map((failure, index) => (
                <li key={`${failure.title}-${index}`}>
                  {failure.title}: {failure.error}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {s.plans.length === 0 ? (
        <p className="nseo-empty is-good" role="status">
          <CheckCircle2 aria-hidden="true" /> Every page's SEO record is
          complete. Remaining improvements need catalog edits (see Page
          rankings).
        </p>
      ) : (
        <AquaGenericTable
          heading="Pages to improve"
          subHeading={`${inr(s.plans.length)} pages, best gain first · ${s.included.size} selected · select a row for its changes`}
          columns={columns}
          data={s.plans}
          onRowClick={(plan) => setOpenKey(plan.item.pageKey)}
          actions={actions}
          rowFooter={renderRowActions}
          getRowId={(plan) => plan.item.pageKey}
          pageSizeOptions={[25, 50, 100]}
        />
      )}

      {/* The drawer is always dark and outside the new-UI tokens: classic parts. */}
      <SiteUiContext.Provider value="classic">
        <SidebarDialog
          open={Boolean(openPlan)}
          onClose={() => setOpenKey(null)}
          title={openPlan?.item.title || "Changes"}
          description={
            openPlan
              ? `Score ${openPlan.current} → ${openPlan.projected}${openPlan.gain > 0 ? ` (+${openPlan.gain})` : ""}`
              : undefined
          }
          widthStorageKey="aquacrm:autopilot-plan-width"
        >
          {openPlan && <PlanDetail plan={openPlan} />}
        </SidebarDialog>
      </SiteUiContext.Provider>
    </>
  );
}
