import { useMemo } from "react";
import { AlertTriangle } from "lucide-react";
import { LiquidBadge, LiquidButton, LiquidPlainButton } from "../../ui/liquid";
import {
  CERTAINTY_LABELS,
  PLATFORM_LABELS,
  STAGES,
  STAGE_LABELS,
  STAGE_TONES,
  TYPE_COLORS,
  TYPE_LABELS,
  costSummary,
  dateTimeLabel,
  dayLabel,
  groupByDate,
  timeLabel,
  type CalendarItem,
} from "../../../utils/contentCalendar";

// One row of a list: what it is, when, where it goes, its state and cost.
export function ItemRow({
  item,
  timeZone,
  onOpen,
  showDate = false,
}: {
  item: CalendarItem;
  timeZone: string;
  onOpen: (item: CalendarItem) => void;
  showDate?: boolean;
}) {
  const projected = item.source === "projected";
  return (
    <LiquidPlainButton
      type="button"
      onClick={() => onOpen(item)}
      className={`grid w-full min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-500 sm:grid-cols-[4.5rem_minmax(0,1fr)_auto] ${
        projected
          ? "border-dashed border-slate-300 hover:bg-slate-50 dark:border-white/15 dark:hover:bg-white/[0.04]"
          : "border-slate-200 bg-white hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]"
      }`}
    >
      <span className="flex items-center gap-1.5 text-xs tabular-nums text-slate-500 dark:text-white/50">
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full ${TYPE_COLORS[item.type]} ${projected ? "opacity-60" : ""}`}
        />
        {showDate && item.at
          ? dateTimeLabel(item.at, timeZone)
          : timeLabel(item.at, timeZone)}
      </span>
      <span className="min-w-0">
        <span
          className={`block truncate text-sm font-semibold text-slate-900 dark:text-white ${item.stage === "cancelled" ? "line-through opacity-70" : ""}`}
        >
          {item.title}
        </span>
        <span className="block truncate text-xs text-slate-500 dark:text-white/50">
          {[
            TYPE_LABELS[item.type],
            item.platforms.map((p) => PLATFORM_LABELS[p]).join(", "),
            item.festival,
            item.publishBasis === "suggested" && item.publishAt
              ? `suggested ${timeLabel(item.publishAt, timeZone)}`
              : null,
            costSummary(item.cost),
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      <span className="col-span-2 flex flex-wrap items-center gap-1 sm:col-span-1 sm:justify-end">
        <LiquidBadge
          className={`border text-[11px] ${STAGE_TONES[item.stage]}`}
        >
          {STAGE_LABELS[item.stage]}
        </LiquidBadge>
        {/* "Finished" adds nothing next to Published / Failed / Skipped. */}
        {item.certainty !== "done" && (
          <LiquidBadge className="text-[11px]">
            {CERTAINTY_LABELS[item.certainty]}
          </LiquidBadge>
        )}
        {item.failure && (
          <AlertTriangle
            className="h-4 w-4 text-rose-600 dark:text-rose-300"
            aria-label="Has an error"
          />
        )}
      </span>
    </LiquidPlainButton>
  );
}

// ---------------------------------------------------------------- Agenda

export function AgendaView({
  items,
  timeZone,
  onOpen,
}: {
  items: CalendarItem[];
  timeZone: string;
  onOpen: (item: CalendarItem) => void;
}) {
  const groups = useMemo(
    () =>
      [...groupByDate(items).entries()].sort(([a], [b]) => a.localeCompare(b)),
    [items],
  );
  if (!groups.length)
    return (
      <p className="rounded-2xl border border-slate-200 p-6 text-sm text-slate-500 dark:border-white/10 dark:text-white/50">
        Nothing in this range with the current filters.
      </p>
    );
  return (
    <div className="space-y-4">
      {groups.map(([date, list]) => (
        <section key={date} aria-label={dayLabel(date, { weekday: "long" })}>
          <h3 className="sticky top-0 z-[1] mb-2 bg-white/90 py-1 text-xs font-bold text-slate-600 backdrop-blur-sm dark:bg-slate-950/80 dark:text-white/60">
            {dayLabel(date, { weekday: "long" })} · {list.length}
          </h3>
          <div className="flex flex-col gap-1.5">
            {list.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                timeZone={timeZone}
                onOpen={onOpen}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Pipeline

export function PipelineView({
  items,
  timeZone,
  onOpen,
}: {
  items: CalendarItem[];
  timeZone: string;
  onOpen: (item: CalendarItem) => void;
}) {
  const columns = useMemo(
    () =>
      STAGES.map((stage) => ({
        stage,
        list: items.filter((item) => item.stage === stage),
      })),
    [items],
  );
  return (
    <div className="-mx-1 overflow-x-auto pb-2">
      <div className="flex min-w-max gap-3 px-1">
        {columns.map(({ stage, list }) => (
          <section
            key={stage}
            aria-label={`${STAGE_LABELS[stage]}: ${list.length}`}
            className="flex w-60 shrink-0 flex-col rounded-2xl border border-slate-200 bg-slate-50/60 dark:border-white/10 dark:bg-white/[0.02]"
          >
            <header className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 dark:border-white/10">
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STAGE_TONES[stage]}`}
              >
                {STAGE_LABELS[stage]}
              </span>
              <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-white/50">
                {list.length}
              </span>
            </header>
            <div className="flex max-h-[32rem] flex-col gap-1.5 overflow-y-auto p-2">
              {list.length === 0 ? (
                <p className="px-1 py-2 text-xs text-slate-400 dark:text-white/35">
                  None
                </p>
              ) : (
                list.map((item) => (
                  <LiquidPlainButton
                    key={item.id}
                    type="button"
                    onClick={() => onOpen(item)}
                    className={`rounded-lg border px-2 py-1.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-500 ${
                      item.source === "projected"
                        ? "border-dashed border-slate-300 dark:border-white/15"
                        : "border-slate-200 bg-white hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-white/50">
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 rounded-full ${TYPE_COLORS[item.type]}`}
                      />
                      {TYPE_LABELS[item.type]}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-xs font-semibold text-slate-900 dark:text-white">
                      {item.title}
                    </span>
                    <span className="mt-0.5 block text-[11px] tabular-nums text-slate-500 dark:text-white/45">
                      {dateTimeLabel(item.at, timeZone)}
                    </span>
                  </LiquidPlainButton>
                ))
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- History

export function HistoryView({
  items,
  timeZone,
  hasMore,
  page,
  loading,
  onPage,
  onOpen,
}: {
  items: CalendarItem[];
  timeZone: string;
  hasMore: boolean;
  page: number;
  loading: boolean;
  onPage: (page: number) => void;
  onOpen: (item: CalendarItem) => void;
}) {
  return (
    <div className="space-y-3">
      {items.length === 0 && !loading ? (
        <p className="rounded-2xl border border-slate-200 p-6 text-sm text-slate-500 dark:border-white/10 dark:text-white/50">
          No finished content with the current filters.
        </p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {items.map((item) => (
            <div key={item.id} className="min-w-0">
              <ItemRow
                item={{ ...item, at: item.finishedAt || item.at }}
                timeZone={timeZone}
                onOpen={onOpen}
                showDate
              />
              {item.failure && (
                <p className="ml-3 mt-1 border-l-2 border-rose-300 pl-3 text-xs text-rose-800 dark:border-rose-400/40 dark:text-rose-200">
                  {[item.failure.stage, item.failure.code]
                    .filter(Boolean)
                    .join(" · ")}
                  : {item.failure.message}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <LiquidButton
          type="button"
          variant="soft"
          disabled={page <= 1 || loading}
          onClick={() => onPage(page - 1)}
        >
          Newer
        </LiquidButton>
        <span className="text-xs text-slate-500 dark:text-white/50">
          Page {page}
        </span>
        <LiquidButton
          type="button"
          variant="soft"
          disabled={!hasMore || loading}
          onClick={() => onPage(page + 1)}
        >
          Older
        </LiquidButton>
      </div>
    </div>
  );
}
