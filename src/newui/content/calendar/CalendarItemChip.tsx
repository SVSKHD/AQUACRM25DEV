import type { DragEvent } from "react";
import {
  STAGE_LABELS,
  TYPE_COLORS,
  TYPE_LABELS,
  timeLabel,
  type CalendarItem,
} from "../../../utils/contentCalendar";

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
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      draggable={draggable}
      onDragStart={
        draggable ? (event) => onDragStart?.(event, item) : undefined
      }
      title={`${TYPE_LABELS[item.type]} · ${STAGE_LABELS[item.stage]}${projected ? " · projected" : ""} — ${item.title}`}
      className={[
        "ncal-chip",
        compact && "is-compact",
        projected && "is-projected",
        !projected && item.stage === "failed" && "is-failed",
        item.stage === "cancelled" && "is-cancelled",
        draggable && "is-draggable",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span
        aria-hidden="true"
        className={`ncal-dot ${TYPE_COLORS[item.type]}`}
      />
      {showTime && item.at && (
        <span className="ncal-chip-time">{timeLabel(item.at, timeZone)}</span>
      )}
      <span className="ncal-chip-title">{item.title}</span>
      <span className="ni-sr">
        {`, ${TYPE_LABELS[item.type]}, ${STAGE_LABELS[item.stage]}${projected ? ", projected" : ""}`}
      </span>
    </button>
  );
}
