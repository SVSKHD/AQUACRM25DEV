import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Plus,
  RefreshCw,
} from "lucide-react";
import useHoldHeight from "../../components/ui/useHoldHeight";
import { ContentCalendarDialogs } from "../../components/tabs/ContentCalendarDialogs";
import {
  useContentCalendarScreen,
  type ContentCalendarScreenState,
} from "../../components/tabs/useContentCalendarScreen";
import {
  CALENDAR_VIEWS,
  HORIZONS,
  MAX_RANGE_DAYS,
  TYPE_COLORS,
  TYPE_LABELS,
  addDays,
  type ItemType,
} from "../../utils/contentCalendar";
import CalendarBudget from "./calendar/CalendarBudget";
import CalendarFilterBar from "./calendar/CalendarFilterBar";
import { DayTimeline, MonthView, WeekView } from "./calendar/CalendarGrids";
import {
  AgendaView,
  HistoryView,
  PipelineView,
} from "./calendar/CalendarLists";
import CalendarOverview from "./calendar/CalendarOverview";
import "../billing/invoicesScreen.css";
import "./calendarScreen.css";

/** Earlier / Today / Later, the period shown, and how many days ahead. */
function PeriodBar({ s }: { s: ContentCalendarScreenState }) {
  const { custom } = s;
  return (
    <div className="ncal-period">
      <div className="ncal-steps">
        <button
          type="button"
          className="ni-icon-btn"
          aria-label="Earlier"
          onClick={() => s.step(-1)}
          disabled={Boolean(custom)}
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        <button type="button" className="nui-pill-btn" onClick={s.goToday}>
          Today
        </button>
        <button
          type="button"
          className="ni-icon-btn"
          aria-label="Later"
          onClick={() => s.step(1)}
          disabled={Boolean(custom)}
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
      <h2 className="ncal-period-label" aria-live="polite">
        {s.navLabel}
      </h2>
      {s.hasHorizon && (
        <div className="ncal-horizon">
          {custom && (
            <>
              <label className="ni-filter ncal-date">
                <span className="ni-filter-label">From:</span>
                <input
                  type="date"
                  aria-label="From"
                  value={custom.from}
                  onChange={(event) =>
                    event.target.value &&
                    s.setCustom({ ...custom, from: event.target.value })
                  }
                />
              </label>
              <label className="ni-filter ncal-date">
                <span className="ni-filter-label">To:</span>
                <input
                  type="date"
                  aria-label="To"
                  value={custom.to}
                  min={custom.from}
                  max={addDays(custom.from, MAX_RANGE_DAYS - 1)}
                  onChange={(event) =>
                    event.target.value &&
                    s.setCustom({ ...custom, to: event.target.value })
                  }
                />
              </label>
            </>
          )}
          <label className="ni-filter ncal-select">
            <span className="ni-filter-label">Show:</span>
            <select
              aria-label="Days ahead"
              value={custom ? "custom" : String(s.horizon)}
              onChange={(event) => s.pickHorizon(event.target.value)}
            >
              {HORIZONS.map((days) => (
                <option key={days} value={days}>
                  {days} days
                </option>
              ))}
              <option value="custom">Custom</option>
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
        </div>
      )}
    </div>
  );
}

function ColourKey() {
  return (
    <ul className="ncal-key" aria-label="Colour key">
      {(Object.keys(TYPE_LABELS) as ItemType[]).map((type) => (
        <li key={type}>
          <span
            aria-hidden="true"
            className={`ncal-dot ${TYPE_COLORS[type]}`}
          />
          {TYPE_LABELS[type]}
        </li>
      ))}
      <li>
        <span aria-hidden="true" className="ncal-key-projected" />
        Projected
      </li>
    </ul>
  );
}

/** The chosen view, or a placeholder until its first answer arrives. */
function Results({ s }: { s: ContentCalendarScreenState }) {
  const { view, range, items, timeZone, anchor, today } = s;
  const ref = useHoldHeight<HTMLDivElement>(s.resultKey);
  const open = s.setOpenItem;

  let body: React.ReactNode = null;
  if (view === "overview")
    body = s.overview && (
      <CalendarOverview
        overview={s.overview}
        onOpen={open}
        onOpenDay={s.openDay}
      />
    );
  else if (view === "budget")
    body = s.budget && (
      <CalendarBudget
        budget={s.budget}
        horizon={s.horizon}
        onHorizon={s.setHorizon}
      />
    );
  else if (view === "history")
    body = s.history && (
      <HistoryView
        items={s.history.items}
        timeZone={timeZone}
        hasMore={s.history.hasMore}
        page={s.historyPage}
        loading={s.loading}
        onPage={s.setHistoryPage}
        onOpen={open}
      />
    );
  else if (range)
    body =
      view === "month" ? (
        <MonthView
          anchor={anchor}
          today={today}
          items={items}
          festivals={range.festivals}
          timeZone={timeZone}
          onOpen={open}
          onOpenDay={s.openDay}
        />
      ) : view === "week" ? (
        <WeekView
          anchor={anchor}
          today={today}
          items={items}
          festivals={range.festivals}
          timeZone={timeZone}
          onOpen={open}
          onOpenDay={s.openDay}
          onDropItem={s.dropItem}
        />
      ) : view === "day" ? (
        <DayTimeline
          date={anchor}
          items={items}
          festivals={range.festivals}
          timeZone={timeZone}
          onOpen={open}
        />
      ) : view === "agenda" ? (
        <AgendaView items={items} timeZone={timeZone} onOpen={open} />
      ) : (
        <PipelineView items={items} timeZone={timeZone} onOpen={open} />
      );

  return (
    <div ref={ref} aria-busy={s.loading}>
      {body ||
        (s.loading && (
          <p className="ncal-loading" role="status">
            Loading…
          </p>
        ))}
      {s.isDated && range && range.total > range.items.length && (
        <p className="ncal-note">
          Showing {range.items.length} of {range.total}; narrow the filters to
          see the rest.
        </p>
      )}
    </div>
  );
}

/**
 * Content → Calendar: every blog, post, Reel, Story and festival greeting in
 * eight views, with the schedule's forecast and the picture budget. State and
 * requests are in useContentCalendarScreen, drawers in ContentCalendarDialogs.
 */
export default function ContentCalendarScreen() {
  const s = useContentCalendarScreen();
  const { view, enabled, loading } = s;
  const paused = enabled === false;

  return (
    <section className="ni" aria-labelledby="ncal-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="ncal-title" className="ni-title">
            Content calendar
          </h1>
          <p className="ni-lede ncal-lede">
            Every blog, post, Reel, Story, Threads post and festival greeting:
            what was made, what runs now and what the schedule makes next, with
            its cost. Projected items are estimates; nothing is made or paid for
            until its time.
          </p>
        </div>
        <div className="ni-head-actions">
          <button
            type="button"
            className="nui-pill-btn ncal-refresh"
            onClick={() => void s.load()}
            disabled={loading}
          >
            <RefreshCw
              aria-hidden="true"
              className={loading ? "ni-spin" : undefined}
            />
            {loading ? "Loading…" : "Refresh"}
          </button>
          {s.manage && (
            <button
              type="button"
              className="nui-pill-btn ncal-toggle"
              onClick={() => void s.askToggle(paused)}
              disabled={enabled === undefined}
            >
              {paused ? (
                <Play aria-hidden="true" />
              ) : (
                <Pause aria-hidden="true" />
              )}
              {paused ? "Resume automation" : "Pause automation"}
            </button>
          )}
          {s.manage && (
            <button
              type="button"
              className="nui-pill-btn is-primary"
              onClick={s.openStudio}
            >
              <Plus aria-hidden="true" /> New studio post
            </button>
          )}
        </div>
      </header>

      <div className="ni-tools ncal-views">
        <div className="nui-segmented" role="group" aria-label="Calendar views">
          {CALENDAR_VIEWS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => s.setView(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {view !== "overview" && view !== "budget" && (
        <CalendarFilterBar
          filters={s.filters}
          festivals={s.festivalNames}
          onChange={s.setFilters}
        />
      )}
      {s.isDated && <PeriodBar s={s} />}
      {["month", "week", "day"].includes(view) && <ColourKey />}

      {s.error && (
        <p className="ncal-alert is-bad" role="alert">
          <AlertTriangle aria-hidden="true" />
          <span>
            <strong>Couldn&apos;t load the calendar.</strong> {s.error}
          </span>
        </p>
      )}

      {/* Another view starts with its own height. */}
      <Results key={view} s={s} />

      <ContentCalendarDialogs s={s} />
    </section>
  );
}
