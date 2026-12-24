import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  Play,
  RefreshCw,
  Repeat,
  RotateCcw,
  Sparkles,
  Wand2,
  XCircle,
} from "lucide-react";
import TabInnerContent from "../Layout/tabInnerlayout";
import { useImageStudio, useNow } from "./useImageStudio";
import {
  LiquidBadge,
  LiquidButton,
  LiquidCombobox,
  LiquidInput,
  LiquidPanel,
  LiquidTextarea,
  SidebarRequestBanner,
} from "../ui/liquid";
import {
  formatDateTime,
  statusTone,
  type StatusTone,
} from "../../utils/contentBoard";
import { usd } from "../../utils/imageGeneration";
import {
  MAX_NOTE,
  MAX_TOPIC,
  MOTION_LABELS,
  compositionLabel,
  type StudioDirection,
  type StudioVisualCheck,
  STUDIO_STEPS,
  studioActivity,
  studioErrorText,
  studioStatusLabel,
  type RequeueMode,
  type StudioJob,
} from "../../utils/imageStudio";
import ContentJobDrawer from "../modular/content/ContentJobDrawer";
import CampaignBoard from "../modular/social/CampaignBoard";
import ContentViewSwitch, {
  type ContentViewId,
} from "../modular/content/ContentViewSwitch";
import JobConfirmDialog from "../modular/jobs/JobConfirmDialog";

// Blog Automation → Image studio. "Generate" queues one Instagram post:
// Claude writes the concept, OpenAI GPT Image makes the photo from that same
// scene, the real Aquakart logo goes on top, and the post waits in Social
// Posts for approval (never published from here). The queue below shows
// every studio post with Retry, Cancel, Run now and Requeue (same concept =
// new picture only; new concept = Claude and a new picture). Each new post
// is one paid picture inside the image budget.

const TIME_ZONE = "Asia/Kolkata";

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-white/80",
  working: "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200",
  done: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200",
  warning:
    "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200",
  error: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200",
};

export function ToneIcon({ tone }: { tone: StatusTone }) {
  const props = { className: "h-3.5 w-3.5", "aria-hidden": true } as const;
  if (tone === "done") return <CheckCircle2 {...props} />;
  if (tone === "error") return <XCircle {...props} />;
  if (tone === "warning") return <AlertTriangle {...props} />;
  if (tone === "working")
    return <Loader2 {...props} className="h-3.5 w-3.5 animate-spin" />;
  return <Clock {...props} />;
}

export default function ImageStudioTab({
  onViewChange,
}: {
  onViewChange?: (view: ContentViewId) => void;
} = {}) {
  const navigate = useNavigate();
  const {
    manage,
    list,
    state,
    error,
    status,
    estimate,
    source,
    setSource,
    form,
    setForm,
    blogText,
    setBlogText,
    blogs,
    blogsError,
    loadBlogs,
    blogOptions,
    fieldErrors,
    sending,
    pending,
    setPending,
    busy,
    detailKey,
    setDetailKey,
    reviewId,
    setReviewId,
    reviewHandled,
    budget,
    notReady,
    outOfToday,
    load,
    startGenerate,
    action,
    confirmText,
    confirmPending,
  } = useImageStudio();

  return (
    <TabInnerContent
      title="Image studio"
      description="Press Generate with a topic or a blog: Claude writes the concept, GPT Image makes the photo from the same scene, the real Aquakart logo goes on top, and the post waits in Social Posts for approval."
    >
      <div className="mx-auto max-w-5xl min-w-0">
        {onViewChange && (
          <ContentViewSwitch view="studio" onChange={onViewChange} />
        )}

        {status && (
          <LiquidPanel className="mb-4 p-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <LiquidBadge
                className={
                  status.ready ? TONE_CLASSES.done : TONE_CLASSES.warning
                }
              >
                {status.ready ? "GPT Image ready" : "GPT Image not ready"}
              </LiquidBadge>
              <span className="text-neutral-700 dark:text-white/75">
                {status.modelLabel || status.model}
                {estimate !== null
                  ? ` · about ${usd(estimate, 3)} a picture`
                  : ""}
              </span>
              {budget && (
                <span className="text-neutral-700 dark:text-white/75">
                  · {usd(budget.remainingUsd)} left of {usd(budget.capUsd)} ·{" "}
                  {budget.usedToday} of {budget.dailyLimit} today
                </span>
              )}
            </div>
            {notReady && status.problems.length > 0 && (
              <ul className="mt-2 list-disc pl-5 text-sm text-amber-800 dark:text-amber-200">
                {status.problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            )}
            {notReady && onViewChange && (
              <div className="mt-2">
                <LiquidButton
                  type="button"
                  onClick={() => onViewChange("settings")}
                >
                  Open Settings
                </LiquidButton>
              </div>
            )}
          </LiquidPanel>
        )}

        {manage && (
          <LiquidPanel className="mb-6 p-4">
            <h3 className="mb-3 flex items-center gap-2 text-lg font-bold text-neutral-950 dark:text-white">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
              New post
            </h3>
            <div
              className="mb-3 flex flex-wrap gap-2"
              role="group"
              aria-label="What the post is about"
            >
              <LiquidButton
                type="button"
                variant={source === "topic" ? "primary" : "soft"}
                aria-pressed={source === "topic"}
                onClick={() => setSource("topic")}
              >
                A topic
              </LiquidButton>
              <LiquidButton
                type="button"
                variant={source === "blog" ? "primary" : "soft"}
                aria-pressed={source === "blog"}
                onClick={() => {
                  setSource("blog");
                  void loadBlogs();
                }}
              >
                From a blog
              </LiquidButton>
            </div>

            {source === "topic" ? (
              <LiquidInput
                label="Topic"
                placeholder="e.g. Hard water stains on taps and how a softener helps"
                value={form.topic}
                maxLength={MAX_TOPIC}
                onChange={(event) =>
                  setForm((f) => ({ ...f, topic: event.target.value }))
                }
                aria-invalid={Boolean(fieldErrors.topic)}
              />
            ) : (
              <>
                <LiquidCombobox
                  label="Blog"
                  placeholder={
                    blogs ? "Type to search blogs" : "Loading blogs…"
                  }
                  value={blogText}
                  onValueChange={(text) => {
                    setBlogText(text);
                    if (form.blogId) setForm((f) => ({ ...f, blogId: "" }));
                  }}
                  options={blogOptions}
                  selectedValue={form.blogId}
                  onPick={(option) => {
                    setBlogText(option.label);
                    setForm((f) => ({ ...f, blogId: option.value }));
                  }}
                  emptyText={blogs ? "No blog matches" : "Loading blogs…"}
                  invalid={Boolean(fieldErrors.topic)}
                />
                {blogsError && (
                  <p className="mt-1 text-xs text-rose-600 dark:text-rose-300">
                    {blogsError}
                  </p>
                )}
              </>
            )}
            {fieldErrors.topic && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-300">
                {source === "blog" && !form.blogId
                  ? "Pick a blog from the list"
                  : fieldErrors.topic}
              </p>
            )}

            <LiquidTextarea
              label="Note for Claude (optional)"
              placeholder="e.g. a family in the kitchen, morning light, show a wall-mounted RO purifier"
              wrapperClassName="mt-3"
              rows={2}
              maxLength={MAX_NOTE}
              value={form.note}
              onChange={(event) =>
                setForm((f) => ({ ...f, note: event.target.value }))
              }
            />
            {fieldErrors.note && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-300">
                {fieldErrors.note}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <LiquidButton
                type="button"
                variant="primary"
                onClick={startGenerate}
                requestState={sending ? "loading" : "idle"}
                loadingLabel="Queueing…"
                disabled={sending || notReady || outOfToday}
              >
                <Wand2 className="h-4 w-4" aria-hidden="true" />
                Generate
              </LiquidButton>
              <span className="text-xs text-neutral-600 dark:text-white/60">
                {outOfToday
                  ? "Today's picture limit is used up."
                  : "Square 1000×1000 post. Nothing is published until someone approves it in Social Posts."}
              </span>
            </div>
          </LiquidPanel>
        )}

        <CampaignBoard openPostId={reviewId} onOpenHandled={reviewHandled} />

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-neutral-950 dark:text-white">
            Queue
          </h3>
          <div className="flex flex-wrap gap-2">
            <LiquidButton
              type="button"
              onClick={() => navigate("/dashboard?tab=social-posts")}
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              Open Social Posts
            </LiquidButton>
            <LiquidButton
              type="button"
              onClick={() => void load()}
              requestState={state === "loading" ? "loading" : "idle"}
              loadingLabel="Loading…"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </LiquidButton>
          </div>
        </div>

        <SidebarRequestBanner
          state={state === "error" ? "error" : "idle"}
          message={error}
          title="Couldn't load the studio queue"
        />

        {!list && state === "loading" && (
          <div
            className="grid gap-4"
            aria-busy="true"
            aria-label="Loading the queue"
          >
            {[0, 1].map((i) => (
              <LiquidPanel key={i} className="space-y-3 p-4">
                <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-white/10" />
                <div className="h-1.5 w-full animate-pulse rounded-full bg-slate-200 dark:bg-white/10" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-white/10" />
              </LiquidPanel>
            ))}
          </div>
        )}
        {list && list.jobs.length === 0 && (
          <LiquidPanel className="p-4 text-sm text-neutral-600 dark:text-white/60">
            Nothing generated yet.
          </LiquidPanel>
        )}
        <div className="grid gap-4">
          {list?.jobs.map((job) => (
            <StudioCard
              key={job.id}
              job={job}
              canManage={manage}
              busy={busy === job.key}
              onRetry={() => void action(job, "retry")}
              onRunNow={() => void action(job, "run-now")}
              onCancel={() => setPending({ type: "cancel", job })}
              onRequeue={(mode) => setPending({ type: "requeue", job, mode })}
              onDetails={() => setDetailKey(job.key)}
              onOpenPosts={() =>
                job.socialPostId && setReviewId(job.socialPostId)
              }
            />
          ))}
        </div>
      </div>

      <ContentJobDrawer
        jobKey={detailKey}
        timeZone={TIME_ZONE}
        onClose={() => setDetailKey(null)}
      />
      <JobConfirmDialog
        open={pending !== null}
        title={
          pending?.type === "cancel"
            ? "Cancel this post?"
            : pending?.type === "requeue"
              ? pending.mode === "same_concept"
                ? "New photo, same concept?"
                : "New concept and photo?"
              : "Generate this post?"
        }
        message={confirmText()}
        confirmLabel={
          pending?.type === "cancel"
            ? "Cancel post"
            : pending?.type === "requeue"
              ? "Requeue"
              : "Generate"
        }
        tone={pending?.type === "cancel" ? "danger" : "warning"}
        onConfirm={confirmPending}
        onCancel={() => setPending(null)}
      />
    </TabInnerContent>
  );
}

function StudioSteps({ job }: { job: StudioJob }) {
  const failed = job.status.startsWith("failed:") || job.status === "missed";
  return (
    <ol className="mt-3 grid grid-cols-6 gap-1" aria-label="Steps">
      {STUDIO_STEPS.map((label, index) => {
        const done = index <= job.progress;
        const current = index === job.progress + 1 && job.active;
        const broken = failed && index === job.progress + 1;
        return (
          <li key={label} className="min-w-0">
            <div
              className={`h-1.5 rounded-full ${
                broken
                  ? "bg-rose-500"
                  : done
                    ? "bg-emerald-500"
                    : current
                      ? "bg-sky-400"
                      : "bg-slate-200 dark:bg-white/10"
              }`}
            />
            <span className="mt-1 block truncate text-[11px] text-neutral-600 dark:text-white/60">
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function Thumb({ url, label }: { url: string; label: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="block overflow-hidden rounded-xl border border-slate-200 dark:border-white/10"
      title={`Open the ${label.toLowerCase()}`}
    >
      <img
        src={url}
        alt={label}
        className="aspect-square w-full object-cover"
        loading="lazy"
      />
      <span className="block px-2 py-1 text-[11px] text-neutral-600 dark:text-white/60">
        {label}
      </span>
    </a>
  );
}

export function PhotoPlaceholder({ label }: { label: string }) {
  return (
    <div
      className="block overflow-hidden rounded-xl border border-dashed border-slate-300 dark:border-white/15"
      aria-hidden="true"
    >
      <div className="flex aspect-square w-full animate-pulse items-center justify-center bg-slate-100 dark:bg-white/5">
        <Camera className="h-6 w-6 text-slate-400 dark:text-white/30" />
      </div>
      <span className="block px-2 py-1 text-[11px] text-neutral-500 dark:text-white/50">
        {label}
      </span>
    </div>
  );
}

const label = "text-xs text-neutral-500 dark:text-white/50";

/** Claude's creative direction for a v2 concept: style, message, why there is
 *  (or isn't) a person, the close-up and the Reel motion. */
export function DirectionSummary({
  direction,
  references,
}: {
  direction: StudioDirection;
  references: string[];
}) {
  const style = compositionLabel(direction.composition);
  return (
    <div className="space-y-1 text-neutral-700 dark:text-white/75">
      {style && (
        <p>
          <span className={label}>Style: </span>
          <LiquidBadge className="bg-cyan-100 text-cyan-900 dark:bg-cyan-500/20 dark:text-cyan-100">
            {style}
          </LiquidBadge>
          {direction.compositionReason && (
            <span> {direction.compositionReason}</span>
          )}
        </p>
      )}
      {direction.message && (
        <p>
          <span className={label}>Message: </span>
          {direction.message}
        </p>
      )}
      <p>
        <span className={label}>People: </span>
        {direction.peopleNeeded ? "Yes" : "None"}
        {direction.peopleReason ? ` (${direction.peopleReason})` : ""}
      </p>
      {direction.detail && (
        <p>
          <span className={label}>Close-up: </span>
          {direction.detail.subject}
          {direction.detail.why ? ` (${direction.detail.why})` : ""}
        </p>
      )}
      {direction.motion && (
        <p>
          <span className={label}>Reel motion: </span>
          {MOTION_LABELS[direction.motion] || direction.motion}
          {direction.motion !== "still" ? " (title and logo stay still)" : ""}
        </p>
      )}
      {references.length > 0 && (
        <p>
          <span className={label}>Real catalogue photo used: </span>
          {references.join(", ")}
        </p>
      )}
    </div>
  );
}

/** The check Claude made of the GPT photo, and any photos it turned down. */
export function VisualCheckLine({ check }: { check: StudioVisualCheck }) {
  const [open, setOpen] = useState(false);
  const status = check.skipped
    ? {
        text: "Picture check off",
        tone: "bg-slate-100 text-slate-800 dark:bg-white/10 dark:text-white/80",
      }
    : check.passed
      ? {
          text: "Picture check passed",
          tone: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200",
        }
      : {
          text: "Picture check failed",
          tone: "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200",
        };
  const extra = check.warnings.length + check.rejected.length;
  return (
    <div className="space-y-1 text-xs text-neutral-700 dark:text-white/75">
      <div className="flex flex-wrap items-center gap-2">
        <LiquidBadge className={status.tone}>
          {status.text}
          {check.score !== null ? ` · ${check.score}/10` : ""}
        </LiquidBadge>
        {check.rejected.length > 0 && (
          <span>
            {check.rejected.length} earlier picture
            {check.rejected.length === 1 ? " was" : "s were"} turned down
          </span>
        )}
        {extra > 0 && (
          <LiquidButton
            type="button"
            variant="ghost"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
          >
            {open ? "Hide check details" : "Check details"}
          </LiquidButton>
        )}
      </div>
      {check.summary && <p>{check.summary}</p>}
      {open && (
        <ul className="list-disc space-y-1 pl-5">
          {check.warnings.map((w) => (
            <li key={w} className="text-amber-800 dark:text-amber-200">
              {w}
            </li>
          ))}
          {check.rejected.map((r, i) => (
            <li key={r.url || i}>
              Turned down
              {r.score !== null ? ` (${r.score}/10)` : ""}:{" "}
              {r.failures.join(", ") || "no reason given"}
              {r.url && (
                <>
                  {" · "}
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    see picture
                  </a>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function StudioCard({
  job,
  canManage,
  busy,
  onRetry,
  onRunNow,
  onCancel,
  onRequeue,
  onDetails,
  onOpenPosts,
}: {
  job: StudioJob;
  canManage: boolean;
  busy: boolean;
  onRetry: () => void;
  onRunNow: () => void;
  onCancel: () => void;
  onRequeue: (mode: RequeueMode) => void;
  onDetails: () => void;
  onOpenPosts: () => void;
}) {
  const tone = job.status === "skipped" ? "neutral" : statusTone(job);
  const [showCaption, setShowCaption] = useState(false);
  const concept = job.concept;
  const now = useNow(job.active);
  const activity = studioActivity(job, now);
  const failure = studioErrorText(job.lastError);
  const failed = job.status.startsWith("failed:");
  return (
    <LiquidPanel className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words text-base font-bold text-neutral-950 dark:text-white">
            {job.studioTopic || job.blogTitle || "Studio post"}
          </h3>
          <p className="text-xs text-neutral-600 dark:text-white/60">
            {formatDateTime(job.createdAt, TIME_ZONE)}
            {job.requestedBy ? ` · by ${job.requestedBy}` : ""}
            {job.blogTitle && job.studioTopic !== job.blogTitle
              ? ` · blog: ${job.blogTitle}`
              : ""}
            {job.fromJob
              ? job.sameConcept
                ? " · requeued, same concept"
                : " · requeued, new concept"
              : ""}
          </p>
        </div>
        <LiquidBadge
          className={`inline-flex items-center gap-1 ${TONE_CLASSES[tone]}`}
        >
          <ToneIcon tone={tone} />
          {activity
            ? activity.waiting
              ? "Waiting"
              : "Working…"
            : studioStatusLabel(job)}
        </LiquidBadge>
      </div>

      <StudioSteps job={job} />

      {activity && (
        <div
          role="status"
          aria-live="polite"
          className="mt-3 flex items-start gap-2 rounded-xl bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-500/10 dark:text-sky-100"
        >
          {activity.waiting ? (
            <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Loader2
              className="mt-0.5 h-4 w-4 shrink-0 animate-spin"
              aria-hidden="true"
            />
          )}
          <div className="min-w-0">
            <p className="font-semibold">{activity.text}</p>
            {activity.detail && (
              <p className="text-xs opacity-80">{activity.detail}</p>
            )}
          </div>
        </div>
      )}

      {failure && (
        <div
          className={`mt-3 rounded-xl p-3 text-sm ${
            failed
              ? "bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-200"
              : "bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-100"
          }`}
        >
          <p className="flex items-start gap-2">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>
              <span className="font-semibold">
                {failed ? "Stopped" : "Problem"}
                {failure.step ? ` at ${failure.step}` : ""}:
              </span>{" "}
              {failure.message}
              {failed
                ? canManage && job.actions.retry
                  ? " Press Retry or New concept."
                  : ""
                : job.active
                  ? " It tries again by itself."
                  : ""}
            </span>
          </p>
          {failure.technical && (
            <details className="mt-1 pl-6 text-xs opacity-80">
              <summary className="cursor-pointer">Technical details</summary>
              <p className="mt-1 break-words">{failure.technical}</p>
            </details>
          )}
        </div>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
        <div className="min-w-0 space-y-2 text-sm">
          {job.note && (
            <p className="text-neutral-700 dark:text-white/75">
              <span className="text-xs text-neutral-500 dark:text-white/50">
                Note:{" "}
              </span>
              {job.note}
            </p>
          )}
          {concept ? (
            <>
              <div>
                {concept.eyebrow && (
                  <p className="text-xs uppercase text-neutral-500 dark:text-white/50">
                    {concept.eyebrow}
                  </p>
                )}
                <p className="font-semibold text-neutral-950 dark:text-white">
                  {concept.headline}
                </p>
                {concept.subline && (
                  <p className="text-neutral-700 dark:text-white/75">
                    {concept.subline}
                  </p>
                )}
              </div>
              {concept.subjects.length > 0 && (
                <div className="text-neutral-700 dark:text-white/75">
                  <span className="text-xs text-neutral-500 dark:text-white/50">
                    Must show:{" "}
                  </span>
                  <span className="inline-flex flex-wrap gap-1 align-middle">
                    {concept.subjects.map((subject) => (
                      <span key={subject.name} title={subject.look}>
                        <LiquidBadge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
                          {subject.name}
                        </LiquidBadge>
                      </span>
                    ))}
                  </span>
                </div>
              )}
              {concept.people && (
                <p className="text-neutral-700 dark:text-white/75">
                  <span className="text-xs text-neutral-500 dark:text-white/50">
                    People:{" "}
                  </span>
                  {concept.people}
                </p>
              )}
              {concept.direction && (
                <DirectionSummary
                  direction={concept.direction}
                  references={job.catalogueReferences}
                />
              )}
              {concept.scene && (
                <p className="text-neutral-700 dark:text-white/75">
                  <span className="text-xs text-neutral-500 dark:text-white/50">
                    Scene for GPT Image:{" "}
                  </span>
                  {concept.scene}
                </p>
              )}
              {concept.caption && (
                <div>
                  <LiquidButton
                    type="button"
                    variant="ghost"
                    onClick={() => setShowCaption((v) => !v)}
                  >
                    {showCaption ? "Hide caption" : "Show caption"}
                  </LiquidButton>
                  {showCaption && (
                    <p className="mt-1 whitespace-pre-line break-words text-neutral-800 dark:text-white/80">
                      {concept.caption}
                    </p>
                  )}
                </div>
              )}
            </>
          ) : job.active ? (
            <div className="space-y-2" aria-hidden="true">
              <div className="h-3 w-1/4 animate-pulse rounded bg-slate-200 dark:bg-white/10" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-white/10" />
              <div className="h-3 w-5/6 animate-pulse rounded bg-slate-200 dark:bg-white/10" />
            </div>
          ) : (
            <p className="text-neutral-600 dark:text-white/60">
              No concept was written.
            </p>
          )}
          {job.visualCheck && <VisualCheckLine check={job.visualCheck} />}
          {(job.imageModel || job.costUsd !== null) && (
            <p className="text-xs text-neutral-600 dark:text-white/60">
              {job.imageModel || "GPT Image"}
              {job.costUsd !== null ? ` · ${usd(job.costUsd, 3)}` : ""}
            </p>
          )}
        </div>
        {(job.photoUrl || job.finalUrl || job.active) && (
          <div className="grid w-full grid-cols-2 gap-2 sm:w-72">
            {job.photoUrl ? (
              <Thumb url={job.photoUrl} label="GPT photo" />
            ) : (
              job.active && <PhotoPlaceholder label="GPT photo (coming)" />
            )}
            {job.finalUrl ? (
              <Thumb url={job.finalUrl} label="Post with logo" />
            ) : (
              job.active && <PhotoPlaceholder label="Post with logo (coming)" />
            )}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {job.socialPostId && (
          <LiquidButton type="button" variant="primary" onClick={onOpenPosts}>
            <Camera className="h-4 w-4" aria-hidden="true" />
            Review
          </LiquidButton>
        )}
        <LiquidButton type="button" onClick={onDetails}>
          <FileText className="h-4 w-4" aria-hidden="true" />
          Details
        </LiquidButton>
        {canManage && job.actions.retry && (
          <LiquidButton
            type="button"
            variant="primary"
            onClick={onRetry}
            requestState={busy ? "loading" : "idle"}
            loadingLabel="Starting…"
            disabled={busy}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {job.status === "skipped" ? "Resume" : "Retry"}
          </LiquidButton>
        )}
        {canManage && job.actions.runNow && (
          <LiquidButton
            type="button"
            onClick={onRunNow}
            requestState={busy ? "loading" : "idle"}
            loadingLabel="Starting…"
            disabled={busy}
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            Run now
          </LiquidButton>
        )}
        {canManage && job.actions.sameConcept && (
          <LiquidButton
            type="button"
            onClick={() => onRequeue("same_concept")}
            disabled={busy}
          >
            <Repeat className="h-4 w-4" aria-hidden="true" />
            New photo, same concept
          </LiquidButton>
        )}
        {canManage && job.actions.requeue && (
          <LiquidButton
            type="button"
            onClick={() => onRequeue("new_concept")}
            disabled={busy}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            New concept
          </LiquidButton>
        )}
        {canManage && job.actions.cancel && (
          <LiquidButton
            type="button"
            variant="ghost"
            onClick={onCancel}
            disabled={busy}
          >
            <XCircle className="h-4 w-4" aria-hidden="true" />
            Cancel
          </LiquidButton>
        )}
      </div>
    </LiquidPanel>
  );
}
