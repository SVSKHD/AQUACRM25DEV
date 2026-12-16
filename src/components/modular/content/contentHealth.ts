import { useState } from "react";
import { useToast } from "../../Toast";
import { contentAutomationService } from "../../../services/contentAutomationService";
import {
  formatDateTime,
  formatTime,
  type ScheduledJobHealth,
} from "../../../utils/contentBoard";

// Health and watchdog panel logic, shared by the classic ContentHealthPanel
// and the new UI slot board.

const RUN_REASONS: Record<string, string> = {
  already_running: "It is already running.",
  not_created:
    "The job doesn't exist yet (it is created when the server starts).",
};

/** Text of a blog job / watchdog line: last and next run, or why it isn't running. */
export function jobLineState(job: ScheduledJobHealth | null, timeZone: string) {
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
  const error =
    job?.lastStatus === "failed" && job.lastError
      ? ` — ${job.lastError.slice(0, 160)}`
      : "";
  return { text, bad, error };
}

/** "Check now" / "Run blog job now" (settings.manage), shared with the new UI. */
export function useHealthRun(onChanged: () => void) {
  const { showToast } = useToast();
  const [running, setRunning] = useState<"watchdog" | "dispatcher" | null>(
    null,
  );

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

  return { running, run };
}
