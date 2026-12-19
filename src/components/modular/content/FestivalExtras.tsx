import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { LiquidInput, LiquidSelect, LiquidPlainButton } from "../../ui/liquid";
import type { Festival } from "../../../utils/contentAutomation";
import { FESTIVAL_CATEGORIES } from "../../../utils/contentCalendar";

type Props = {
  festival: Festival;
  index: number;
  readOnly: boolean;
  err: (path: string) => string | undefined;
  onChange: (edit: (row: Festival) => void) => void;
};

/** Optional per-festival fields used by the Content Calendar. Empty = follow
 * the festival section's defaults (lead days, post time). */
export default function FestivalExtras({
  festival,
  index,
  readOnly,
  err,
  onChange,
}: Props) {
  const filled = [
    festival.category,
    festival.recurrence,
    festival.leadDays,
    festival.postAt,
    festival.style,
    festival.dateSource,
  ].filter((value) => value !== undefined && value !== "").length;
  const [open, setOpen] = useState(false);
  const path = (field: string) => `festivals.list.${index}.${field}`;
  const hasError = ["leadDays", "postAt", "style", "dateSource"].some((field) =>
    err(path(field)),
  );
  const shown = open || hasError;
  const panelId = `festival-extras-${index}`;

  const setText = (field: "style" | "dateSource" | "postAt", value: string) =>
    onChange((row) => {
      if (value) row[field] = value;
      else delete row[field];
    });

  return (
    <div className="sm:col-span-full">
      <LiquidPlainButton
        type="button"
        aria-expanded={shown}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline dark:text-sky-300"
      >
        <ChevronDown
          className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${shown ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
        Calendar details{filled ? ` (${filled} set)` : ""}
      </LiquidPlainButton>
      {shown && (
        <div
          id={panelId}
          className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          <LiquidSelect
            label="Kind"
            value={festival.category ?? ""}
            disabled={readOnly}
            onChange={(event) =>
              onChange((row) => {
                if (event.target.value) row.category = event.target.value;
                else delete row.category;
              })
            }
          >
            <option value="">Not set</option>
            {FESTIVAL_CATEGORIES.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </LiquidSelect>
          <div className="min-w-0">
            <LiquidSelect
              label="Repeats"
              value={festival.recurrence ?? "once"}
              disabled={readOnly}
              onChange={(event) =>
                onChange((row) => {
                  row.recurrence = event.target.value as "once" | "fixed";
                })
              }
            >
              <option value="once">
                Only this date (lunar: set each year)
              </option>
              <option value="fixed">Same day every year</option>
            </LiquidSelect>
          </div>
          <div className="min-w-0">
            <LiquidInput
              label="Days before (empty = default)"
              type="number"
              min={1}
              max={7}
              value={
                festival.leadDays === undefined ? "" : String(festival.leadDays)
              }
              disabled={readOnly}
              onChange={(event) =>
                onChange((row) => {
                  const value = event.target.value.trim();
                  if (value === "") delete row.leadDays;
                  else row.leadDays = Number(value);
                })
              }
            />
            <FieldNote message={err(path("leadDays"))} />
          </div>
          <div className="min-w-0">
            <LiquidInput
              label="Post time (empty = default)"
              type="time"
              value={festival.postAt ?? ""}
              disabled={readOnly}
              onChange={(event) => setText("postAt", event.target.value)}
            />
            <FieldNote message={err(path("postAt"))} />
          </div>
          <div className="min-w-0">
            <LiquidInput
              label="Creative style (optional)"
              value={festival.style ?? ""}
              maxLength={120}
              placeholder="e.g. warm family moment at dusk"
              disabled={readOnly}
              onChange={(event) => setText("style", event.target.value)}
            />
            <FieldNote message={err(path("style"))} />
          </div>
          <div className="min-w-0">
            <LiquidInput
              label="Date source (optional)"
              value={festival.dateSource ?? ""}
              maxLength={200}
              placeholder="e.g. TS govt holiday list 2027"
              disabled={readOnly}
              onChange={(event) => setText("dateSource", event.target.value)}
            />
            <FieldNote message={err(path("dateSource"))} />
          </div>
        </div>
      )}
    </div>
  );
}

function FieldNote({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-300">
      {message}
    </p>
  );
}
