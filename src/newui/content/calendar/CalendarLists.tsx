import { useMemo } from "react";
import { AlertTriangle } from "lucide-react";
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
    <button
      type="button"
      onClick={() => onOpen(item)}
      className={[
        "ncal-row",
        projected && "is-projected",
        showDate && "has-date",
        item.stage === "cancelled" && "is-cancelled",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="ncal-row-time">
        <span
          aria-hidden="true"
          className={`ncal-dot ${TYPE_COLORS[item.type]}`}
        />
        {showDate && item.at
          ? dateTimeLabel(item.at, timeZone)
          : timeLabel(item.at, timeZone)}
      </span>
      <span className="ncal-row-text">
        <span className="ncal-row-title">{item.title}</span>
        <span className="ncal-row-meta">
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
      <span className="ncal-row-state">
        {item.failure && (
          <AlertTriangle className="ncal-row-error" aria-label="Has an error" />
        )}
        {/* "Finished" adds nothing next to Published / Failed / Skipped. */}
        {item.certainty !== "done" && (
          <span className="ncal-certainty">
            {CERTAINTY_LABELS[item.certainty]}
          </span>
        )}
        <span className={`ni-chip ${STAGE_TONES[item.stage]}`}>
          {STAGE_LABELS[item.stage]}
        </span>
      </span>
    </button>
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
      <p className="ni-empty">
        Nothing in this range with the current filters.
      </p>
    );
  return (
    <div className="ncal-agenda">
      {groups.map(([date, list]) => (
        <section key={date} aria-label={dayLabel(date, { weekday: "long" })}>
          <h3>
            {dayLabel(date, { weekday: "long" })}{" "}
            <span className="ncal-count">{list.length}</span>
          </h3>
          <div className="ncal-rows">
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
    <div
      className="ncal-pipeline"
      tabIndex={0}
      role="group"
      aria-label="Stages"
    >
      {columns.map(({ stage, list }) => (
        <section
          key={stage}
          aria-label={`${STAGE_LABELS[stage]}: ${list.length}`}
          className="ncal-card ncal-stage"
        >
          <header>
            <span className={`ni-chip ${STAGE_TONES[stage]}`}>
              {STAGE_LABELS[stage]}
            </span>
            <span className="ncal-count">{list.length}</span>
          </header>
          <div className="ncal-stage-items">
            {list.length === 0 ? (
              <p className="ncal-none">None</p>
            ) : (
              list.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpen(item)}
                  className={`ncal-stage-item${item.source === "projected" ? " is-projected" : ""}`}
                >
                  <span className="ncal-stage-type">
                    <span
                      aria-hidden="true"
                      className={`ncal-dot ${TYPE_COLORS[item.type]}`}
                    />
                    {TYPE_LABELS[item.type]}
                  </span>
                  <span className="ncal-stage-title">{item.title}</span>
                  <span className="ncal-stage-time">
                    {dateTimeLabel(item.at, timeZone)}
                  </span>
                </button>
              ))
            )}
          </div>
        </section>
      ))}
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
    <>
      {items.length === 0 && !loading ? (
        <p className="ni-empty">
          No finished content with the current filters.
        </p>
      ) : (
        <div className="ncal-rows">
          {items.map((item) => (
            <div key={item.id}>
              <ItemRow
                item={{ ...item, at: item.finishedAt || item.at }}
                timeZone={timeZone}
                onOpen={onOpen}
                showDate
              />
              {item.failure && (
                <p className="ncal-failure">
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
      <div className="ni-pager">
        <button
          type="button"
          className="nui-pill-btn"
          disabled={page <= 1 || loading}
          onClick={() => onPage(page - 1)}
        >
          Newer
        </button>
        <span>Page {page}</span>
        <button
          type="button"
          className="nui-pill-btn"
          disabled={!hasMore || loading}
          onClick={() => onPage(page + 1)}
        >
          Older
        </button>
      </div>
    </>
  );
}
