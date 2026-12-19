import type { DragEvent } from "react";
import {
  STAGE_LABELS,
  TYPE_COLORS,
  TYPE_LABELS,
  timeLabel,
  type CalendarItem,
} from "../../../utils/contentCalendar";
import { LiquidPlainButton } from "../../ui/liquid";

// One calendar entry as a compact button: type colour, time, title and its
// stage. Projected entries are dashed and lighter, so a forecast never
// looks like a confirmed job.
export default function CalendarItemChip({
  item,
  timeZone,
  onOpen,
  compact = false,
  showTime = true,
  draggable = false,
  onDragStart,
}: {
  item: CalendarItem;
  timeZone: string;
  onOpen: (item: CalendarItem) => void;
  compact?: boolean;
  showTime?: boolean;
  draggable?: boolean;
  onDragStart?: (
    event: DragEvent<HTMLButtonElement>,
    item: CalendarItem,
  ) => void;
}) {
  const projected = item.source === "projected";
  const failed = item.stage === "failed";
  return (
    <LiquidPlainButton
      type="button"
      onClick={() => onOpen(item)}
      draggable={draggable}
      onDragStart={
        draggable ? (event) => onDragStart?.(event, item) : undefined
      }
      title={`${TYPE_LABELS[item.type]} · ${STAGE_LABELS[item.stage]}${projected ? " · projected" : ""} — ${item.title}`}
      className={[
        "group flex w-full min-w-0 items-center gap-1.5 rounded-md border px-1.5 text-left text-xs transition-colors",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cyan-500",
        compact ? "py-0.5" : "py-1",
        projected
          ? "border-dashed border-slate-300 bg-transparent text-slate-600 hover:bg-slate-50 dark:border-white/20 dark:text-white/60 dark:hover:bg-white/5"
          : failed
            ? "border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-100 dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-100"
            : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/85 dark:hover:bg-white/[0.08]",
        draggable ? "cursor-grab active:cursor-grabbing" : "",
      ].join(" ")}
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 shrink-0 rounded-full ${TYPE_COLORS[item.type]} ${projected ? "opacity-60" : ""}`}
      />
      {showTime && item.at && (
        <span className="shrink-0 tabular-nums text-slate-500 dark:text-white/50">
          {timeLabel(item.at, timeZone)}
        </span>
      )}
      <span
        className={`min-w-0 truncate ${item.stage === "cancelled" ? "line-through" : ""}`}
      >
        {item.title}
      </span>
      <span className="sr-only">
        {`, ${TYPE_LABELS[item.type]}, ${STAGE_LABELS[item.stage]}${projected ? ", projected" : ""}`}
      </span>
    </LiquidPlainButton>
  );
}
