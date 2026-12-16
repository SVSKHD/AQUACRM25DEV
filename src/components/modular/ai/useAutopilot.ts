import { useEffect, useMemo, useRef, useState } from "react";
import { aiService, parseAIJsonReply } from "../../../services/aiService";
import {
  seoService,
  type SeoReadinessReport,
  type SeoRecord,
} from "../../../services/seoService";
import { useAIConfigured } from "../../../hooks/useAIConfigured";
import type { ReadinessChange } from "../../../hooks/useSiteData";
import { useToast } from "../../Toast";
import { fixPayload } from "../../../utils/seoFixes";
import {
  COPY_SYSTEM_INSTRUCTION,
  DEFAULT_OPTIONS,
  buildCopyPrompt,
  buildPagePlans,
  projectedSiteScore,
  withAICopy,
  type AICopy,
  type AutopilotOptions,
  type PagePlan,
} from "../../../utils/seoAutopilot";
import type { SiteAnalysis } from "../../../utils/siteAnalysis";

// The AI endpoint allows 30 requests/min per user; stay just under it.
export const AI_MIN_INTERVAL_MS = 2200;
const RATE_LIMIT_BACKOFF_MS = 30000;
const APPLY_CONCURRENCY = 2;

export type Scope = "all" | "top10" | "critical";
export type Draft = { copy: AICopy } | { error: string };

const sleep = (ms: number) =>
  new Promise((resolve) => window.setTimeout(resolve, ms));

export interface AutopilotViewProps {
  analysis: SiteAnalysis;
  readiness: SeoReadinessReport | null;
  records: SeoRecord[];
  change: ReadinessChange | null;
  onSeoRecordsSaved: (records: SeoRecord[]) => void;
}

/** Plans, AI drafting and apply for SEO Autopilot (classic and new UI). */
export function useAutopilot({
  analysis,
  readiness,
  records,
  onSeoRecordsSaved,
}: AutopilotViewProps) {
  const configured = useAIConfigured();
  const { showToast } = useToast();
  const [options, setOptions] = useState<AutopilotOptions>(DEFAULT_OPTIONS);
  const [scope, setScope] = useState<Scope>("all");
  const [excluded, setExcluded] = useState<Set<string>>(() => new Set());
  const [drafts, setDrafts] = useState<Map<string, Draft>>(() => new Map());
  const [expanded, setExpanded] = useState<string | null>(null);
  const [drafting, setDrafting] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [applying, setApplying] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [failures, setFailures] = useState<{ title: string; error: string }[]>(
    [],
  );
  const cancelRef = useRef(false);

  useEffect(
    () => () => {
      cancelRef.current = true;
    },
    [],
  );

  const aiEnabled = options.aiCopy && configured === true;
  const effectiveOptions = useMemo(
    () => ({ ...options, aiCopy: aiEnabled }),
    [options, aiEnabled],
  );

  const basePlans = useMemo(
    () =>
      readiness
        ? buildPagePlans(readiness.items, records, analysis, effectiveOptions)
        : [],
    [readiness, records, analysis, effectiveOptions],
  );
  const plans = useMemo(
    () =>
      basePlans.map((plan) => {
        const draft = drafts.get(plan.item.pageKey);
        return draft && "copy" in draft ? withAICopy(plan, draft.copy) : plan;
      }),
    [basePlans, drafts],
  );

  const inScope = useMemo(() => {
    const scoped =
      scope === "critical"
        ? plans.filter((plan) => plan.item.priority === "P0")
        : scope === "top10"
          ? plans.slice(0, 10)
          : plans;
    return new Set(scoped.map((plan) => plan.item.pageKey));
  }, [plans, scope]);
  const included = useMemo(
    () => new Set([...inScope].filter((pageKey) => !excluded.has(pageKey))),
    [inScope, excluded],
  );
  const includedPlans = plans.filter((plan) => included.has(plan.item.pageKey));
  const needsDraft = includedPlans.filter(
    (plan) => plan.weakCopy.length && !drafts.has(plan.item.pageKey),
  );
  const toApply = includedPlans.filter((plan) => plan.changes.length);

  const siteNow = readiness?.summary.overallScore ?? 0;
  const siteProjected = readiness
    ? projectedSiteScore(readiness.items, plans, included)
    : 0;
  const totalGain = includedPlans.reduce(
    (sum, plan) => sum + Math.max(0, plan.gain),
    0,
  );
  const manualCount = plans.reduce((sum, plan) => sum + plan.manual.length, 0);
  const busy = Boolean(drafting || applying);

  const toggle = (pageKey: string) =>
    setExcluded((current) => {
      const next = new Set(current);
      if (next.has(pageKey)) next.delete(pageKey);
      else next.add(pageKey);
      return next;
    });

  const draftCopy = async () => {
    const queue = needsDraft;
    if (!queue.length) return;
    cancelRef.current = false;
    setDrafting({ done: 0, total: queue.length });
    let lastRequest = 0;
    for (let index = 0; index < queue.length; index += 1) {
      if (cancelRef.current) break;
      const plan = queue[index];
      let result: Draft | null = null;
      for (let attempt = 0; attempt < 2 && !result; attempt += 1) {
        const wait = lastRequest + AI_MIN_INTERVAL_MS - Date.now();
        if (wait > 0) await sleep(wait);
        lastRequest = Date.now();
        const { data, error, status } = await aiService.generate({
          prompt: buildCopyPrompt(plan),
          systemInstruction: COPY_SYSTEM_INSTRUCTION,
          json: true,
          temperature: 0.4,
        });
        if (status === 429 && attempt === 0) {
          await sleep(RATE_LIMIT_BACKOFF_MS);
          continue;
        }
        const parsed = data
          ? parseAIJsonReply<{ title?: unknown; description?: unknown }>(
              data.reply,
            )
          : undefined;
        result =
          parsed && (parsed.title || parsed.description)
            ? {
                copy: {
                  title: String(parsed.title || ""),
                  description: String(parsed.description || ""),
                },
              }
            : { error: error || "The AI reply wasn't valid JSON" };
      }
      if (cancelRef.current) break;
      if (result) {
        const draft = result;
        setDrafts((current) => new Map(current).set(plan.item.pageKey, draft));
      }
      setDrafting({ done: index + 1, total: queue.length });
    }
    setDrafting(null);
    if (!cancelRef.current)
      showToast(
        `Drafted AI copy for ${queue.length} page${queue.length === 1 ? "" : "s"}. Review, then apply.`,
        "success",
      );
  };

  const apply = async () => {
    const queue = toApply;
    if (!queue.length) return;
    if (
      !window.confirm(
        `Apply SEO changes to ${queue.length} page${queue.length === 1 ? "" : "s"}? This updates the live SEO records.`,
      )
    )
      return;
    setFailures([]);
    setApplying({ done: 0, total: queue.length });
    const saved: SeoRecord[] = [];
    const failed: { title: string; error: string }[] = [];
    let next = 0;
    let done = 0;
    const worker = async () => {
      while (next < queue.length) {
        const plan: PagePlan = queue[next++];
        const body = fixPayload(
          plan.item,
          {
            target: plan.target,
            misKeyed: plan.misKeyed,
            changes: plan.changes,
            manual: plan.manual,
          },
          plan.changes,
        );
        const result = plan.target
          ? await seoService.patch(plan.target._id, body)
          : await seoService.create(body);
        if (result.data) saved.push(result.data);
        else
          failed.push({
            title: plan.item.title,
            error:
              result.status === 403
                ? "Missing seo.manage permission"
                : result.error || "Failed to save",
          });
        done += 1;
        setApplying({ done, total: queue.length });
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(APPLY_CONCURRENCY, queue.length) }, worker),
    );
    setApplying(null);
    setFailures(failed);
    // Drafts for applied pages are now part of their records.
    setDrafts((current) => {
      const remaining = new Map(current);
      queue.forEach((plan) => remaining.delete(plan.item.pageKey));
      return remaining;
    });
    onSeoRecordsSaved(saved);
    showToast(
      failed.length
        ? `Applied ${saved.length} pages, ${failed.length} failed. Re-scoring…`
        : `Applied ${saved.length} pages. Re-scoring…`,
      saved.length ? "success" : "error",
    );
  };

  return {
    configured,
    options,
    setOptions,
    scope,
    setScope,
    excluded,
    setExcluded,
    drafts,
    expanded,
    setExpanded,
    drafting,
    applying,
    failures,
    cancelRef,
    aiEnabled,
    plans,
    inScope,
    included,
    includedPlans,
    needsDraft,
    toApply,
    siteNow,
    siteProjected,
    totalGain,
    manualCount,
    busy,
    toggle,
    draftCopy,
    apply,
  };
}

/** Rough minutes the AI drafting takes (one request every 2.2 s). */
export const draftMinutes = (count: number) =>
  Math.max(1, Math.ceil((count * AI_MIN_INTERVAL_MS) / 60000));
