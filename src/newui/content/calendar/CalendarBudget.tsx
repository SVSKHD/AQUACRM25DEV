import type { ReactNode } from "react";
import { AlertTriangle, ChevronDown, Info } from "lucide-react";
import {
  COST_PROVIDER_LABELS,
  HORIZONS,
  PURPOSE_LABELS,
  TYPE_LABELS,
  dayLabel,
  usd,
  type BudgetAlert,
  type BudgetLimit,
  type BudgetSummary,
  type Breakdown,
  type ItemType,
} from "../../../utils/contentCalendar";

// Budget view: what was spent (billed or estimated by the server), what is
// in progress, what the schedule will cost, and the limits. USD only; the
// server sends no INR figure without a reliable rate.

export function BudgetAlerts({ alerts }: { alerts: BudgetAlert[] }) {
  if (!alerts.length) return null;
  return (
    <ul className="ncal-alerts" aria-label="Budget alerts">
      {alerts.map((alert) => (
        <li
          key={alert.code + alert.message}
          className={`ncal-alert ${alert.level === "critical" ? "is-bad" : "is-warn"}`}
        >
          <AlertTriangle aria-hidden="true" />
          <span>{alert.message}</span>
        </li>
      ))}
    </ul>
  );
}

export function LimitMeter({ limit }: { limit: BudgetLimit }) {
  const used = Math.min(100, limit.percent);
  const projected = Math.min(100, limit.projectedPercent);
  const tone =
    limit.percent >= 95 ? " is-bad" : limit.percent >= 80 ? " is-warn" : "";
  return (
    <div className="ncal-limit">
      <div className="ncal-limit-head">
        <strong>{limit.label}</strong>
        <span>
          {usd(limit.usedUsd)} of {usd(limit.limitUsd)} · {limit.percent}%
        </span>
      </div>
      <div
        className={`ncal-meter${tone}`}
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(used)}
        aria-label={`${limit.label}: ${limit.percent}% used, about ${limit.projectedPercent}% with what is planned`}
      >
        <span className="is-projected" style={{ width: `${projected}%` }} />
        <span className="is-used" style={{ width: `${used}%` }} />
        {[80, 95].map((mark) => (
          <i key={mark} style={{ left: `${mark}%` }} aria-hidden="true" />
        ))}
      </div>
      <p className="ncal-note">
        With planned pictures: about {usd(limit.projectedUsd)} (
        {limit.projectedPercent}%). Marks at 80% and 95%.
      </p>
    </div>
  );
}

export function Stat({
  label,
  value,
  note,
  tone = "",
}: {
  label: string;
  value: ReactNode;
  note?: string;
  tone?: string;
}) {
  return (
    <li className="ni-stat">
      <p className="ni-stat-label">{label}</p>
      <p className={`ni-stat-value ${tone}`}>{value}</p>
      {note && <p className="ni-stat-foot">{note}</p>}
    </li>
  );
}

const WIDTH = 600;
const HEIGHT = 140;
const PLOT = HEIGHT - 16;

function ChartKey({ items }: { items: [string, string][] }) {
  return items.map(([mark, label]) => (
    <span key={label} className="ncal-chart-key">
      <span className={`ncal-mark ${mark}`} aria-hidden="true" />
      {label}
    </span>
  ));
}

function ChartDates({ days }: { days: string[] }) {
  return (
    <div className="ncal-chart-dates">
      <span>{days[0] ? dayLabel(days[0]) : ""}</span>
      <span>{days.length ? dayLabel(days[days.length - 1]) : ""}</span>
    </div>
  );
}

// Daily spend: billed (solid) and settled at the estimate (light) stacked.
function SpendChart({ daily }: { daily: BudgetSummary["daily"] }) {
  const max = Math.max(0.01, ...daily.map((d) => d.spentUsd + d.reservedUsd));
  const bar = WIDTH / Math.max(1, daily.length);
  const y = (v: number) => (v / max) * PLOT;
  return (
    <figure className="ncal-chart">
      <figcaption>
        <strong>Daily picture spend</strong>
        <ChartKey
          items={[
            ["is-billed", "Billed"],
            ["is-estimate", "Settled at the estimate"],
            ["is-reserved", "In progress"],
          ]}
        />
        <span className="ncal-chart-max">max {usd(max)}/day</span>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Daily spend over ${daily.length} days, highest ${usd(max)}`}
      >
        <line
          x1="0"
          x2={WIDTH}
          y1={HEIGHT - 0.5}
          y2={HEIGHT - 0.5}
          className="ncal-axis"
        />
        {daily.map((d, i) => {
          const a = y(d.actualUsd);
          const e = y(d.settledEstimateUsd);
          const r = y(d.reservedUsd);
          const x = i * bar + bar * 0.15;
          const w = Math.max(1, bar * 0.7);
          return (
            <g key={d.day}>
              <title>{`${dayLabel(d.day)}: ${usd(d.actualUsd)} billed, ${usd(d.settledEstimateUsd)} estimated, ${usd(d.reservedUsd)} in progress (${d.pictures} pictures)`}</title>
              <rect
                x={x}
                width={w}
                y={HEIGHT - a}
                height={a}
                className="ncal-bar is-billed"
              />
              <rect
                x={x}
                width={w}
                y={HEIGHT - a - e}
                height={e}
                className="ncal-bar is-estimate"
              />
              <rect
                x={x}
                width={w}
                y={HEIGHT - a - e - r}
                height={r}
                className="ncal-bar is-reserved"
              />
            </g>
          );
        })}
      </svg>
      <ChartDates days={daily.map((d) => d.day)} />
    </figure>
  );
}

// Projection: expected cost per day (bars) and the running total against
// what is left under the cap (line).
function ForecastChart({
  forecast,
  capLeft,
}: {
  forecast: BudgetSummary["forecast"];
  capLeft: number;
}) {
  const daily = forecast.daily;
  const total = daily.length ? daily[daily.length - 1].cumulativeUsd : 0;
  const maxBar = Math.max(0.01, ...daily.map((d) => d.expectedUsd));
  const maxLine = Math.max(0.01, total, capLeft);
  const bar = WIDTH / Math.max(1, daily.length);
  const line = daily
    .map(
      (d, i) =>
        `${i === 0 ? "M" : "L"}${(i + 0.5) * bar},${HEIGHT - (d.cumulativeUsd / maxLine) * PLOT}`,
    )
    .join(" ");
  const capY = HEIGHT - (capLeft / maxLine) * PLOT;
  return (
    <figure className="ncal-chart">
      <figcaption>
        <strong>Projected picture cost</strong>
        <ChartKey
          items={[
            ["is-planned", "Per day"],
            ["is-total", "Running total"],
            ["is-cap", `Left under the cap (${usd(capLeft)})`],
          ]}
        />
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Projected cost ${usd(total)} over ${daily.length} days; ${usd(capLeft)} left under the cap`}
      >
        <line
          x1="0"
          x2={WIDTH}
          y1={HEIGHT - 0.5}
          y2={HEIGHT - 0.5}
          className="ncal-axis"
        />
        {daily.map((d, i) => {
          const h = (d.expectedUsd / maxBar) * PLOT * 0.6;
          return (
            <g key={d.day}>
              <title>{`${dayLabel(d.day)}: about ${usd(d.expectedUsd)} for ${d.items} item(s); running total ${usd(d.cumulativeUsd)}`}</title>
              <rect
                x={i * bar + bar * 0.15}
                width={Math.max(1, bar * 0.7)}
                y={HEIGHT - h}
                height={h}
                className="ncal-bar is-planned"
              />
            </g>
          );
        })}
        {capLeft > 0 && (
          <line
            x1="0"
            x2={WIDTH}
            y1={capY}
            y2={capY}
            className="ncal-cap-line"
          />
        )}
        <path d={line} className="ncal-total-line" />
      </svg>
      <ChartDates days={daily.map((d) => d.day)} />
    </figure>
  );
}

function BreakdownTable({
  title,
  rows,
  labels,
}: {
  title: string;
  rows: Breakdown[];
  labels?: Record<string, string>;
}) {
  const max = Math.max(0.0001, ...rows.map((r) => r.spentUsd));
  return (
    <div className="ncal-breakdown">
      <h3>{title}</h3>
      {rows.length === 0 ? (
        <p className="ncal-none">No paid pictures in this range.</p>
      ) : (
        <table>
          <thead className="ni-sr">
            <tr>
              <th>Item</th>
              <th>Spent</th>
              <th>Pictures</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <td>
                  <span className="ncal-breakdown-name">
                    {labels?.[row.key] || row.key}
                  </span>
                  <span
                    className="ncal-breakdown-bar"
                    style={{ width: `${(row.spentUsd / max) * 100}%` }}
                    aria-hidden="true"
                  />
                </td>
                <td className="is-amount">
                  {usd(row.spentUsd)}
                  {row.uncertain > 0 && (
                    <span
                      className="ncal-unknown"
                      title="Requests that may have been billed; their cost is unknown, not $0"
                    >
                      + {row.uncertain} unknown
                    </span>
                  )}
                </td>
                <td className="is-count">{row.pictures}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function CalendarBudget({
  budget,
  horizon,
  onHorizon,
}: {
  budget: BudgetSummary;
  horizon: number;
  onHorizon: (days: number) => void;
}) {
  const t = budget.totals;
  const capLeft = t.remainingUsd;
  return (
    <div className="ncal-stack">
      <BudgetAlerts alerts={budget.alerts} />
      <ul className="ni-stats is-4 ncal-stats" aria-label="Spent">
        <Stat
          label="Today"
          value={usd(budget.periods.today.spentUsd)}
          note={`${t.usedToday}${t.dailyLimit !== null ? ` of ${t.dailyLimit}` : ""} pictures`}
        />
        <Stat
          label="This week"
          value={usd(budget.periods.week.spentUsd)}
          note={
            budget.periods.week.reservedUsd
              ? `+ ${usd(budget.periods.week.reservedUsd)} in progress`
              : undefined
          }
        />
        <Stat
          label="This month"
          value={usd(budget.periods.month.spentUsd)}
          note={`Projected month end ${usd(budget.forecast.monthEndUsd)}`}
        />
        <Stat
          label="Left under the cap"
          value={usd(capLeft)}
          note={
            t.capUsd !== null
              ? `Cap ${usd(t.capUsd)} · spent ${usd(t.spentUsd)}`
              : undefined
          }
        />
      </ul>

      <section className="ncal-card ncal-block">
        <h2 className="ncal-block-title">Limits</h2>
        <p className="ncal-note">
          {budget.provider.enabled
            ? `OpenAI ${budget.provider.model || ""} · ${budget.provider.quality || ""} quality.`
            : "OpenAI pictures are switched off; nothing below is being spent."}{" "}
          Weekly and monthly limits are set in Automation settings → Image
          generation.
        </p>
        <div className="ncal-limits">
          {budget.limits.map((limit) => (
            <LimitMeter key={limit.id} limit={limit} />
          ))}
        </div>
      </section>

      <div className="ncal-blocks">
        <section className="ncal-card ncal-block">
          <SpendChart daily={budget.daily} />
        </section>
        <section className="ncal-card ncal-block">
          <ForecastChart forecast={budget.forecast} capLeft={capLeft} />
          <p className="ncal-note">
            About <strong>{usd(budget.forecast.expectedUsd)}</strong> for{" "}
            {budget.forecast.items} planned items (up to{" "}
            {usd(budget.forecast.maxUsd)} if pictures are retried);{" "}
            {usd(budget.forecast.remainingAfterUsd)} would be left under the
            cap.
            {budget.forecast.exhaustsOn
              ? ` The cap runs out on ${dayLabel(budget.forecast.exhaustsOn)} at this rate.`
              : ""}
          </p>
          <label className="ni-filter ncal-select ncal-forecast-days">
            <span className="ni-filter-label">Forecast:</span>
            <select
              aria-label="Forecast: days ahead"
              value={String(horizon)}
              onChange={(event) => onHorizon(Number(event.target.value))}
            >
              {HORIZONS.map((days) => (
                <option key={days} value={days}>
                  {days} days
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
        </section>
      </div>

      <section
        className="ncal-card ncal-block ncal-breakdowns"
        aria-label="Where it goes"
      >
        <BreakdownTable
          title="By content type"
          rows={budget.byPurpose}
          labels={PURPOSE_LABELS}
        />
        <BreakdownTable title="By model" rows={budget.byModel} />
        <BreakdownTable
          title="By provider"
          rows={budget.byProvider}
          labels={COST_PROVIDER_LABELS}
        />
        <div className="ncal-breakdown">
          <h3>Planned (next {budget.forecast.days} days)</h3>
          <table>
            <tbody>
              {budget.forecast.byType.map((row) => (
                <tr key={row.type}>
                  <td>
                    {TYPE_LABELS[row.type as ItemType] || row.type} ·{" "}
                    {row.items}
                  </td>
                  <td className="is-amount">≈ {usd(row.expectedUsd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="ncal-card ncal-block ncal-untracked">
        <Info aria-hidden="true" />
        <div>
          <p>
            <strong>
              Not included (cost not recorded, never counted as $0):
            </strong>
          </p>
          <ul>
            {budget.notTracked.map((row) => (
              <li key={row.provider}>
                {row.label}: {row.reason}
              </li>
            ))}
          </ul>
          <p>
            Figures are Aquakart&apos;s own estimates in {budget.currency}, not
            the provider balance. {budget.inrNote}
          </p>
        </div>
      </div>
    </div>
  );
}
