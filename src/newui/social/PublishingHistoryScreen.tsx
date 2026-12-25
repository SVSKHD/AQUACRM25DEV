import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import useHoldHeight from "../../components/ui/useHoldHeight";
import { usePublishingHistoryScreen } from "../../components/tabs/usePublishingHistoryScreen";
import {
  HISTORY_STATUSES,
  STATUS_NAMES,
  type HistoryCount,
  type HistoryStatus,
} from "../../utils/publishingHistory";
import { inr } from "../../utils/intlCache";
import HistoryChart from "./history/HistoryChart";
import HistoryDrawer from "./history/HistoryDrawer";
import HistoryFilterBar from "./history/HistoryFilterBar";
import HistoryList from "./history/HistoryList";
import "../billing/invoicesScreen.css";
import "./publishingHistory.css";

function Stat({
  label,
  value,
  foot,
}: {
  label: string;
  value: number | undefined;
  foot: string;
}) {
  return (
    <li className="ni-stat">
      <p className="ni-stat-label">{label}</p>
      <p className="ni-stat-value">{value === undefined ? "–" : inr(value)}</p>
      <p className="ni-stat-foot">{foot}</p>
    </li>
  );
}

const uniqueFoot = (count: HistoryCount | undefined) =>
  count ? `from ${inr(count.content)} unique` : "\u00a0";

const STATUS_TABS: { id: "" | HistoryStatus; label: string }[] = [
  { id: "", label: "All" },
  ...HISTORY_STATUSES.map((id) => ({ id, label: STATUS_NAMES[id] })),
];

/**
 * Social → Publishing history: every original once, with its Instagram,
 * Threads and YouTube results. A record only: nothing here publishes,
 * schedules or approves.
 */
export default function PublishingHistoryScreen() {
  const s = usePublishingHistoryScreen();
  const { data } = s;
  const results = useHoldHeight(s.filterKey);
  const all = data
    ? HISTORY_STATUSES.reduce((sum, id) => sum + data.statusCounts[id], 0)
    : 0;
  const by = data?.summary.byPlatform;
  return (
    <section className="ni nhis" aria-labelledby="nhis-h">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nhis-h" className="ni-title">
            Publishing history
          </h1>
          <p className="ni-lede">
            Everything sent to Instagram, Threads and YouTube. Each video or
            picture is listed once, with its result on every platform.
          </p>
        </div>
        <div className="ni-head-actions">
          <button
            type="button"
            className="nui-pill-btn"
            disabled={!s.narrowed}
            onClick={s.reset}
          >
            Clear filters
          </button>
          <button
            type="button"
            className="nui-pill-btn"
            disabled={s.loading}
            onClick={() => void s.load()}
          >
            <RefreshCw
              aria-hidden="true"
              className={s.loading ? "ni-spin" : undefined}
            />{" "}
            Refresh
          </button>
        </div>
      </header>

      <HistoryFilterBar s={s} />

      <ul className="ni-stats is-5" aria-label="Counts">
        <Stat
          label="Unique content"
          value={data?.summary.content}
          foot="in the chosen dates"
        />
        <Stat
          label="Total publications"
          value={data?.summary.publications}
          foot={
            by
              ? `Instagram ${inr(by.instagram)}, Threads ${inr(by.threads)}, YouTube ${inr(by.youtube)}`
              : "\u00a0"
          }
        />
        <Stat
          label="Published today"
          value={data?.periods.today.publications}
          foot={uniqueFoot(data?.periods.today)}
        />
        <Stat
          label="This week"
          value={data?.periods.week.publications}
          foot={uniqueFoot(data?.periods.week)}
        />
        <Stat
          label="This month"
          value={data?.periods.month.publications}
          foot={uniqueFoot(data?.periods.month)}
        />
      </ul>

      <HistoryChart
        series={data?.series || null}
        groupBy={s.groupBy}
        onGroupBy={s.setGroupBy}
      />

      <div className="ni-tools">
        <div className="nui-segmented" role="group" aria-label="Status">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id || "all"}
              type="button"
              className="nhis-tab"
              aria-pressed={s.filters.status === tab.id}
              onClick={() => s.change({ status: tab.id })}
            >
              {tab.label}
              <span className="nhis-count">
                {data ? inr(tab.id ? data.statusCounts[tab.id] : all) : "–"}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div ref={results} aria-busy={s.loading} aria-live="polite">
        {s.error && (
          <div className="ni-alert nhis-error" role="alert">
            <span>{s.error}</span>
            <button
              type="button"
              className="ni-text-btn"
              onClick={() => void s.load()}
            >
              Try again
            </button>
          </div>
        )}
        {!data ? (
          !s.error && (
            <div className="nhis-card nhis-loading">Loading the history…</div>
          )
        ) : (
          <div className={s.loading ? "nhis-stale" : undefined}>
            {data.items.length ? (
              <HistoryList
                items={data.items}
                timeZone={s.timeZone}
                onOpen={s.setOpen}
              />
            ) : (
              <p className="ni-empty">
                {s.narrowed
                  ? "Nothing matches these filters."
                  : "Nothing was published in the last 30 days. Choose All time to see older content."}
              </p>
            )}
            {data.truncated && (
              <p className="nhis-note">
                Only the newest 5,000 posts are counted.
              </p>
            )}
            {data.pages > 1 && (
              <nav className="ni-pager" aria-label="Pages">
                <button
                  type="button"
                  className="ni-icon-btn"
                  aria-label="Previous page"
                  disabled={s.page <= 1}
                  onClick={() => s.setPage(s.page - 1)}
                >
                  <ChevronLeft aria-hidden="true" />
                </button>
                <span>
                  Page {s.page} of {data.pages}
                </span>
                <button
                  type="button"
                  className="ni-icon-btn"
                  aria-label="Next page"
                  disabled={s.page >= data.pages}
                  onClick={() => s.setPage(s.page + 1)}
                >
                  <ChevronRight aria-hidden="true" />
                </button>
              </nav>
            )}
          </div>
        )}
      </div>

      <HistoryDrawer
        record={s.open}
        timeZone={s.timeZone}
        onClose={() => s.setOpen(null)}
      />
    </section>
  );
}
