import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "../Toast";
import { useSettingsAccess } from "../../hooks/useSettingsAccess";
import {
  contentAutomationService,
  type JobActionName,
} from "../../services/contentAutomationService";
import {
  ACTION_ERRORS,
  type BoardJob,
  type SlotBoard,
} from "../../utils/contentBoard";
import type { RequestState } from "../ui/liquid";
import { watchContentJob } from "../../utils/backgroundTasks";

// Content Automation → Slot board state: the day's board, 30-second refresh,
// retry / run now / skip (skip asks first) and the open detail / banner
// drawers. Shared by the classic ContentSlotBoard and the new UI
// SlotBoardScreen (moved unchanged).

const REFRESH_MS = 30 * 1000;

type PendingAction = { job: BoardJob; action: JobActionName } | null;

const ACTION_DONE: Record<JobActionName, string> = {
  retry: "Queued again. The blog job has been started.",
  "run-now": "Started. The card updates as it works.",
  skip: "Slot skipped. Resume brings it back.",
};

export function useSlotBoardScreen() {
  const { showToast } = useToast();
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
    if (action !== "skip") watchContentJob(job);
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

  return {
    load,
    manage,
    onAction,
    runAction,
    slotsWithoutJobs,
    timeZone,
    canManage,
    bannersOpen,
    setBannersOpen,
    board,
    setBoard,
    busy,
    setBusy,
    confirm,
    setConfirm,
    date,
    setDate,
    detailKey,
    setDetailKey,
    error,
    setError,
    state,
    setState,
  };
}

export type SlotBoardState = ReturnType<typeof useSlotBoardScreen>;
