import { useEffect, useState } from "react";
import {
  CalendarClock,
  ExternalLink,
  History,
  Play,
  RotateCcw,
  SkipForward,
  Undo2,
} from "lucide-react";
import SidebarDialog from "../../ui/SidebarDialog";
import JobConfirmDialog from "../jobs/JobConfirmDialog";
import { LiquidBadge, LiquidButton, LiquidInput } from "../../ui/liquid";
import { useToast } from "../../Toast";
import { contentAutomationService } from "../../../services/contentAutomationService";
import { contentCalendarService } from "../../../services/contentCalendarService";
import { socialPostsService } from "../../../services/socialPostsService";
import { ACTION_ERRORS } from "../../../utils/contentBoard";
import {
  studioHref,
  watchContentJob,
  watchTask,
} from "../../../utils/backgroundTasks";
import {
  CERTAINTY_LABELS,
  COST_PROVIDER_LABELS,
  OCCURRENCE_ERRORS,
  PLATFORM_LABELS,
  STAGE_LABELS,
  STAGE_TONES,
  TYPE_COLORS,
  TYPE_LABELS,
  costSummary,
  dateTimeLabel,
  itemActions,
  localDateOf,
  localMinutesOf,
  usd,
  zonedInstant,
  type CalendarItem,
} from "../../../utils/contentCalendar";

const hhmm = (iso: string | null, timeZone: string) => {
  if (!iso) return "";
  const minutes = localMinutesOf(iso, timeZone);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};

// A change the person confirms before it is sent.
export type PendingChange =
  | { kind: "skip-occurrence"; item: CalendarItem }
  | { kind: "restore"; item: CalendarItem }
  | {
      kind: "move-occurrence";
      item: CalendarItem;
      prepareAt: string;
      draftBy: string;
    }
  | { kind: "reschedule-post"; item: CalendarItem; at: string }
  | { kind: "retry" | "run-now" | "skip-job"; item: CalendarItem };

export const describeChange = (change: PendingChange, timeZone: string) => {
  const item = change.item;
  switch (change.kind) {
    case "skip-occurrence":
      return {
        title: "Skip this occurrence?",
        message: `"${item.title}" on ${item.date} will not be made. Only this one is skipped; the schedule for other days stays as it is. You can restore it until its deadline.`,
        confirm: "Skip it",
      };
    case "restore":
      return {
        title: "Restore this occurrence?",
        message: `"${item.title}" on ${item.date} goes back on the schedule and is made at its usual time.`,
        confirm: "Restore",
      };
    case "move-occurrence":
      return {
        title: "Move this day's slot?",
        message: `Generation for "${item.title}" on ${item.date} will start at ${change.prepareAt} with the draft due by ${change.draftBy}. Other days keep the times in Settings → Slots.`,
        confirm: "Move",
      };
    case "reschedule-post":
      return {
        title: "Change the publish time?",
        message: `"${item.title}" will be published at ${dateTimeLabel(change.at, timeZone)} instead of ${dateTimeLabel(item.publishAt, timeZone)}. It stays approved.`,
        confirm: "Change time",
      };
    case "retry":
      return {
        title: "Retry this job?",
        message: `"${item.title}" runs again from the step that failed. A picture already paid for is reused, not bought again.`,
        confirm: "Retry",
      };
    case "run-now":
      return {
        title: "Run this job now?",
        message: `"${item.title}" starts on the next run instead of at its time. It may make a paid picture.`,
        confirm: "Run now",
      };
    default:
      return {
        title: "Skip this job?",
        message: `"${item.title}" stops where it is. It can be resumed later.`,
        confirm: "Skip job",
      };
  }
};

/** Sends a confirmed change to the existing backend actions. */
export const applyChange = async (
  change: PendingChange,
): Promise<{ ok: true; message: string } | { ok: false; message: string }> => {
  const item = change.item;
  const date = item.date || "";
  const slot = item.refs.slot || "";
  const fail = (result: { error?: string; code?: string }) => ({
    ok: false as const,
    message:
      (result.code &&
        (OCCURRENCE_ERRORS[result.code] || ACTION_ERRORS[result.code])) ||
      result.error ||
      "That didn't work.",
  });
  if (change.kind === "skip-occurrence") {
    const result = await contentCalendarService.skipOccurrence(date, slot);
    return result.error
      ? fail(result)
      : { ok: true, message: "Skipped. Nothing will be made for it." };
  }
  if (change.kind === "restore") {
    const result = await contentCalendarService.restoreOccurrence(date, slot);
    return result.error
      ? fail(result)
      : { ok: true, message: "Back on the schedule." };
  }
  if (change.kind === "move-occurrence") {
    const result = await contentCalendarService.moveOccurrence(
      date,
      slot,
      change.prepareAt,
      change.draftBy,
    );
    return result.error
      ? fail(result)
      : { ok: true, message: "Moved for this day." };
  }
  if (change.kind === "reschedule-post") {
    if (!item.refs.postId)
      return { ok: false, message: "This post can't be found." };
    const post = await socialPostsService.get(item.refs.postId);
    if (post.error || !post.data) return fail(post);
    const result = await socialPostsService.schedule(post.data, change.at);
    return result.error
      ? fail(result)
      : { ok: true, message: "Publish time changed." };
  }
  const action = change.kind === "skip-job" ? "skip" : change.kind;
  const result = await contentAutomationService.jobAction(
    item.refs.jobKey || "",
    action,
    item.rawStatus || "",
  );
  if (result.error) return fail(result);
  if (action !== "skip" && item.refs.jobKey && item.type === "studio")
    watchTask({
      kind: "studio",
      key: item.refs.jobKey,
      label: `Picture: ${item.title}`,
      href: studioHref(item.refs.jobKey),
      detail: "Queued",
    });
  else if (action !== "skip" && item.refs.jobKey)
    watchContentJob({
      key: item.refs.jobKey,
      kind:
        item.source === "post" || /instagram|festival/.test(item.type)
          ? "social"
          : "slot",
      title: item.title,
      topic: null,
      slot: null,
      date: item.date,
    });
  return { ok: true, message: "Done. The calendar updates in a moment." };
};

const BASIS_TEXT: Record<string, string> = {
  estimate: "estimate",
  none: "no charge",
  blocked: "not made",
  unavailable: "not recorded",
};

export default function CalendarItemDrawer({
  item,
  timeZone,
  canManage,
  onClose,
  onChanged,
  onOpenPost,
  onOpenJob,
  onOpenSettings,
}: {
  item: CalendarItem | null;
  timeZone: string;
  canManage: boolean;
  onClose: () => void;
  onChanged: () => void;
  onOpenPost: (postId: string) => void;
  onOpenJob: (jobKey: string) => void;
  onOpenSettings: () => void;
}) {
  const { showToast } = useToast();
  const [pending, setPending] = useState<PendingChange | null>(null);
  const [busy, setBusy] = useState(false);
  const [prepareAt, setPrepareAt] = useState("");
  const [draftBy, setDraftBy] = useState("");
  const [publishAt, setPublishAt] = useState("");

  useEffect(() => {
    if (!item) return;
    setPrepareAt(hhmm(item.generateAt, timeZone));
    setDraftBy(hhmm(item.deadlineAt, timeZone));
    setPublishAt(
      item.publishAt
        ? `${localDateOf(item.publishAt, timeZone)}T${hhmm(item.publishAt, timeZone)}`
        : "",
    );
  }, [item, timeZone]);

  const actions = item ? itemActions(item) : [];
  const confirm = async () => {
    if (!pending) return;
    setBusy(true);
    const result = await applyChange(pending);
    setBusy(false);
    setPending(null);
    showToast(result.message, result.ok ? "success" : "error");
    onChanged();
    if (result.ok) onClose();
  };
  const text = pending ? describeChange(pending, timeZone) : null;

  const rows: [string, string | null][] = item
    ? [
        [
          "Generation",
          item.generateAt ? dateTimeLabel(item.generateAt, timeZone) : null,
        ],
        [
          "Draft due",
          item.deadlineAt ? dateTimeLabel(item.deadlineAt, timeZone) : null,
        ],
        [
          "Publishing",
          item.publishAt
            ? `${dateTimeLabel(item.publishAt, timeZone)} · ${
                item.publishBasis === "published"
                  ? "published"
                  : item.publishBasis === "scheduled"
                    ? "scheduled by staff"
                    : "suggested; a person approves and schedules it"
              }`
            : "Not scheduled",
        ],
        [
          "Platforms",
          item.platforms.map((p) => PLATFORM_LABELS[p]).join(", ") || null,
        ],
        [
          "From",
          [item.campaign, item.festival].filter(Boolean).join(" · ") || null,
        ],
        [
          "Picture by",
          item.provider
            ? [COST_PROVIDER_LABELS[item.provider] || item.provider, item.model]
                .filter(Boolean)
                .join(" · ")
            : item.source === "projected"
              ? "Decided when it is made"
              : "Not known yet",
        ],
        ["Composition", item.composition],
        ["Slides", item.slides ? String(item.slides) : null],
        [
          "Audio",
          item.audioMode
            ? item.audioMode === "none"
              ? "Silent"
              : item.audioMode
            : null,
        ],
        [
          "Approval",
          item.approval === "pending"
            ? "Waiting for a person"
            : item.approval === "approved"
              ? "Approved"
              : item.approval === "rejected"
                ? "Rejected"
                : item.approval === "not_yet"
                  ? "Not made yet"
                  : null,
        ],
        ["Status", item.rawStatus],
        [
          "Attempts",
          item.attempts
            ? `${item.attempts}${item.retries ? ` · ${item.retries} retries` : ""}`
            : null,
        ],
        ["Job", item.refs.jobKey],
      ]
    : [];

  return (
    <>
      <SidebarDialog
        open={Boolean(item)}
        onClose={onClose}
        busy={busy}
        title={item?.title || ""}
        description={
          item ? (
            <span className="flex flex-wrap items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${TYPE_COLORS[item.type]}`}
              />
              {TYPE_LABELS[item.type]}
              <LiquidBadge
                className={`border text-[11px] ${STAGE_TONES[item.stage]}`}
              >
                {STAGE_LABELS[item.stage]}
              </LiquidBadge>
              <LiquidBadge className="text-[11px]">
                {CERTAINTY_LABELS[item.certainty]}
              </LiquidBadge>
            </span>
          ) : undefined
        }
        size="md"
        widthStorageKey="aquacrm:calendar-item-width"
      >
        {item && (
          <div className="space-y-5">
            {item.source === "projected" && (
              <p className="rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-600 dark:border-white/20 dark:text-white/60">
                Projected from the schedule. Nothing has been made or paid for;
                times and costs are estimates until the job is created.
              </p>
            )}
            {item.imageUrl && (
              <img
                src={item.imageUrl}
                alt={item.title}
                className="max-h-72 w-full rounded-xl bg-slate-100 object-contain dark:bg-white/5"
                loading="lazy"
              />
            )}
            {item.failure && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-900 dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-100">
                <p className="font-semibold">
                  Failed{item.failure.stage ? ` at ${item.failure.stage}` : ""}
                  {item.failure.code ? ` (${item.failure.code})` : ""}
                </p>
                <p className="mt-0.5 text-xs">{item.failure.message}</p>
              </div>
            )}
            <dl className="grid grid-cols-[8rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
              {rows
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-slate-500 dark:text-white/50">
                      {label}
                    </dt>
                    <dd className="min-w-0 break-words text-slate-900 dark:text-white/85">
                      {value}
                    </dd>
                  </div>
                ))}
            </dl>

            <section aria-label="Cost">
              <h3 className="mb-1.5 text-sm font-bold text-slate-950 dark:text-white">
                Cost
              </h3>
              <p className="text-sm text-slate-800 dark:text-white/80">
                {costSummary(item.cost)}
              </p>
              {item.cost.lines && item.cost.lines.length > 0 && (
                <ul className="mt-2 space-y-1 text-xs text-slate-600 dark:text-white/60">
                  {item.cost.lines.map((line, index) => (
                    <li
                      key={index}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 border-b border-slate-100 pb-1 last:border-0 dark:border-white/5"
                    >
                      <span className="min-w-0">
                        {line.item}
                        {line.model ? ` · ${line.model}` : ""}
                        {line.reason ? ` — ${line.reason}` : ""}
                        {line.note ? ` — ${line.note}` : ""}
                      </span>
                      <span className="whitespace-nowrap text-right tabular-nums">
                        {typeof line.usd === "number"
                          ? `${usd(line.usd)}${line.maxUsd && line.maxUsd > line.usd ? ` (max ${usd(line.maxUsd)})` : ""}`
                          : ""}{" "}
                        {BASIS_TEXT[line.basis] || line.basis}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {item.cost.unavailable.length > 0 && (
                <p className="mt-1 text-xs text-slate-500 dark:text-white/45">
                  Not recorded (not counted as $0):{" "}
                  {item.cost.unavailable
                    .map((p) => COST_PROVIDER_LABELS[p] || p)
                    .join(", ")}
                  .
                </p>
              )}
            </section>

            {actions.includes("move-occurrence") && canManage && (
              <section aria-label="Times for this day" className="space-y-2">
                <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                  Times for this day only
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <LiquidInput
                    type="time"
                    label="Start generating"
                    value={prepareAt}
                    onChange={(e) => setPrepareAt(e.target.value)}
                  />
                  <LiquidInput
                    type="time"
                    label="Draft due by"
                    value={draftBy}
                    onChange={(e) => setDraftBy(e.target.value)}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <LiquidButton
                    type="button"
                    variant="soft"
                    disabled={!prepareAt || !draftBy || prepareAt >= draftBy}
                    onClick={() =>
                      setPending({
                        kind: "move-occurrence",
                        item,
                        prepareAt,
                        draftBy,
                      })
                    }
                  >
                    <CalendarClock className="h-4 w-4" aria-hidden="true" />{" "}
                    Move this day
                  </LiquidButton>
                  <LiquidButton
                    type="button"
                    variant="ghost"
                    onClick={onOpenSettings}
                  >
                    Change every day (Settings)
                  </LiquidButton>
                </div>
              </section>
            )}

            {actions.includes("reschedule-post") && (
              <section aria-label="Publish time" className="space-y-2">
                <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                  Publish time
                </h3>
                <LiquidInput
                  type="datetime-local"
                  label={`Publish at (${timeZone})`}
                  value={publishAt}
                  onChange={(e) => setPublishAt(e.target.value)}
                />
                <LiquidButton
                  type="button"
                  variant="soft"
                  disabled={!publishAt}
                  onClick={() => {
                    const [d, t] = publishAt.split("T");
                    setPending({
                      kind: "reschedule-post",
                      item,
                      at: zonedInstant(d, t.slice(0, 5), timeZone),
                    });
                  }}
                >
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />{" "}
                  Change publish time
                </LiquidButton>
              </section>
            )}

            {item.history && item.history.length > 0 && (
              <section aria-label="Execution history">
                <h3 className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-slate-950 dark:text-white">
                  <History className="h-4 w-4" aria-hidden="true" /> History
                </h3>
                <ol className="space-y-1 text-xs text-slate-600 dark:text-white/60">
                  {item.history.map((entry, index) => (
                    <li key={index} className="flex gap-2">
                      <span className="w-28 shrink-0 tabular-nums">
                        {dateTimeLabel(entry.at, timeZone)}
                      </span>
                      <span>
                        {entry.status}
                        {entry.note ? ` — ${entry.note}` : ""}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-4 dark:border-white/10">
              {actions.includes("review") && item.refs.postId && (
                <LiquidButton
                  type="button"
                  variant="primary"
                  onClick={() => onOpenPost(item.refs.postId!)}
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />{" "}
                  Review, preview and publish
                </LiquidButton>
              )}
              {actions.includes("details") && item.refs.jobKey && (
                <LiquidButton
                  type="button"
                  variant="soft"
                  onClick={() => onOpenJob(item.refs.jobKey!)}
                >
                  Job details
                </LiquidButton>
              )}
              {canManage && actions.includes("retry") && (
                <LiquidButton
                  type="button"
                  variant="soft"
                  onClick={() => setPending({ kind: "retry", item })}
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" /> Retry
                </LiquidButton>
              )}
              {canManage && actions.includes("run-now") && (
                <LiquidButton
                  type="button"
                  variant="soft"
                  onClick={() => setPending({ kind: "run-now", item })}
                >
                  <Play className="h-4 w-4" aria-hidden="true" /> Run now
                </LiquidButton>
              )}
              {canManage && actions.includes("restore") && (
                <LiquidButton
                  type="button"
                  variant="soft"
                  onClick={() => setPending({ kind: "restore", item })}
                >
                  <Undo2 className="h-4 w-4" aria-hidden="true" /> Restore
                </LiquidButton>
              )}
              {canManage && actions.includes("skip-occurrence") && (
                <LiquidButton
                  type="button"
                  variant="ghost"
                  onClick={() => setPending({ kind: "skip-occurrence", item })}
                >
                  <SkipForward className="h-4 w-4" aria-hidden="true" /> Skip
                  this one
                </LiquidButton>
              )}
              {canManage && actions.includes("skip-job") && (
                <LiquidButton
                  type="button"
                  variant="ghost"
                  onClick={() => setPending({ kind: "skip-job", item })}
                >
                  <SkipForward className="h-4 w-4" aria-hidden="true" /> Skip
                  job
                </LiquidButton>
              )}
            </div>
            {!canManage && item.source !== "post" && (
              <p className="text-xs text-slate-500 dark:text-white/45">
                Changing the schedule needs the settings.manage permission.
              </p>
            )}
          </div>
        )}
      </SidebarDialog>
      <JobConfirmDialog
        open={Boolean(pending)}
        title={text?.title || ""}
        message={text?.message || ""}
        confirmLabel={busy ? "Working…" : text?.confirm || "Confirm"}
        onConfirm={() => void confirm()}
        onCancel={() => !busy && setPending(null)}
      />
    </>
  );
}
