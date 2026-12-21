import { AlertTriangle, Info } from "lucide-react";
import { LiquidPanel, LiquidSelect } from "../../ui/liquid";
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
    <ul className="space-y-1.5" aria-label="Budget alerts">
      {alerts.map((alert) => (
        <li
          key={alert.code + alert.message}
          className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${
            alert.level === "critical"
              ? "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-100"
              : "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-100"
          }`}
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          {alert.message}
        </li>
      ))}
    </ul>
  );
}

export function LimitMeter({ limit }: { limit: BudgetLimit }) {
  const used = Math.min(100, limit.percent);
  const projected = Math.min(100, limit.projectedPercent);
  const tone =
    limit.percent >= 95
      ? "bg-rose-500"
      : limit.percent >= 80
        ? "bg-amber-500"
        : "bg-cyan-600";
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold text-slate-900 dark:text-white">
          {limit.label}
        </span>
        <span className="tabular-nums text-slate-600 dark:text-white/65">
          {usd(limit.usedUsd)} of {usd(limit.limitUsd)} · {limit.percent}%
        </span>
      </div>
      <div
        className="relative mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(used)}
        aria-label={`${limit.label}: ${limit.percent}% used, about ${limit.projectedPercent}% with what is planned`}
      >
        <div
          className="absolute inset-y-0 left-0 bg-cyan-300/50 dark:bg-cyan-300/25"
          style={{ width: `${projected}%` }}
        />
        <div
          className={`absolute inset-y-0 left-0 ${tone}`}
          style={{ width: `${used}%` }}
        />
        {[80, 95].map((mark) => (
          <span
            key={mark}
            className="absolute inset-y-0 w-px bg-slate-500/50 dark:bg-white/40"
            style={{ left: `${mark}%` }}
            aria-hidden="true"
          />
        ))}
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-white/50">
        With planned pictures: about {usd(limit.projectedUsd)} (
        {limit.projectedPercent}%). Marks at 80% and 95%.
      </p>
    </div>
  );
}

function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 px-3 py-2.5 dark:border-white/10">
      <p className="text-xs text-slate-500 dark:text-white/50">{label}</p>
      <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-950 dark:text-white">
        {value}
      </p>
      {note && (
        <p className="text-[11px] text-slate-500 dark:text-white/45">{note}</p>
      )}
    </div>
  );
}

// Daily spend: billed (solid) and settled at the estimate (light) stacked.
function SpendChart({ daily }: { daily: BudgetSummary["daily"] }) {
  const max = Math.max(0.01, ...daily.map((d) => d.spentUsd + d.reservedUsd));
  const width = 600;
  const height = 140;
  const bar = width / Math.max(1, daily.length);
  const y = (v: number) => (v / max) * (height - 16);
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-white/60">
        <span className="font-semibold text-slate-900 dark:text-white">
          Daily picture spend
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-3 rounded-sm bg-cyan-600" aria-hidden="true" />
          Billed
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-3 rounded-sm bg-cyan-300" aria-hidden="true" />
          Settled at the estimate
        </span>
        <span className="flex items-center gap-1">
          <span
            className="h-2 w-3 rounded-sm bg-slate-400"
            aria-hidden="true"
          />
          In progress
        </span>
        <span className="ml-auto tabular-nums">max {usd(max)}/day</span>
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-36 w-full"
        role="img"
        aria-label={`Daily spend over ${daily.length} days, highest ${usd(max)}`}
      >
        <line
          x1="0"
          x2={width}
          y1={height - 0.5}
          y2={height - 0.5}
          className="stroke-slate-300 dark:stroke-white/15"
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
                y={height - a}
                height={a}
                className="fill-cyan-600"
              />
              <rect
                x={x}
                width={w}
                y={height - a - e}
                height={e}
                className="fill-cyan-300"
              />
              <rect
                x={x}
                width={w}
                y={height - a - e - r}
                height={r}
                className="fill-slate-400"
              />
            </g>
          );
        })}
      </svg>
      <div className="flex justify-between text-[11px] tabular-nums text-slate-400 dark:text-white/40">
        <span>{daily[0] ? dayLabel(daily[0].day) : ""}</span>
        <span>{daily.length ? dayLabel(daily[daily.length - 1].day) : ""}</span>
      </div>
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
  const width = 600;
  const height = 140;
  const bar = width / Math.max(1, daily.length);
  const line = daily
    .map(
      (d, i) =>
        `${i === 0 ? "M" : "L"}${(i + 0.5) * bar},${height - (d.cumulativeUsd / maxLine) * (height - 16)}`,
    )
    .join(" ");
  const capY = height - (capLeft / maxLine) * (height - 16);
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-white/60">
        <span className="font-semibold text-slate-900 dark:text-white">
          Projected picture cost
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-3 rounded-sm bg-sky-400" aria-hidden="true" />
          Per day
        </span>
        <span className="flex items-center gap-1">
          <span
            className="h-0.5 w-3 bg-slate-800 dark:bg-white"
            aria-hidden="true"
          />
          Running total
        </span>
        <span className="flex items-center gap-1">
          <span
            className="h-0.5 w-3 border-t-2 border-dashed border-rose-500"
            aria-hidden="true"
          />
          Left under the cap ({usd(capLeft)})
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-36 w-full"
        role="img"
        aria-label={`Projected cost ${usd(total)} over ${daily.length} days; ${usd(capLeft)} left under the cap`}
      >
        {daily.map((d, i) => {
          const h = (d.expectedUsd / maxBar) * (height - 16) * 0.6;
          return (
            <g key={d.day}>
              <title>{`${dayLabel(d.day)}: about ${usd(d.expectedUsd)} for ${d.items} item(s); running total ${usd(d.cumulativeUsd)}`}</title>
              <rect
                x={i * bar + bar * 0.15}
                width={Math.max(1, bar * 0.7)}
                y={height - h}
                height={h}
                className="fill-sky-400/80"
              />
            </g>
          );
        })}
        {capLeft > 0 && (
          <line
            x1="0"
            x2={width}
            y1={capY}
            y2={capY}
            strokeDasharray="6 4"
            className="stroke-rose-500"
            strokeWidth="1.5"
          />
        )}
        <path
          d={line}
          fill="none"
          strokeWidth="2"
          className="stroke-slate-800 dark:stroke-white"
        />
      </svg>
      <div className="flex justify-between text-[11px] tabular-nums text-slate-400 dark:text-white/40">
        <span>{daily[0] ? dayLabel(daily[0].day) : ""}</span>
        <span>{daily.length ? dayLabel(daily[daily.length - 1].day) : ""}</span>
      </div>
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
    <div className="min-w-0">
      <h4 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">
        {title}
      </h4>
      {rows.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-white/45">
          No paid pictures in this range.
        </p>
      ) : (
        <table className="w-full text-xs">
          <thead className="sr-only">
            <tr>
              <th>Item</th>
              <th>Spent</th>
              <th>Pictures</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="align-middle">
                <td className="py-1 pr-2">
                  <span className="block truncate text-slate-700 dark:text-white/75">
                    {labels?.[row.key] || row.key}
                  </span>
                  <span
                    className="mt-1 block h-1.5 rounded-full bg-cyan-600/80"
                    style={{ width: `${(row.spentUsd / max) * 100}%` }}
                    aria-hidden="true"
                  />
                </td>
                <td className="w-20 py-1 text-right tabular-nums font-semibold text-slate-900 dark:text-white">
                  {usd(row.spentUsd)}
                  {row.uncertain > 0 && (
                    <span
                      className="block text-[11px] font-normal text-amber-700 dark:text-amber-300"
                      title="Requests that may have been billed; their cost is unknown, not $0"
                    >
                      + {row.uncertain} unknown
                    </span>
                  )}
                </td>
                <td className="w-14 py-1 text-right tabular-nums text-slate-500 dark:text-white/50">
                  {row.pictures}
                </td>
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
    <div className="space-y-4">
      <BudgetAlerts alerts={budget.alerts} />
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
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
      </div>
      <LiquidPanel className="space-y-4 p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-950 dark:text-white">
              Limits
            </h3>
            <p className="text-xs text-slate-500 dark:text-white/50">
              {budget.provider.enabled
                ? `OpenAI ${budget.provider.model || ""} · ${budget.provider.quality || ""} quality.`
                : "OpenAI pictures are switched off; nothing below is being spent."}{" "}
              Weekly and monthly limits are set in Settings → Image generation.
            </p>
          </div>
        </div>
        {budget.limits.map((limit) => (
          <LimitMeter key={limit.id} limit={limit} />
        ))}
      </LiquidPanel>
      <LiquidPanel className="grid gap-6 p-4 lg:grid-cols-2">
        <SpendChart daily={budget.daily} />
        <div className="min-w-0">
          <div className="mb-2 flex justify-end">
            <LiquidSelect
              aria-label="Forecast: days ahead"
              value={String(horizon)}
              onChange={(e) => onHorizon(Number(e.target.value))}
              wrapperClassName="w-40"
            >
              {HORIZONS.map((d) => (
                <option key={d} value={d}>
                  {d} days
                </option>
              ))}
            </LiquidSelect>
          </div>
          <ForecastChart forecast={budget.forecast} capLeft={capLeft} />
          <p className="mt-2 text-xs text-slate-600 dark:text-white/60">
            About{" "}
            <strong className="tabular-nums">
              {usd(budget.forecast.expectedUsd)}
            </strong>{" "}
            for {budget.forecast.items} planned items (up to{" "}
            {usd(budget.forecast.maxUsd)} if pictures are retried);{" "}
            {usd(budget.forecast.remainingAfterUsd)} would be left under the
            cap.
            {budget.forecast.exhaustsOn
              ? ` The cap runs out on ${dayLabel(budget.forecast.exhaustsOn)} at this rate.`
              : ""}
          </p>
        </div>
      </LiquidPanel>
      <LiquidPanel className="grid gap-6 p-4 md:grid-cols-2 xl:grid-cols-4">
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
        <div className="min-w-0">
          <h4 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">
            Planned (next {budget.forecast.days} days)
          </h4>
          <table className="w-full text-xs">
            <tbody>
              {budget.forecast.byType.map((row) => (
                <tr key={row.type}>
                  <td className="py-1 pr-2 text-slate-700 dark:text-white/75">
                    {TYPE_LABELS[row.type as ItemType] || row.type} ·{" "}
                    {row.items}
                  </td>
                  <td className="py-1 text-right tabular-nums font-semibold text-slate-900 dark:text-white">
                    ≈ {usd(row.expectedUsd)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LiquidPanel>
      <div className="flex items-start gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs text-slate-600 dark:border-white/10 dark:text-white/60">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-semibold text-slate-800 dark:text-white/80">
            Not included (cost not recorded, never counted as $0):
          </p>
          <ul className="mt-1 list-disc pl-4">
            {budget.notTracked.map((row) => (
              <li key={row.provider}>
                {row.label}: {row.reason}
              </li>
            ))}
          </ul>
          <p className="mt-1">
            Figures are Aquakart's own estimates in {budget.currency}, not the
            provider balance. {budget.inrNote}
          </p>
        </div>
      </div>
    </div>
  );
}
