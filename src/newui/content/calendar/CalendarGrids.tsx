import { Fragment, useMemo, useState, type DragEvent } from "react";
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
    <div className="ncal-fests">
      {list.map((f) => (
        <span
          key={f.name}
          className={f.enabled ? "ncal-fest" : "ncal-fest is-off"}
          title={`${f.name}${f.enabled ? "" : " (greeting off)"}`}
        >
          <Flag aria-hidden="true" />
          <span>{f.name}</span>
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
    <div className="ncal-card ncal-month">
      <div className="ncal-weekdays">
        {WEEKDAYS.map((day) => (
          <div key={day}>{day}</div>
        ))}
      </div>
      <div className="ncal-month-grid">
        {grid.map((date) => {
          const list = byDate.get(date) || [];
          const shown = list.slice(0, 3);
          return (
            <div
              key={date}
              className={`ncal-cell${date.slice(0, 7) === month ? "" : " is-outside"}`}
            >
              <div className="ncal-cell-head">
                <button
                  type="button"
                  onClick={() => onOpenDay(date)}
                  aria-label={`Open ${dayLabel(date, { weekday: "long" })}, ${list.length} item${list.length === 1 ? "" : "s"}`}
                  aria-current={date === today ? "date" : undefined}
                  className="ncal-daynum"
                >
                  {Number(date.slice(8))}
                </button>
                {list.length > 0 && (
                  <span className="ncal-count">{list.length}</span>
                )}
              </div>
              <FestivalTags list={fests.get(date)} />
              {/* Phones: coloured dots only; the day view has the details. */}
              <div className="ncal-cell-dots" aria-hidden="true">
                {list.slice(0, 6).map((item) => (
                  <span
                    key={item.id}
                    className={`ncal-dot ${TYPE_COLORS[item.type]}${item.source === "projected" ? " is-projected" : ""}`}
                  />
                ))}
              </div>
              <div className="ncal-cell-items">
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
                  <button
                    type="button"
                    onClick={() => onOpenDay(date)}
                    className="ncal-link ncal-cell-more"
                  >
                    +{list.length - shown.length} more
                  </button>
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
      <div className="ncal-week-list">
        {days.map((date) => {
          const list = items.filter((item) => item.date === date);
          return (
            <section key={date} className="ncal-card ncal-week-day">
              <header>
                <button
                  type="button"
                  onClick={() => onOpenDay(date)}
                  aria-current={date === today ? "date" : undefined}
                  className="ncal-dayname"
                >
                  {dayLabel(date)}
                </button>
                <FestivalTags list={fests.get(date)} />
              </header>
              {list.length === 0 ? (
                <p className="ncal-none">Nothing planned.</p>
              ) : (
                list.map((item) => (
                  <CalendarItemChip
                    key={item.id}
                    item={item}
                    timeZone={timeZone}
                    onOpen={onOpen}
                  />
                ))
              )}
            </section>
          );
        })}
      </div>

      {/* Desktop: time slots by hour, columns per day; drag to reschedule. */}
      <div className="ncal-card ncal-week">
        <div className="ncal-week-grid">
          <div className="ncal-week-head" />
          {days.map((date) => (
            <div key={date} className="ncal-week-head">
              <button
                type="button"
                onClick={() => onOpenDay(date)}
                aria-current={date === today ? "date" : undefined}
                className="ncal-dayname"
              >
                {dayLabel(date)}
              </button>
              <FestivalTags list={fests.get(date)} />
            </div>
          ))}
          {cells.hours.map((hour) => (
            <Fragment key={hour}>
              <div className="ncal-hour">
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
                    className={`ncal-slot${dragOver === key ? " is-over" : ""}`}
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
            </Fragment>
          ))}
        </div>
      </div>
      <p className="ncal-note ncal-week-hint">
        Drag a scheduled post or a blog slot to another time to move it;
        you&apos;ll be asked to confirm. Without a mouse, open the item and use
        its time controls.
      </p>
    </>
  );
}

// ---------------------------------------------------------------- Day

const EVENT_TONE: Record<string, string> = {
  generate: " is-info",
  review: " is-warn",
  render: " is-info",
  publish: " is-good",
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
    <div className="ncal-card ncal-day">
      {todays.length > 0 && (
        <div className="ncal-day-fests">
          <FestivalTags list={todays} />
        </div>
      )}
      {rows.length === 0 ? (
        <p className="ncal-none">
          Nothing happens on this day with the current filters.
        </p>
      ) : (
        <ol className="ncal-day-hours">
          {HOURS.filter((h) => byHour.has(h)).map((hour) => (
            <li key={hour}>
              <span className="ncal-hour">
                {String(hour).padStart(2, "0")}:00
              </span>
              <div className="ncal-day-rows">
                {byHour.get(hour)!.map((row) => (
                  <div
                    key={`${row.item.id}-${row.kind}`}
                    className="ncal-day-row"
                  >
                    <span className={`ncal-event${EVENT_TONE[row.kind] || ""}`}>
                      {timeLabel(row.at, timeZone)} · {row.label}
                    </span>
                    <CalendarItemChip
                      item={row.item}
                      timeZone={timeZone}
                      onOpen={onOpen}
                      showTime={false}
                    />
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
