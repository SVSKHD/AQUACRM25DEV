import type { ReactNode } from "react";
import { AlertTriangle, Flag } from "lucide-react";
import { ItemRow } from "./CalendarLists";
import { BudgetAlerts, LimitMeter, Stat } from "./CalendarBudget";
import {
  categoryLabel,
  dayLabel,
  usd,
  type CalendarItem,
  type CalendarOverview as Overview,
} from "../../../utils/contentCalendar";

function Block({
  title,
  count,
  children,
  empty,
}: {
  title: string;
  count?: number;
  children: ReactNode;
  empty: boolean;
}) {
  return (
    <section className="ncal-card ncal-block">
      <h2 className="ncal-block-title">
        {title}
        {count !== undefined && <span className="ncal-count">{count}</span>}
      </h2>
      {empty ? <p className="ncal-none">Nothing here.</p> : children}
    </section>
  );
}

const List = ({
  items,
  timeZone,
  onOpen,
  showDate,
  max = 8,
}: {
  items: CalendarItem[];
  timeZone: string;
  onOpen: (item: CalendarItem) => void;
  showDate?: boolean;
  max?: number;
}) => (
  <div className="ncal-rows">
    {items.slice(0, max).map((item) => (
      <ItemRow
        key={item.id}
        item={item}
        timeZone={timeZone}
        onOpen={onOpen}
        showDate={showDate}
      />
    ))}
    {items.length > max && (
      <p className="ncal-note">and {items.length - max} more</p>
    )}
  </div>
);

export default function CalendarOverview({
  overview,
  onOpen,
  onOpenDay,
}: {
  overview: Overview;
  onOpen: (item: CalendarItem) => void;
  onOpenDay: (date: string) => void;
}) {
  const tz = overview.timezone;
  const b = overview.budget;
  const waiting =
    overview.awaitingApproval.posts + overview.awaitingApproval.blogs;
  return (
    <div className="ncal-stack">
      {!overview.enabled && (
        <p className="ncal-alert is-warn">
          <AlertTriangle aria-hidden="true" />
          <span>
            Automation is off: nothing new is generated and no future jobs are
            projected.
          </span>
        </p>
      )}
      <BudgetAlerts alerts={b.alerts} />
      <ul className="ni-stats is-5 ncal-stats" aria-label="At a glance">
        <Stat label="Today" value={overview.todayItems.length} />
        <Stat label="Running now" value={overview.running.length} />
        <Stat
          label="Awaiting approval"
          value={waiting}
          tone={waiting ? "is-warn" : ""}
        />
        <Stat
          label="Failed (7 days)"
          value={overview.failed.length}
          tone={overview.failed.length ? "is-bad" : ""}
        />
        <Stat
          label={`Next ${b.forecast.days} days`}
          value={`≈ ${usd(b.forecast.expectedUsd)}`}
        />
      </ul>

      <div className="ncal-blocks">
        <Block
          title={`Today · ${dayLabel(overview.today)}`}
          count={overview.todayItems.length}
          empty={!overview.todayItems.length}
        >
          <List items={overview.todayItems} timeZone={tz} onOpen={onOpen} />
          <button
            type="button"
            onClick={() => onOpenDay(overview.today)}
            className="ni-text-btn ncal-open-day"
          >
            Open today&apos;s timeline
          </button>
        </Block>
        <Block
          title="Running now"
          count={overview.running.length}
          empty={!overview.running.length}
        >
          <List
            items={overview.running}
            timeZone={tz}
            onOpen={onOpen}
            showDate
          />
        </Block>
        <Block
          title="Publishing next"
          count={overview.upcomingPublishing.length}
          empty={!overview.upcomingPublishing.length}
        >
          <List
            items={overview.upcomingPublishing}
            timeZone={tz}
            onOpen={onOpen}
            showDate
          />
        </Block>
        <Block
          title="Awaiting approval"
          count={waiting}
          empty={
            !overview.awaitingApproval.items.length &&
            !overview.awaitingApproval.blogs
          }
        >
          <p className="ncal-note">
            {overview.awaitingApproval.posts} social post(s) in Social Posts ·{" "}
            {overview.awaitingApproval.blogs} blog draft(s) in Products → Blogs
          </p>
          <List
            items={overview.awaitingApproval.items}
            timeZone={tz}
            onOpen={onOpen}
            showDate
          />
        </Block>
        <Block
          title="Failed in the last 7 days"
          count={overview.failed.length}
          empty={!overview.failed.length}
        >
          <List
            items={overview.failed}
            timeZone={tz}
            onOpen={onOpen}
            showDate
          />
        </Block>
        <Block
          title="Upcoming festivals (60 days)"
          count={overview.festivals.list.length}
          empty={
            !overview.festivals.list.length &&
            !overview.festivals.needsDate.length
          }
        >
          {overview.festivals.needsDate.length > 0 && (
            <p className="ncal-needs-date">
              <AlertTriangle aria-hidden="true" />
              <span>
                No date for next year yet:{" "}
                {overview.festivals.needsDate.join(", ")}. Lunar dates change
                every year; add them in Automation settings → Festival
                greetings.
              </span>
            </p>
          )}
          <ul className="ncal-festivals">
            {overview.festivals.list.map((festival) => (
              <li key={festival.key}>
                <Flag aria-hidden="true" />
                <span className="ncal-row-text">
                  <button
                    type="button"
                    onClick={() => onOpenDay(festival.date)}
                    className="ncal-link ncal-festival-name"
                  >
                    {festival.name}
                  </button>
                  <span className="ncal-row-meta">
                    {dayLabel(festival.date)} ·{" "}
                    {categoryLabel(festival.category)}
                    {festival.recurrence === "fixed" ? " · every year" : ""}
                  </span>
                </span>
                <span className="ni-chip">
                  {!festival.enabled
                    ? "Off"
                    : festival.job
                      ? `Greeting: ${festival.job.status}`
                      : `Made from ${dayLabel(festival.generateFrom)}`}
                </span>
              </li>
            ))}
          </ul>
        </Block>
      </div>

      <section className="ncal-card ncal-block">
        <h2 className="ncal-block-title">Budget</h2>
        <p className="ncal-note">
          Today {usd(b.periods.today.spentUsd)} · this week{" "}
          {usd(b.periods.week.spentUsd)} · this month{" "}
          {usd(b.periods.month.spentUsd)} · projected month end{" "}
          {usd(b.forecast.monthEndUsd)} · {usd(b.totals.remainingUsd)} left
          under the cap
          {b.totals.reservedUsd
            ? ` (${usd(b.totals.reservedUsd)} in progress)`
            : ""}
          .
        </p>
        <div className="ncal-limits">
          {b.limits.map((limit) => (
            <LimitMeter key={limit.id} limit={limit} />
          ))}
        </div>
      </section>
    </div>
  );
}
