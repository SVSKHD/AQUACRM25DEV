import type { ReactNode } from "react";
import { AlertTriangle, CalendarClock, Flag } from "lucide-react";
import { LiquidBadge, LiquidPanel, LiquidPlainButton } from "../../ui/liquid";
import { ItemRow } from "./CalendarLists";
import { BudgetAlerts, LimitMeter } from "./CalendarBudget";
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
    <LiquidPanel className="min-w-0 p-4">
      <h3 className="mb-3 flex items-center justify-between gap-2 text-sm font-bold text-slate-950 dark:text-white">
        {title}
        {count !== undefined && (
          <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-white/50">
            {count}
          </span>
        )}
      </h3>
      {empty ? (
        <p className="text-xs text-slate-500 dark:text-white/45">
          Nothing here.
        </p>
      ) : (
        children
      )}
    </LiquidPanel>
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
  <div className="flex flex-col gap-1.5">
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
      <p className="text-xs text-slate-500 dark:text-white/45">
        and {items.length - max} more
      </p>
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
  return (
    <div className="space-y-4">
      {!overview.enabled && (
        <p className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-100">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          Automation is off: nothing new is generated and no future jobs are
          projected.
        </p>
      )}
      <BudgetAlerts alerts={b.alerts} />
      <dl className="grid grid-cols-2 gap-2 md:grid-cols-5">
        {[
          ["Today", overview.todayItems.length],
          ["Running now", overview.running.length],
          [
            "Awaiting approval",
            overview.awaitingApproval.posts + overview.awaitingApproval.blogs,
          ],
          ["Failed (7 days)", overview.failed.length],
          [`Next ${b.forecast.days} days`, `≈ ${usd(b.forecast.expectedUsd)}`],
        ].map(([label, value]) => (
          <div
            key={String(label)}
            className="rounded-xl border border-slate-200 px-3 py-2.5 dark:border-white/10"
          >
            <dt className="text-xs text-slate-500 dark:text-white/50">
              {label}
            </dt>
            <dd className="mt-0.5 text-lg font-bold tabular-nums text-slate-950 dark:text-white">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        <Block
          title={`Today · ${dayLabel(overview.today)}`}
          count={overview.todayItems.length}
          empty={!overview.todayItems.length}
        >
          <List items={overview.todayItems} timeZone={tz} onOpen={onOpen} />
          <LiquidPlainButton
            type="button"
            onClick={() => onOpenDay(overview.today)}
            className="mt-2 text-xs font-semibold text-cyan-700 hover:underline dark:text-cyan-300"
          >
            Open today's timeline
          </LiquidPlainButton>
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
          count={
            overview.awaitingApproval.posts + overview.awaitingApproval.blogs
          }
          empty={
            !overview.awaitingApproval.items.length &&
            !overview.awaitingApproval.blogs
          }
        >
          <p className="mb-2 text-xs text-slate-600 dark:text-white/60">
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
            <p className="mb-2 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200">
              <AlertTriangle
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              No date for next year yet:{" "}
              {overview.festivals.needsDate.join(", ")}. Lunar dates change
              every year; add them in Settings → Festival greetings.
            </p>
          )}
          <ul className="flex flex-col gap-1.5">
            {overview.festivals.list.map((festival) => (
              <li
                key={festival.key}
                className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-white/10"
              >
                <Flag
                  className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-300"
                  aria-hidden="true"
                />
                <LiquidPlainButton
                  type="button"
                  onClick={() => onOpenDay(festival.date)}
                  className="min-w-0 truncate font-semibold text-slate-900 hover:underline dark:text-white"
                >
                  {festival.name}
                </LiquidPlainButton>
                <span className="text-xs text-slate-500 dark:text-white/50">
                  {dayLabel(festival.date)} · {categoryLabel(festival.category)}
                  {festival.recurrence === "fixed" ? " · every year" : ""}
                </span>
                <span className="ml-auto flex items-center gap-1">
                  {!festival.enabled ? (
                    <LiquidBadge className="text-[11px]">Off</LiquidBadge>
                  ) : festival.job ? (
                    <LiquidBadge className="text-[11px]">
                      Greeting: {festival.job.status}
                    </LiquidBadge>
                  ) : (
                    <LiquidBadge className="text-[11px]">
                      <CalendarClock
                        className="mr-1 h-3 w-3"
                        aria-hidden="true"
                      />
                      Made from {dayLabel(festival.generateFrom)}
                    </LiquidBadge>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Block>
      </div>

      <LiquidPanel className="space-y-3 p-4">
        <h3 className="text-sm font-bold text-slate-950 dark:text-white">
          Budget
        </h3>
        <p className="text-xs text-slate-600 dark:text-white/60">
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
        {b.limits.map((limit) => (
          <LimitMeter key={limit.id} limit={limit} />
        ))}
      </LiquidPanel>
    </div>
  );
}
