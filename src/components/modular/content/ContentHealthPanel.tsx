import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Play,
  ShieldCheck,
} from "lucide-react";
import { LiquidButton, LiquidPanel } from "../../ui/liquid";
import { useToast } from "../../Toast";
import { contentAutomationService } from "../../../services/contentAutomationService";
import {
  formatDateTime,
  formatTime,
  type ScheduledJobHealth,
  type SlotBoard,
} from "../../../utils/contentBoard";

// Content Automation → Slot board: the blog job and the watchdog, each with
// its last/next run, plus the watchdog's findings and storage readings.
// Staff with settings.manage can run either one now.

const LEVEL_CLASSES = {
  critical:
    "border-rose-400/40 bg-rose-500/10 text-rose-800 dark:text-rose-100",
  warning:
    "border-amber-400/40 bg-amber-500/10 text-amber-800 dark:text-amber-100",
  info: "border-slate-300 bg-slate-500/5 text-slate-700 dark:border-white/10 dark:text-white/70",
} as const;

const RUN_REASONS: Record<string, string> = {
  already_running: "It is already running.",
  not_created:
    "The job doesn't exist yet (it is created when the server starts).",
};

function JobLine({
  label,
  every,
  job,
  timeZone,
}: {
  label: string;
  every: string;
  job: ScheduledJobHealth | null;
  timeZone: string;
}) {
  let text: string;
  let bad = false;
  if (!job) {
    text = "not created yet (it appears after the server restarts)";
    bad = true;
  } else if (!job.enabled) {
    text = "switched off in Scheduled Jobs";
    bad = true;
  } else {
    const last = job.lastRunAt
      ? `last run ${formatDateTime(job.lastRunAt, timeZone)} (${job.lastStatus || "ok"})`
      : "no run yet";
    text = `${last} · next ${formatTime(job.nextRunAt, timeZone)}`;
    bad = job.lastStatus === "failed";
  }
  return (
    <div className="min-w-0">
      <dt className="text-xs text-neutral-500 dark:text-white/50">
        {label} · {every}
      </dt>
      <dd
        className={`break-words text-sm ${bad ? "text-rose-700 dark:text-rose-200" : "text-neutral-800 dark:text-white/85"}`}
      >
        {text}
        {job?.lastStatus === "failed" && job.lastError
          ? ` — ${job.lastError.slice(0, 160)}`
          : ""}
      </dd>
    </div>
  );
}

export default function ContentHealthPanel({
  board,
  canManage,
  onChanged,
}: {
  board: SlotBoard;
  canManage: boolean;
  /** Reload the board (after a run was started). */
  onChanged: () => void;
}) {
  const { showToast } = useToast();
  const [running, setRunning] = useState<"watchdog" | "dispatcher" | null>(
    null,
  );
  const { dispatcher, watchdogJob, watchdog } = board.health;
  const timeZone = board.timezone;
  const findings = watchdog?.findings || [];
  const storage = watchdog?.storage || null;

  const run = async (name: "watchdog" | "dispatcher") => {
    setRunning(name);
    const result = await contentAutomationService.runNow(name);
    setRunning(null);
    if (result.error || !result.data) {
      showToast(result.error || "Couldn't start it.", "error");
      return;
    }
    if (!result.data.started) {
      showToast(
        RUN_REASONS[result.data.reason || ""] ||
          result.data.reason ||
          "It didn't start.",
        "info",
      );
      return;
    }
    showToast(
      name === "watchdog"
        ? "Watchdog check started. Results show here in a few seconds."
        : "Blog job started. The cards update as it works.",
      "success",
    );
    window.setTimeout(onChanged, 4000);
  };

  return (
    <LiquidPanel className="mb-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="inline-flex items-center gap-2 text-base font-bold text-neutral-950 dark:text-white">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          Health and watchdog
        </h3>
        {canManage && board.enabled && (
          <div className="flex flex-wrap gap-2">
            <LiquidButton
              type="button"
              variant="soft"
              onClick={() => void run("watchdog")}
              requestState={running === "watchdog" ? "loading" : "idle"}
              loadingLabel="Starting…"
              disabled={running !== null}
            >
              <Activity className="h-4 w-4" aria-hidden="true" />
              Check now
            </LiquidButton>
            <LiquidButton
              type="button"
              variant="soft"
              onClick={() => void run("dispatcher")}
              requestState={running === "dispatcher" ? "loading" : "idle"}
              loadingLabel="Starting…"
              disabled={running !== null}
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              Run blog job now
            </LiquidButton>
          </div>
        )}
      </div>

      {!board.enabled ? (
        <p className="mt-2 text-sm text-neutral-600 dark:text-white/60">
          The blog job and the watchdog run only while automation is on.
        </p>
      ) : (
        <>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            <JobLine
              label="Blog job"
              every="every 5 min"
              job={dispatcher}
              timeZone={timeZone}
            />
            <JobLine
              label="Watchdog"
              every="every 10 min"
              job={watchdogJob}
              timeZone={timeZone}
            />
          </dl>

          <div className="mt-3 border-t border-slate-200 pt-3 dark:border-white/10">
            <p className="text-xs text-neutral-500 dark:text-white/50">
              {watchdog?.checkedAt
                ? `Watchdog last checked ${formatDateTime(watchdog.checkedAt, timeZone)}. It looks for late or stuck slots, a missing key, a stopped blog job, Cloudinary space and server disk.`
                : "The watchdog hasn't checked yet. Its first check runs within 10 minutes of switching automation on (or press Check now)."}
            </p>
            {findings.length > 0 ? (
              <ul className="mt-2 space-y-2">
                {findings.map((finding) => (
                  <li
                    key={finding.key}
                    className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${LEVEL_CLASSES[finding.level]}`}
                  >
                    {finding.level === "info" ? (
                      <Clock
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span className="min-w-0 break-words">
                      {finding.message}
                    </span>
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
            {storage &&
              (storage.cloudinaryPercent !== null ||
                storage.diskFreeBytes !== null) && (
                <p className="mt-2 text-xs text-neutral-600 dark:text-white/60">
                  {storage.cloudinaryPercent !== null &&
                    `Cloudinary used: ${Math.round(storage.cloudinaryPercent)}%`}
                  {storage.cloudinaryPercent !== null &&
                    storage.diskFreeBytes !== null &&
                    " · "}
                  {storage.diskFreeBytes !== null &&
                    `Server disk free: ${(storage.diskFreeBytes / 1024 ** 3).toFixed(1)} GB`}
                </p>
              )}
          </div>
        </>
      )}
    </LiquidPanel>
  );
}
