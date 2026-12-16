import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, CheckCircle2, Loader2, X } from "lucide-react";
import { LiquidIconButton } from "./liquid";
import {
  dismissUploadTask,
  formatElapsed,
  useUploadTasks,
  type UploadTask,
} from "../../utils/uploadTasks";

/*
 * Bottom pop-up listing running uploads / GPT Image pictures with a progress
 * bar (real percentage when known, a moving bar otherwise) and elapsed time.
 * Finished tasks fade out after a few seconds; failures stay until closed.
 * Render once per screen; tasks come from utils/uploadTasks.
 */
export default function UploadProgressPopup() {
  const tasks = useUploadTasks();
  const reduceMotion = useReducedMotion();
  const [now, setNow] = useState(() => Date.now());
  const running = tasks.some((task) => task.state === "running");

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="pointer-events-none fixed inset-x-3 bottom-4 z-[10040] flex flex-col items-center gap-2 sm:inset-x-auto sm:left-1/2 sm:w-[min(28rem,calc(100vw-2rem))] sm:-translate-x-1/2"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {tasks.map((task) => (
          <motion.div
            key={task.id}
            layout={!reduceMotion}
            initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto w-full"
          >
            <TaskCard task={task} now={now} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    document.body,
  );
}

function TaskCard({ task, now }: { task: UploadTask; now: number }) {
  const percent =
    task.progress === null ? null : Math.round(task.progress * 100);
  const tone =
    task.state === "error"
      ? "border-rose-400/30"
      : task.state === "done"
        ? "border-emerald-400/30"
        : "border-white/15";
  const bar =
    task.state === "error"
      ? "bg-rose-400"
      : task.state === "done"
        ? "bg-emerald-400"
        : "bg-sky-400";

  return (
    <div
      role={task.state === "error" ? "alert" : "status"}
      className={`rounded-2xl border ${tone} bg-slate-950/90 px-4 py-3 text-white shadow-2xl backdrop-blur-xl`}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0">
          {task.state === "running" ? (
            <Loader2 className="h-4 w-4 animate-spin text-sky-300" />
          ) : task.state === "done" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-300" />
          ) : (
            <AlertCircle className="h-4 w-4 text-rose-300" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="truncate text-sm font-bold">{task.label}</p>
            <span className="shrink-0 text-[11px] tabular-nums text-white/50">
              {task.state === "running"
                ? percent !== null && percent < 100
                  ? `${percent}%`
                  : formatElapsed(now - task.startedAt)
                : task.state === "done"
                  ? "Done"
                  : "Failed"}
            </span>
          </div>
          <p className="mt-0.5 break-words text-xs text-white/60">
            {task.detail}
          </p>
          {task.state !== "error" && (
            <div
              className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"
              role="progressbar"
              aria-label={task.label}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent ?? undefined}
            >
              {percent === null ? (
                <div
                  className={`h-full w-1/3 rounded-full ${bar} animate-[upload-indeterminate_1.4s_ease-in-out_infinite]`}
                />
              ) : (
                <div
                  className={`h-full rounded-full ${bar} transition-[width] duration-300`}
                  style={{ width: `${Math.max(4, percent)}%` }}
                />
              )}
            </div>
          )}
        </div>
        {task.state !== "running" && (
          <LiquidIconButton
            type="button"
            aria-label="Close"
            onClick={() => dismissUploadTask(task.id)}
            className="!h-7 !w-7 shrink-0 !rounded-lg"
          >
            <X className="h-3.5 w-3.5" />
          </LiquidIconButton>
        )}
      </div>
    </div>
  );
}
