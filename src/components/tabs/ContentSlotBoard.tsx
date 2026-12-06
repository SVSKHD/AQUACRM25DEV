import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  RefreshCw,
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
import { contentAutomationService } from "../../services/contentAutomationService";
import {
  STEP_LABELS,
  describeJob,
  formatDateTime,
  formatTime,
  statusLabel,
  statusTone,
  type BoardJob,
  type SlotBoard,
  type StatusTone,
} from "../../utils/contentBoard";

// Content Automation → Slot board: read-only view of the blog pipeline for
// one day (default today): each slot's step, retries, errors, banner and the
// draft once saved, plus the spare (buffer) posts. Refreshes every 30 s
// while the page is visible. Nothing here changes a job.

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
  return (
    <ol className="mt-3 grid grid-cols-6 gap-1" aria-label="Pipeline steps">
      {STEP_LABELS.map((label, index) => {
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

const LEVEL_CLASSES = {
  critical:
    "border-rose-400/40 bg-rose-500/10 text-rose-800 dark:text-rose-100",
  warning:
    "border-amber-400/40 bg-amber-500/10 text-amber-800 dark:text-amber-100",
  info: "border-slate-300 bg-slate-500/5 text-slate-700 dark:border-white/10 dark:text-white/70",
} as const;

// Blog job status and the watchdog's latest findings.
function HealthStrip({ board }: { board: SlotBoard }) {
  const { dispatcher, watchdog } = board.health;
  const timeZone = board.timezone;
  if (!board.enabled) return null;
  const findings = watchdog?.findings || [];
  return (
    <LiquidPanel className="mb-4 p-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-700 dark:text-white/75">
        <span className="font-semibold text-neutral-950 dark:text-white">
          Health
        </span>
        <span>
          Blog job:{" "}
          {dispatcher
            ? dispatcher.enabled
              ? `last run ${formatDateTime(dispatcher.lastRunAt, timeZone)} (${dispatcher.lastStatus || "not yet"}), next ${formatTime(dispatcher.nextRunAt, timeZone)}`
              : "switched off in Jobs"
            : "not created yet"}
        </span>
        <span>
          Watchdog:{" "}
          {watchdog?.checkedAt
            ? `checked ${formatTime(watchdog.checkedAt, timeZone)}`
            : "no check yet"}
        </span>
      </div>
      {findings.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {findings.map((finding) => (
            <li
              key={finding.key}
              className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${LEVEL_CLASSES[finding.level]}`}
            >
              {finding.level === "info" ? (
                <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              )}
              <span className="min-w-0 break-words">{finding.message}</span>
            </li>
          ))}
        </ul>
      ) : (
        watchdog?.checkedAt && (
          <p className="mt-2 inline-flex items-center gap-1 text-sm text-emerald-700 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            No problems found.
          </p>
        )
      )}
    </LiquidPanel>
  );
}

function JobCard({ job, timeZone }: { job: BoardJob; timeZone: string }) {
  const tone = statusTone(job);
  const [showHistory, setShowHistory] = useState(false);
  return (
    <LiquidPanel className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-bold capitalize text-neutral-950 dark:text-white">
            {job.kind === "buffer" ? `Spare post ${job.key}` : job.slot}
          </h3>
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
          {job.running ? "Working…" : statusLabel(job.status)}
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
        {job.blogId && job.adminUrl && (
          <LiquidButton
            type="button"
            onClick={() => window.open(job.adminUrl!, "_blank", "noreferrer")}
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Open draft
          </LiquidButton>
        )}
        {job.blogId && !job.adminUrl && (
          <span className="text-xs text-neutral-600 dark:text-white/60">
            Draft saved in Products → Blogs{job.slug ? ` (${job.slug})` : ""}.
          </span>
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
                {statusLabel(entry.status)}
                {entry.note ? ` — ${entry.note}` : ""}
              </span>
            </li>
          ))}
        </ol>
      )}
    </LiquidPanel>
  );
}

export default function ContentSlotBoard({
  onOpenSettings,
}: {
  /** Opens Content Automation → Settings (where the switch is). */
  onOpenSettings?: () => void;
} = {}) {
  const [date, setDate] = useState("");
  const [board, setBoard] = useState<SlotBoard | null>(null);
  const [state, setState] = useState<RequestState>("loading");
  const [error, setError] = useState<string | null>(null);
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

  const timeZone = board?.timezone || "Asia/Kolkata";
  const slotsWithoutJobs = board
    ? board.slots.filter(
        (slot) => !board.jobs.some((job) => job.slot === slot.name),
      )
    : [];

  return (
    <TabInnerContent
      title="Slot board"
      description="Today's blog slots: what each one is doing, retries and errors, the banner, and the draft once it's saved. Read-only; updates every 30 seconds."
    >
      <div className="mx-auto max-w-5xl min-w-0">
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
              Automation is off. Turn it on in Content Automation → Settings
              (tick “Automation on”, then Save settings) to start making drafts.
              {onOpenSettings && (
                <div className="mt-2">
                  <LiquidButton type="button" onClick={onOpenSettings}>
                    Open Settings
                  </LiquidButton>
                </div>
              )}
            </div>
          </div>
        )}

        {board && (
          <>
            <HealthStrip board={board} />
            <div className="grid gap-4 lg:grid-cols-2">
              {board.jobs.map((job) => (
                <JobCard key={job.id} job={job} timeZone={timeZone} />
              ))}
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

            <h3 className="mb-2 mt-8 text-lg font-bold text-neutral-950 dark:text-white">
              Spare posts
            </h3>
            <p className="mb-3 text-sm text-neutral-600 dark:text-white/60">
              {board.buffer.ready} of {board.buffer.target} ready. A spare post
              is drafted when a slot fails or misses its deadline.
            </p>
            {board.buffer.jobs.length > 0 ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {board.buffer.jobs.map((job) => (
                  <JobCard key={job.id} job={job} timeZone={timeZone} />
                ))}
              </div>
            ) : (
              <LiquidPanel className="p-4 text-sm text-neutral-600 dark:text-white/60">
                No spare posts yet.
              </LiquidPanel>
            )}
          </>
        )}
      </div>
    </TabInnerContent>
  );
}
