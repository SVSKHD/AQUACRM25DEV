import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ExternalLink, Loader2, XCircle } from "lucide-react";
import SidebarDialog from "../../ui/SidebarDialog";
import {
  LiquidBadge,
  LiquidButton,
  LiquidPanel,
  SidebarRequestBanner,
} from "../../ui/liquid";
import { contentAutomationService } from "../../../services/contentAutomationService";
import { sanitizeHtml } from "../../../utils/sanitizeHtml";
import {
  formatDateTime,
  jobStatusLabel,
  statusLabel,
  type JobDetail,
} from "../../../utils/contentBoard";

// One content job in full, read-only: topic, the article as it will appear
// in the draft, the illustration and the branded banner, the checks, the
// draft link and every step it went through. Opened from a slot board card.

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-5">
      <h3 className="mb-2 text-sm font-bold text-neutral-950 dark:text-white">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="min-w-0">
      <dt className="text-xs text-neutral-500 dark:text-white/50">{label}</dt>
      <dd className="break-words text-sm text-neutral-900 dark:text-white/90">
        {value}
      </dd>
    </div>
  );
}

const joined = (items: string[]) => (items.length ? items.join(", ") : null);

export default function ContentJobDrawer({
  jobKey,
  timeZone,
  onClose,
}: {
  /** Job to show; null closes the drawer. */
  jobKey: string | null;
  timeZone: string;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<JobDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!jobKey) return;
    let active = true;
    setLoading(true);
    setError(null);
    setDetail(null);
    void contentAutomationService.getJob(jobKey).then((result) => {
      if (!active) return;
      setLoading(false);
      if (result.error || !result.data) {
        setError(
          result.status === 404 && result.code !== "JOB_NOT_FOUND"
            ? "Job details aren't available on the server yet."
            : result.error || "Couldn't load the job.",
        );
        return;
      }
      setDetail(result.data);
    });
    return () => {
      active = false;
    };
  }, [jobKey]);

  const html = useMemo(
    () => sanitizeHtml(detail?.article?.html || ""),
    [detail?.article?.html],
  );

  const article = detail?.article || null;
  const checks = detail?.checks || null;

  return (
    <SidebarDialog
      open={Boolean(jobKey)}
      onClose={onClose}
      title={detail?.title || detail?.topic || jobKey || "Job"}
      description={
        detail
          ? `${detail.kind === "buffer" ? "Spare post" : detail.kind === "banner" ? "Banner for an existing draft" : `Slot ${detail.slot}`} · ${jobStatusLabel(detail)}`
          : undefined
      }
      size="lg"
      widthStorageKey="aquacrm:content-job-width"
      footer={
        <>
          {detail?.draft?.adminUrl && (
            <LiquidButton
              type="button"
              onClick={() =>
                window.open(detail.draft!.adminUrl!, "_blank", "noreferrer")
              }
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              Open draft
            </LiquidButton>
          )}
          <LiquidButton type="button" variant="ghost" onClick={onClose}>
            Close
          </LiquidButton>
        </>
      }
    >
      <SidebarRequestBanner
        state={error ? "error" : "idle"}
        message={error}
        title="Couldn't load the job"
      />
      {loading && (
        <p className="inline-flex items-center gap-2 text-sm text-neutral-600 dark:text-white/60">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading the job…
        </p>
      )}

      {detail && (
        <>
          <Section title="Status">
            <dl className="grid gap-2 sm:grid-cols-2">
              <Field label="Now" value={statusLabel(detail.status)} />
              <Field
                label="Prepare from · draft by"
                value={`${formatDateTime(detail.prepareAt, timeZone)} · ${formatDateTime(detail.draftBy, timeZone)}`}
              />
              <Field
                label="Attempts on this step"
                value={
                  detail.attempts
                    ? `${detail.attempts} of ${detail.maxAttempts}`
                    : null
                }
              />
              <Field
                label="Last error"
                value={
                  detail.lastError
                    ? `${detail.lastError.stage || ""} ${detail.lastError.code || ""}: ${detail.lastError.message}`
                    : null
                }
              />
              <Field label="Spare post used" value={detail.filledBy} />
              <Field label="Fills slot" value={detail.fillsSlot} />
            </dl>
          </Section>

          {detail.plan && (
            <Section title="Topic">
              <dl className="grid gap-2 sm:grid-cols-2">
                <Field label="Topic" value={detail.plan.title} />
                <Field label="Keyword" value={detail.plan.keyword} />
                <Field label="Cluster" value={detail.plan.cluster} />
                <Field
                  label="Kept apart from"
                  value={joined(detail.plan.avoidTitles)}
                />
              </dl>
            </Section>
          )}

          {article && (
            <Section title="Article">
              <dl className="mb-3 grid gap-2 sm:grid-cols-2">
                <Field label="Title" value={article.title} />
                <Field label="Slug" value={article.slug} />
                <Field
                  label="Meta description"
                  value={article.shortDescription}
                />
                <Field label="Main keyword" value={article.primaryKeyword} />
                <Field label="Keywords" value={joined(article.keywords)} />
                <Field label="Key phrases" value={joined(article.keyphrases)} />
                <Field label="Tags" value={joined(article.tags)} />
                <Field
                  label="Words · model"
                  value={[
                    article.wordCount !== null
                      ? `${article.wordCount.toLocaleString("en-IN")} words`
                      : null,
                    article.model,
                    article.outputTokens !== null
                      ? `${article.inputTokens ?? "?"} in / ${article.outputTokens} out tokens`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                />
              </dl>
              <LiquidPanel className="max-h-[60vh] overflow-auto p-4">
                {html ? (
                  <div
                    className="rich-text-editor-content text-sm"
                    dangerouslySetInnerHTML={{ __html: html }}
                  />
                ) : (
                  <p className="text-sm text-neutral-500 dark:text-white/50">
                    No article text.
                  </p>
                )}
              </LiquidPanel>
            </Section>
          )}

          {(detail.image?.url || detail.banner?.url) && (
            <Section title="Images">
              <div className="grid gap-3 sm:grid-cols-2">
                {detail.banner?.url && (
                  <figure className="min-w-0">
                    <a
                      href={detail.banner.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <img
                        src={detail.banner.url}
                        alt="Branded banner"
                        className="aspect-video w-full rounded-xl border border-slate-200 object-cover dark:border-white/10"
                      />
                    </a>
                    <figcaption className="mt-1 text-xs text-neutral-600 dark:text-white/60">
                      Banner
                      {detail.banner.width
                        ? ` · ${detail.banner.width}×${detail.banner.height}`
                        : ""}
                      {detail.banner.bytes
                        ? ` · ${Math.round(detail.banner.bytes / 1024)} KB`
                        : ""}
                    </figcaption>
                  </figure>
                )}
                {detail.image?.url && (
                  <figure className="min-w-0">
                    <a href={detail.image.url} target="_blank" rel="noreferrer">
                      <img
                        src={detail.image.url}
                        alt="Illustration before branding"
                        className="aspect-square w-full rounded-xl border border-slate-200 object-contain dark:border-white/10"
                      />
                    </a>
                    <figcaption className="mt-1 text-xs text-neutral-600 dark:text-white/60">
                      Illustration · {detail.image.provider || "unknown"}
                      {detail.image.tried.length > 1
                        ? ` (tried ${detail.image.tried.join(", ")})`
                        : ""}
                    </figcaption>
                  </figure>
                )}
              </div>
            </Section>
          )}

          {checks && (
            <Section title="Checks before the draft">
              <ul className="space-y-1 text-sm">
                {checks.checks.map((check) => (
                  <li
                    key={check.id || check.detail}
                    className="flex items-start gap-2"
                  >
                    {check.ok ? (
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300"
                        aria-label="passed"
                      />
                    ) : (
                      <XCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-300"
                        aria-label="failed"
                      />
                    )}
                    <span className="min-w-0 break-words text-neutral-800 dark:text-white/85">
                      {check.detail}
                    </span>
                  </li>
                ))}
              </ul>
              {checks.warnings.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-xs text-amber-700 dark:text-amber-200">
                  {checks.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              )}
            </Section>
          )}

          {detail.draft && (
            <Section title="Draft">
              <dl className="grid gap-2 sm:grid-cols-2">
                <Field
                  label="Saved as"
                  value={
                    <LiquidBadge>
                      {detail.draft.status || "draft"} (not published)
                    </LiquidBadge>
                  }
                />
                <Field label="Slug" value={detail.draft.slug} />
              </dl>
              <p className="mt-2 text-xs text-neutral-600 dark:text-white/60">
                Review and publish it in Products → Blogs.
              </p>
            </Section>
          )}

          <Section title="History">
            <ol className="space-y-1 text-xs">
              {[...detail.history].reverse().map((entry, index) => (
                <li key={`${entry.at}-${index}`} className="flex gap-2">
                  <span className="shrink-0 tabular-nums text-neutral-500 dark:text-white/50">
                    {formatDateTime(entry.at, timeZone)}
                  </span>
                  <span className="min-w-0 break-words text-neutral-800 dark:text-white/80">
                    {statusLabel(entry.status)}
                    {entry.note ? ` — ${entry.note}` : ""}
                  </span>
                </li>
              ))}
            </ol>
          </Section>
        </>
      )}
    </SidebarDialog>
  );
}
