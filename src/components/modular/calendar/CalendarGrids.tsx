import { useMemo, useState, type DragEvent } from "react";
import { Flag } from "lucide-react";
import CalendarItemChip from "./CalendarItemChip";
import {
  TYPE_COLORS,
  dayLabel,
  groupByDate,
  itemActions,
  localDateOf,
  localMinutesOf,
  monthGrid,
  timeLabel,
  weekDays,
  type CalendarItem,
  type FestivalMarker,
} from "../../../utils/contentCalendar";
import { LiquidPlainButton } from "../../ui/liquid";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DRAG_TYPE = "application/x-aquacrm-calendar-item";

/** Items that can be moved by dragging (posts with a publish time, blog slots). */
export const canDrag = (item: CalendarItem) => {
  const actions = itemActions(item);
  return (
    actions.includes("reschedule-post") || actions.includes("move-occurrence")
  );
};

const festivalsByDate = (festivals: FestivalMarker[]) => {
  const map = new Map<string, FestivalMarker[]>();
  for (const f of festivals) {
    if (!map.has(f.date)) map.set(f.date, []);
    map.get(f.date)!.push(f);
  }
  return map;
};

function FestivalTags({ list }: { list: FestivalMarker[] | undefined }) {
  if (!list?.length) return null;
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      {list.map((f) => (
        <span
          key={f.name}
          className={`flex min-w-0 items-center gap-1 truncate text-[11px] font-semibold ${
            f.enabled
              ? "text-rose-700 dark:text-rose-300"
              : "text-slate-400 line-through dark:text-white/35"
          }`}
          title={`${f.name}${f.enabled ? "" : " (greeting off)"}`}
        >
          <Flag className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span className="truncate">{f.name}</span>
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Month

export function MonthView({
  anchor,
  today,
  items,
  festivals,
  timeZone,
  onOpen,
  onOpenDay,
}: {
  anchor: string;
  today: string;
  items: CalendarItem[];
  festivals: FestivalMarker[];
  timeZone: string;
  onOpen: (item: CalendarItem) => void;
  onOpenDay: (date: string) => void;
}) {
  const grid = useMemo(() => monthGrid(anchor), [anchor]);
  const byDate = useMemo(() => groupByDate(items), [items]);
  const fests = useMemo(() => festivalsByDate(festivals), [festivals]);
  const month = anchor.slice(0, 7);
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10">
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-[11px] font-semibold text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-white/50">
        {WEEKDAYS.map((day) => (
          <div key={day} className="py-2">
            {day}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {grid.map((date) => {
          const list = byDate.get(date) || [];
          const inMonth = date.slice(0, 7) === month;
          const shown = list.slice(0, 3);
          return (
            <div
              key={date}
              className={`flex min-h-[4.5rem] min-w-0 flex-col gap-1 border-b border-r border-slate-100 p-1 sm:min-h-[7.5rem] sm:p-1.5 dark:border-white/[0.06] ${
                inMonth ? "" : "bg-slate-50/60 dark:bg-black/20"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <LiquidPlainButton
                  type="button"
                  onClick={() => onOpenDay(date)}
                  aria-label={`Open ${dayLabel(date, { weekday: "long" })}, ${list.length} item${list.length === 1 ? "" : "s"}`}
                  className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-500 ${
                    date === today
                      ? "bg-cyan-600 font-bold text-white"
                      : inMonth
                        ? "font-semibold text-slate-800 hover:bg-slate-100 dark:text-white/85 dark:hover:bg-white/10"
                        : "text-slate-400 dark:text-white/35"
                  }`}
                >
                  {Number(date.slice(8))}
                </LiquidPlainButton>
                {list.length > 0 && (
                  <span className="rounded-full bg-slate-100 px-1.5 text-[10px] font-semibold tabular-nums text-slate-600 dark:bg-white/10 dark:text-white/60">
                    {list.length}
                  </span>
                )}
              </div>
              <FestivalTags list={fests.get(date)} />
              {/* Phones: coloured dots only; the day view has the details. */}
              <div
                className="flex flex-wrap gap-0.5 sm:hidden"
                aria-hidden="true"
              >
                {list.slice(0, 6).map((item) => (
                  <span
                    key={item.id}
                    className={`h-1.5 w-1.5 rounded-full ${TYPE_COLORS[item.type]} ${item.source === "projected" ? "opacity-50" : ""}`}
                  />
                ))}
              </div>
              <div className="hidden min-w-0 flex-col gap-0.5 sm:flex">
                {shown.map((item) => (
                  <CalendarItemChip
                    key={item.id}
                    item={item}
                    timeZone={timeZone}
                    onOpen={onOpen}
                    compact
                  />
                ))}
                {list.length > shown.length && (
                  <LiquidPlainButton
                    type="button"
                    onClick={() => onOpenDay(date)}
                    className="rounded px-1 text-left text-[11px] font-semibold text-cyan-700 hover:underline dark:text-cyan-300"
                  >
                    +{list.length - shown.length} more
                  </LiquidPlainButton>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Week

const HOURS = Array.from({ length: 24 }, (_, h) => h);

export function WeekView({
  anchor,
  today,
  items,
  festivals,
  timeZone,
  onOpen,
  onOpenDay,
  onDropItem,
}: {
  anchor: string;
  today: string;
  items: CalendarItem[];
  festivals: FestivalMarker[];
  timeZone: string;
  onOpen: (item: CalendarItem) => void;
  onOpenDay: (date: string) => void;
  /** Drag and drop: the item, the target day and hour. */
  onDropItem: (item: CalendarItem, date: string, hour: number) => void;
}) {
  const days = useMemo(() => weekDays(anchor), [anchor]);
  const fests = useMemo(() => festivalsByDate(festivals), [festivals]);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const byId = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items],
  );
  // Hours shown: business hours plus any hour that has something.
  const cells = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    const hours = new Set<number>([6, 8, 10, 12, 14, 16, 18, 20]);
    for (const item of items) {
      if (!item.at || !item.date) continue;
      const hour = Math.floor(localMinutesOf(item.at, timeZone) / 60);
      const date = localDateOf(item.at, timeZone);
      hours.add(hour);
      const key = `${date}|${hour}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(item);
    }
    return { map, hours: HOURS.filter((h) => hours.has(h)) };
  }, [items, timeZone]);

  const startDrag = (
    event: DragEvent<HTMLButtonElement>,
    item: CalendarItem,
  ) => {
    event.dataTransfer.setData(DRAG_TYPE, item.id);
    event.dataTransfer.effectAllowed = "move";
  };
  const drop = (
    event: DragEvent<HTMLDivElement>,
    date: string,
    hour: number,
  ) => {
    event.preventDefault();
    setDragOver(null);
    const item = byId.get(event.dataTransfer.getData(DRAG_TYPE));
    if (item) onDropItem(item, date, hour);
  };

  return (
    <>
      {/* Phones and narrow screens: one list per day. */}
      <div className="space-y-3 lg:hidden">
        {days.map((date) => {
          const list = items.filter((item) => item.date === date);
          return (
            <section
              key={date}
              className="rounded-2xl border border-slate-200 p-3 dark:border-white/10"
            >
              <header className="mb-2 flex items-center justify-between gap-2">
                <LiquidPlainButton
                  type="button"
                  onClick={() => onOpenDay(date)}
                  className={`text-sm font-bold ${date === today ? "text-cyan-700 dark:text-cyan-300" : "text-slate-900 dark:text-white"}`}
                >
                  {dayLabel(date)}
                </LiquidPlainButton>
                <FestivalTags list={fests.get(date)} />
              </header>
              {list.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-white/45">
                  Nothing planned.
                </p>
              ) : (
                <div className="flex flex-col gap-1">
                  {list.map((item) => (
                    <CalendarItemChip
                      key={item.id}
                      item={item}
                      timeZone={timeZone}
                      onOpen={onOpen}
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Desktop: time slots by hour, columns per day; drag to reschedule. */}
      <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 lg:block dark:border-white/10">
        <div className="grid min-w-[56rem] grid-cols-[3.5rem_repeat(7,minmax(0,1fr))]">
          <div className="border-b border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/[0.03]" />
          {days.map((date) => (
            <div
              key={date}
              className="min-w-0 border-b border-l border-slate-200 bg-slate-50 px-2 py-2 dark:border-white/10 dark:bg-white/[0.03]"
            >
              <LiquidPlainButton
                type="button"
                onClick={() => onOpenDay(date)}
                className={`text-xs font-bold ${date === today ? "text-cyan-700 dark:text-cyan-300" : "text-slate-800 dark:text-white/85"}`}
              >
                {dayLabel(date)}
              </LiquidPlainButton>
              <FestivalTags list={fests.get(date)} />
            </div>
          ))}
          {cells.hours.map((hour) => (
            <div key={hour} className="contents">
              <div className="border-b border-slate-100 px-2 py-1.5 text-right text-[11px] tabular-nums text-slate-400 dark:border-white/[0.06] dark:text-white/40">
                {String(hour).padStart(2, "0")}:00
              </div>
              {days.map((date) => {
                const key = `${date}|${hour}`;
                const list = cells.map.get(key) || [];
                return (
                  <div
                    key={key}
                    onDragOver={(event) => {
                      if (event.dataTransfer.types.includes(DRAG_TYPE)) {
                        event.preventDefault();
                        setDragOver(key);
                      }
                    }}
                    onDragLeave={() =>
                      setDragOver((current) =>
                        current === key ? null : current,
                      )
                    }
                    onDrop={(event) => drop(event, date, hour)}
                    className={`flex min-h-[2.5rem] min-w-0 flex-col gap-0.5 border-b border-l border-slate-100 p-1 dark:border-white/[0.06] ${
                      dragOver === key
                        ? "bg-cyan-50 ring-2 ring-inset ring-cyan-400 dark:bg-cyan-400/10"
                        : ""
                    }`}
                  >
                    {list.map((item) => (
                      <CalendarItemChip
                        key={item.id}
                        item={item}
                        timeZone={timeZone}
                        onOpen={onOpen}
                        compact
                        draggable={canDrag(item)}
                        onDragStart={startDrag}
                      />
                    ))}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-2 hidden text-xs text-slate-500 lg:block dark:text-white/45">
        Drag a scheduled post or a blog slot to another time to move it; you'll
        be asked to confirm. Without a mouse, open the item and use its time
        controls.
      </p>
    </>
  );
}

// ---------------------------------------------------------------- Day

const EVENT_LABEL_TONE: Record<string, string> = {
  generate: "text-cyan-700 dark:text-cyan-300",
  deadline: "text-slate-600 dark:text-white/60",
  review: "text-amber-700 dark:text-amber-300",
  render: "text-cyan-700 dark:text-cyan-300",
  publish: "text-emerald-700 dark:text-emerald-300",
};

export function DayTimeline({
  date,
  items,
  festivals,
  timeZone,
  onOpen,
}: {
  date: string;
  items: CalendarItem[];
  festivals: FestivalMarker[];
  timeZone: string;
  onOpen: (item: CalendarItem) => void;
}) {
  // Every activity of the day (generation, review, render, publish) at its
  // hour, not only the item's main time.
  const rows = useMemo(() => {
    const list: {
      at: string;
      label: string;
      kind: string;
      item: CalendarItem;
    }[] = [];
    for (const item of items)
      for (const event of item.events)
        if (localDateOf(event.at, timeZone) === date)
          list.push({
            at: event.at,
            label: event.label,
            kind: event.kind,
            item,
          });
    return list.sort((a, b) => a.at.localeCompare(b.at));
  }, [items, date, timeZone]);
  const byHour = useMemo(() => {
    const map = new Map<number, typeof rows>();
    for (const row of rows) {
      const hour = Math.floor(localMinutesOf(row.at, timeZone) / 60);
      if (!map.has(hour)) map.set(hour, []);
      map.get(hour)!.push(row);
    }
    return map;
  }, [rows, timeZone]);
  const todays = festivals.filter((f) => f.date === date);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-white/10">
      {todays.length > 0 && (
        <div className="border-b border-slate-200 px-4 py-2 dark:border-white/10">
          <FestivalTags list={todays} />
        </div>
      )}
      {rows.length === 0 ? (
        <p className="p-6 text-sm text-slate-500 dark:text-white/50">
          Nothing happens on this day with the current filters.
        </p>
      ) : (
        <ol className="divide-y divide-slate-100 dark:divide-white/[0.06]">
          {HOURS.filter((h) => byHour.has(h)).map((hour) => (
            <li
              key={hour}
              className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-2 px-3 py-2"
            >
              <span className="pt-1 text-right text-xs tabular-nums text-slate-400 dark:text-white/40">
                {String(hour).padStart(2, "0")}:00
              </span>
              <div className="flex min-w-0 flex-col gap-1.5">
                {byHour.get(hour)!.map((row) => (
                  <div
                    key={`${row.item.id}-${row.kind}`}
                    className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3"
                  >
                    <span
                      className={`w-36 shrink-0 text-xs font-semibold ${EVENT_LABEL_TONE[row.kind] || ""}`}
                    >
                      {timeLabel(row.at, timeZone)} · {row.label}
                    </span>
                    <div className="min-w-0 flex-1">
                      <CalendarItemChip
                        item={row.item}
                        timeZone={timeZone}
                        onOpen={onOpen}
                        showTime={false}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
