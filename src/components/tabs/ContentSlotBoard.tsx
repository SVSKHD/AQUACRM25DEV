import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Camera,
  ImagePlus,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  SkipForward,
  XCircle,
} from "lucide-react";
import TabInnerContent from "../Layout/tabInnerlayout";
import {
  LiquidBadge,
  LiquidButton,
  LiquidInput,
  LiquidPanel,
  SidebarRequestBanner,
  type RequestState,
} from "../ui/liquid";
import { useToast } from "../Toast";
import { useSettingsAccess } from "../../hooks/useSettingsAccess";
import {
  contentAutomationService,
  type JobActionName,
} from "../../services/contentAutomationService";
import {
  ACTION_ERRORS,
  STEP_LABELS,
  describeJob,
  formatDateTime,
  formatTime,
  isDue,
  jobActions,
  jobStatusLabel,
  statusTone,
  type BoardJob,
  type SlotBoard,
  type StatusTone,
} from "../../utils/contentBoard";
import { focusLabelFor } from "../../utils/topicMix";
import ContentHealthPanel from "../modular/content/ContentHealthPanel";
import ContentJobDrawer from "../modular/content/ContentJobDrawer";
import ContentViewSwitch, {
  type ContentViewId,
} from "../modular/content/ContentViewSwitch";
import JobConfirmDialog from "../modular/jobs/JobConfirmDialog";
import BannerRequestDrawer from "../modular/content/BannerRequestDrawer";

// Content Automation → Slot board: the blog pipeline for one day (default
// today): each slot's step, retries, errors, banner and the draft once
// saved, plus the spare (buffer) posts and the health/watchdog panel.
// Refreshes every 30 s while the page is visible. With settings.manage,
// staff can retry, skip or start a job now and open its full detail; no
// action ever publishes a blog.

const REFRESH_MS = 30 * 1000;

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-white/80",
  working: "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200",
  done: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200",
  warning:
    "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200",
  error: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200",
};

function ToneIcon({ tone }: { tone: StatusTone }) {
  const props = { className: "h-3.5 w-3.5", "aria-hidden": true } as const;
  if (tone === "done") return <CheckCircle2 {...props} />;
  if (tone === "error") return <XCircle {...props} />;
  if (tone === "warning") return <AlertTriangle {...props} />;
  if (tone === "working")
    return <Loader2 {...props} className="h-3.5 w-3.5 animate-spin" />;
  return <Clock {...props} />;
}

function StepBar({ job }: { job: BoardJob }) {
  const failed = job.status.startsWith("failed:") || job.status === "missed";
  // Blue "in progress" only once the job's prepare time has come.
  const working = job.active && isDue(job);
  return (
    <ol className="mt-3 grid grid-cols-6 gap-1" aria-label="Pipeline steps">
      {STEP_LABELS.map((label, index) => {
        const done = index <= job.progress;
        const current = index === job.progress + 1 && working;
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

type PendingAction = { job: BoardJob; action: JobActionName } | null;

function JobCard({
  job,
  timeZone,
  canManage,
  busy,
  onAction,
  onDetails,
  focusLabel = null,
}: {
  job: BoardJob;
  /** Product focus from the topic mix (planned or picked), if any. */
  focusLabel?: string | null;
  timeZone: string;
  canManage: boolean;
  /** The action running on this job, if any. */
  busy: JobActionName | null;
  onAction: (job: BoardJob, action: JobActionName) => void;
  onDetails: (job: BoardJob) => void;
}) {
  const tone = statusTone(job);
  const [showHistory, setShowHistory] = useState(false);
  const can = jobActions(job);
  const navigate = useNavigate();
  return (
    <LiquidPanel className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-bold capitalize text-neutral-950 dark:text-white">
            {job.kind === "buffer"
              ? `Spare post ${job.key}`
              : job.kind === "banner"
                ? "Banner"
                : job.kind === "social"
                  ? job.festival
                    ? `Festival greeting · ${job.festival} (${job.date || ""})`
                    : `Instagram · ${(job.slot || "").replace(/^ig-/, "")}`
                  : job.slot}
          </h3>
          {focusLabel && (
            <p className="mt-0.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
              {job.focus ? "Focus" : "Planned focus"}: {focusLabel}
            </p>
          )}
          {job.kind === "slot" && (
            <p className="text-xs text-neutral-600 dark:text-white/60">
              Starts {formatTime(job.prepareAt, timeZone)} · draft by{" "}
              {formatTime(job.draftBy, timeZone)}
            </p>
          )}
        </div>
        <LiquidBadge
          className={`inline-flex items-center gap-1 ${TONE_CLASSES[tone]}`}
        >
          <ToneIcon tone={tone} />
          {job.running ? "Working…" : jobStatusLabel(job)}
        </LiquidBadge>
      </div>

      <StepBar job={job} />

      <p className="mt-3 text-sm text-neutral-700 dark:text-white/75">
        {describeJob(job, timeZone)}
      </p>

      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
        <dl className="min-w-0 space-y-1 text-sm">
          {job.title || job.topic ? (
            <div>
              <dt className="text-xs text-neutral-500 dark:text-white/50">
                {job.title ? "Title" : "Topic"}
              </dt>
              <dd className="break-words font-semibold text-neutral-900 dark:text-white">
                {job.title || job.topic}
              </dd>
            </div>
          ) : null}
          {job.wordCount !== null && (
            <div className="text-xs text-neutral-600 dark:text-white/60">
              {job.wordCount.toLocaleString("en-IN")} words
              {job.imageProvider ? ` · image: ${job.imageProvider}` : ""}
              {job.attempts > 0
                ? ` · attempt ${job.attempts} of ${job.maxAttempts}`
                : ""}
            </div>
          )}
          {job.lastError && !job.status.startsWith("failed:") && (
            <div className="text-xs text-amber-700 dark:text-amber-200">
              Last error ({job.lastError.stage}): {job.lastError.code}
            </div>
          )}
          {job.warnings.length > 0 && (
            <ul className="list-disc pl-4 text-xs text-neutral-600 dark:text-white/60">
              {job.warnings.slice(0, 3).map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          )}
        </dl>
        {(job.bannerUrl || job.rawImageUrl) && (
          <a
            href={job.bannerUrl || job.rawImageUrl || undefined}
            target="_blank"
            rel="noreferrer"
            className="block w-full overflow-hidden rounded-xl border border-slate-200 sm:w-48 dark:border-white/10"
            title={job.bannerUrl ? "Open the banner" : "Open the illustration"}
          >
            <img
              src={job.bannerUrl || job.rawImageUrl || undefined}
              alt={
                job.bannerUrl
                  ? "Banner for this post"
                  : "Illustration for this post"
              }
              className="aspect-video w-full object-cover"
              loading="lazy"
            />
          </a>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {job.kind === "social" && job.socialPostId && (
          <LiquidButton
            type="button"
            onClick={() => navigate("/dashboard?tab=social-posts")}
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            Open in Social Posts
          </LiquidButton>
        )}
        {job.kind !== "social" && job.blogId && job.adminUrl && (
          <LiquidButton
            type="button"
            onClick={() => window.open(job.adminUrl!, "_blank", "noreferrer")}
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Open draft
          </LiquidButton>
        )}
        {job.kind !== "social" && job.blogId && !job.adminUrl && (
          <span className="text-xs text-neutral-600 dark:text-white/60">
            Draft saved in Products → Blogs{job.slug ? ` (${job.slug})` : ""}.
          </span>
        )}
        <LiquidButton type="button" onClick={() => onDetails(job)}>
          <FileText className="h-4 w-4" aria-hidden="true" />
          Details
        </LiquidButton>
        {canManage && can.retry && (
          <LiquidButton
            type="button"
            variant="primary"
            onClick={() => onAction(job, "retry")}
            requestState={busy === "retry" ? "loading" : "idle"}
            loadingLabel="Starting…"
            disabled={busy !== null}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {job.status === "skipped" ? "Resume" : "Retry"}
          </LiquidButton>
        )}
        {canManage && can.runNow && (
          <LiquidButton
            type="button"
            onClick={() => onAction(job, "run-now")}
            requestState={busy === "run-now" ? "loading" : "idle"}
            loadingLabel="Starting…"
            disabled={busy !== null}
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            Run now
          </LiquidButton>
        )}
        {canManage && can.skip && (
          <LiquidButton
            type="button"
            variant="ghost"
            onClick={() => onAction(job, "skip")}
            requestState={busy === "skip" ? "loading" : "idle"}
            loadingLabel="Skipping…"
            disabled={busy !== null}
          >
            <SkipForward className="h-4 w-4" aria-hidden="true" />
            Skip
          </LiquidButton>
        )}
        {job.history.length > 0 && (
          <LiquidButton
            type="button"
            variant="ghost"
            onClick={() => setShowHistory((v) => !v)}
          >
            {showHistory ? "Hide history" : "History"}
          </LiquidButton>
        )}
      </div>

      {showHistory && (
        <ol className="mt-3 space-y-1 border-t border-slate-200 pt-3 text-xs dark:border-white/10">
          {job.history.map((entry, index) => (
            <li key={`${entry.at}-${index}`} className="flex gap-2">
              <span className="shrink-0 tabular-nums text-neutral-500 dark:text-white/50">
                {formatDateTime(entry.at, timeZone)}
              </span>
              <span className="min-w-0 break-words text-neutral-800 dark:text-white/80">
                {jobStatusLabel({ kind: job.kind, status: entry.status })}
                {entry.note ? ` — ${entry.note}` : ""}
              </span>
            </li>
          ))}
        </ol>
      )}
    </LiquidPanel>
  );
}

const ACTION_DONE: Record<JobActionName, string> = {
  retry: "Queued again. The blog job has been started.",
  "run-now": "Started. The card updates as it works.",
  skip: "Slot skipped. Resume brings it back.",
};

export default function ContentSlotBoard({
  onViewChange,
}: {
  /** Shows the Slot board | Settings switch at the top. */
  onViewChange?: (view: ContentViewId) => void;
} = {}) {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { canManage } = useSettingsAccess();
  const [date, setDate] = useState("");
  const [board, setBoard] = useState<SlotBoard | null>(null);
  const [state, setState] = useState<RequestState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const [bannersOpen, setBannersOpen] = useState(false);
  const [confirm, setConfirm] = useState<PendingAction>(null);
  const [busy, setBusy] = useState<{
    key: string;
    action: JobActionName;
  } | null>(null);
  const requestId = useRef(0);

  const load = useCallback(
    async (quiet = false) => {
      const id = ++requestId.current;
      if (!quiet) setState("loading");
      const result = await contentAutomationService.getBoard(date || undefined);
      if (id !== requestId.current) return;
      if (result.error || !result.data) {
        setState("error");
        setError(
          result.status === 404
            ? "The slot board isn't available on the server yet."
            : result.error || "Could not load the slot board.",
        );
        return;
      }
      setBoard(result.data);
      setError(null);
      setState("idle");
    },
    [date],
  );

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load(true);
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const runAction = async (job: BoardJob, action: JobActionName) => {
    setBusy({ key: job.key, action });
    const result = await contentAutomationService.jobAction(
      job.key,
      action,
      job.status,
    );
    setBusy(null);
    if (result.error || !result.data) {
      showToast(
        (result.code && ACTION_ERRORS[result.code]) ||
          result.error ||
          "That didn't work.",
        "error",
      );
      void load(true);
      return;
    }
    const extra = result.data.deadlineMoved
      ? " Its deadline moved 2 hours ahead."
      : result.data.run && !result.data.run.started
        ? " It starts on the next run (within 5 minutes)."
        : "";
    showToast(`${ACTION_DONE[action]}${extra}`, "success");
    void load(true);
    // The blog job takes a moment; refresh again shortly.
    if (action !== "skip") window.setTimeout(() => void load(true), 5000);
  };

  const onAction = (job: BoardJob, action: JobActionName) => {
    if (action === "skip") setConfirm({ job, action });
    else void runAction(job, action);
  };

  const timeZone = board?.timezone || "Asia/Kolkata";
  const slotsWithoutJobs = board
    ? board.slots.filter(
        (slot) => !board.jobs.some((job) => job.slot === slot.name),
      )
    : [];
  const manage = canManage === true;
  const card = (job: BoardJob) => (
    <JobCard
      key={job.id}
      job={job}
      timeZone={timeZone}
      canManage={manage}
      busy={busy?.key === job.key ? busy.action : null}
      onAction={onAction}
      onDetails={(j) => setDetailKey(j.key)}
      focusLabel={
        job.kind === "slot" || job.kind === "buffer"
          ? focusLabelFor(board?.topicMix ?? null, job)
          : null
      }
    />
  );

  return (
    <TabInnerContent
      title="Slot board"
      description="Today's blog slots: what each one is doing, retries and errors, the banner, and the draft once it's saved. Updates every 30 seconds. Drafts are never published automatically."
    >
      <div className="mx-auto max-w-5xl min-w-0">
        {onViewChange && (
          <ContentViewSwitch view="slots" onChange={onViewChange} />
        )}
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <LiquidInput
            type="date"
            label="Day"
            value={date || board?.date || ""}
            onChange={(event) => setDate(event.target.value)}
            wrapperClassName="w-44"
          />
          <LiquidButton
            type="button"
            onClick={() => void load()}
            requestState={state === "loading" ? "loading" : "idle"}
            loadingLabel="Loading…"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </LiquidButton>
          {board?.generatedAt && (
            <span className="pb-2 text-xs text-neutral-500 dark:text-white/50">
              Updated {formatTime(board.generatedAt, timeZone)}
            </span>
          )}
        </div>

        <SidebarRequestBanner
          state={state === "error" ? "error" : "idle"}
          message={error}
          title="Couldn't load the slot board"
        />

        {board && !board.enabled && (
          <div className="mb-4 flex items-start gap-2 rounded-2xl border border-amber-400/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-100">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              Automation is off. Turn it on in Settings (tick “Automation on”,
              then Save settings) to start making drafts.
              {onViewChange && (
                <div className="mt-2">
                  <LiquidButton
                    type="button"
                    onClick={() => onViewChange("settings")}
                  >
                    Open Settings
                  </LiquidButton>
                </div>
              )}
            </div>
          </div>
        )}

        {board && (
          <>
            <ContentHealthPanel
              board={board}
              canManage={manage}
              onChanged={() => void load(true)}
            />
            {board.topicMix && (
              <p className="mb-3 text-sm text-neutral-700 dark:text-white/75">
                <span className="font-semibold text-neutral-950 dark:text-white">
                  Topic mix:
                </span>{" "}
                {board.topicMix.groups
                  .map((g, _i, all) => {
                    const total = all.reduce((sum, x) => sum + x.weight, 0);
                    return `${g.label} ${total ? Math.round((g.weight / total) * 100) : 0} %`;
                  })
                  .join(" · ")}
                . Change it in Settings → Topic mix.
              </p>
            )}
            <div className="grid gap-4 lg:grid-cols-2">
              {board.jobs.map(card)}
              {slotsWithoutJobs.map((slot) => (
                <LiquidPanel key={slot.name} className="p-4">
                  <h3 className="text-base font-bold capitalize text-neutral-950 dark:text-white">
                    {slot.name}
                  </h3>
                  <p className="mt-1 text-sm text-neutral-600 dark:text-white/60">
                    {slot.prepareAt}–{slot.draftBy}. Not planned for this day
                    {board.enabled
                      ? " (the time may already have passed)."
                      : "."}
                  </p>
                </LiquidPanel>
              ))}
            </div>

            <div className="mb-2 mt-8 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-neutral-950 dark:text-white">
                Instagram posts
              </h3>
              <LiquidButton
                type="button"
                onClick={() => navigate("/dashboard?tab=social-posts")}
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                Open Social Posts
              </LiquidButton>
            </div>
            <p className="mb-3 text-sm text-neutral-600 dark:text-white/60">
              After each blog draft, a 1000×1000 Instagram post is made (a
              Gemini photo or the blog illustration, with a Claude caption),
              plus a greeting post a few days before each festival. They wait in
              Social Posts until someone approves and publishes them (Settings →
              Instagram and Festival greetings).
            </p>
            {board.social.jobs.length > 0 ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {board.social.jobs.map(card)}
              </div>
            ) : (
              <LiquidPanel className="p-4 text-sm text-neutral-600 dark:text-white/60">
                No Instagram posts for this day yet.
              </LiquidPanel>
            )}

            <div className="mb-2 mt-8 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-neutral-950 dark:text-white">
                Images for existing blogs
              </h3>
              {manage && (
                <LiquidButton
                  type="button"
                  variant="primary"
                  onClick={() => setBannersOpen(true)}
                >
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  Add images to blogs
                </LiquidButton>
              )}
            </div>
            <p className="mb-3 text-sm text-neutral-600 dark:text-white/60">
              Drafts and published blogs without an image can get a Claude
              banner here (published ones only after you confirm they are live).
              Only the title image is added; the article isn't changed.
            </p>
            {board.banners.jobs.length > 0 ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {board.banners.jobs.map(card)}
              </div>
            ) : (
              <LiquidPanel className="p-4 text-sm text-neutral-600 dark:text-white/60">
                No banner jobs today.
              </LiquidPanel>
            )}

            <h3 className="mb-2 mt-8 text-lg font-bold text-neutral-950 dark:text-white">
              Spare posts
            </h3>
            <p className="mb-3 text-sm text-neutral-600 dark:text-white/60">
              {board.buffer.ready} of {board.buffer.target} ready. Spare posts
              are made each night at 01:00; one is drafted when a slot fails or
              misses its deadline.
            </p>
            {board.buffer.jobs.length > 0 ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {board.buffer.jobs.map(card)}
              </div>
            ) : (
              <LiquidPanel className="p-4 text-sm text-neutral-600 dark:text-white/60">
                No spare posts yet.
              </LiquidPanel>
            )}
          </>
        )}
      </div>

      <ContentJobDrawer
        jobKey={detailKey}
        timeZone={timeZone}
        onClose={() => setDetailKey(null)}
      />
      <BannerRequestDrawer
        open={bannersOpen}
        onClose={() => setBannersOpen(false)}
        onQueued={() => {
          void load(true);
          window.setTimeout(() => void load(true), 5000);
        }}
      />
      <JobConfirmDialog
        open={confirm !== null}
        title={`Skip the ${confirm?.job.slot || ""} slot?`}
        message="No draft will be made for this slot today, and no spare post takes its place. You can bring it back with Resume while there's still time."
        confirmLabel="Skip slot"
        onConfirm={() => {
          const pending = confirm;
          setConfirm(null);
          if (pending) void runAction(pending.job, pending.action);
        }}
        onCancel={() => setConfirm(null)}
      />
    </TabInnerContent>
  );
}
