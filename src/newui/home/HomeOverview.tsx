import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
import useHoldHeight from "../../components/ui/useHoldHeight";
import useChangeMotion from "../../components/ui/useChangeMotion";
import {
  AlertTriangle,
  Archive,
  Clock,
  FileText,
  IndianRupee,
  Layers,
  Package,
  ReceiptText,
  RefreshCw,
  TrendingUp,
  UserPlus,
  Users,
  WalletCards,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import {
  loadDashboard,
  type Counts,
  type DashboardData,
} from "../../services/dashboardData";
import priceUtils from "../../utils/priceUtils";
import {
  PERIOD_OPTIONS,
  type PeriodKey,
  type RankedRow,
} from "../../utils/dashboardStats";
import { DELIVERY_LABELS, PAID_LABELS } from "../../utils/invoiceStatus";
import { appPath } from "../workspaces";
import { buildOverview, donutSegments, type TrendBar } from "./overviewModel";
import "./homeOverview.css";
import { inr as count, numberFormat } from "../../utils/intlCache";

/*
 * Home → Overview in the new UI (prototype "General statistics"). Same data
 * and figures as the classic DashboardOverview (services/dashboardData +
 * utils/dashboardStats); only the presentation is new.
 */

const inr = (value: number) =>
  numberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);

/** ₹10.38 L style, as in the prototype; small amounts stay exact. */
const lakhs = (value: number) =>
  Math.abs(value) >= 1e7
    ? `₹${(value / 1e7).toFixed(2)} Cr`
    : Math.abs(value) >= 1e5
      ? `₹${(value / 1e5).toFixed(2)} L`
      : inr(value);

/** Axis labels: exact to one decimal (₹12.5 L), never rounded to a wrong tick. */
const axisInr = (value: number) => {
  const trim = (n: number) => String(Number(n.toFixed(1)));
  if (value >= 1e7) return `₹${trim(value / 1e7)} Cr`;
  if (value >= 1e5) return `₹${trim(value / 1e5)} L`;
  if (value >= 1e3) return `₹${trim(value / 1e3)}K`;
  return `₹${Math.round(value)}`;
};

const PAID_ORDER = ["paid", "partial", "unpaid"] as const;
const DELIVERY_ORDER = [
  "delivered",
  "scheduled",
  "assigned",
  "pending",
] as const;
/** Series colours: accent, teal, amber, neutral (status always has a label beside it). */
const SERIES = [
  "var(--accent)",
  "var(--series-2)",
  "var(--series-3)",
  "var(--series-4)",
];

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

export default function HomeOverview() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [period, setPeriod] = useState<PeriodKey>("month");

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      setData(await loadDashboard());
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (user) void refresh();
  }, [user, refresh]);

  // R refreshes, as in the prototype (not while typing or with modifiers).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() !== "r" ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return;
      if (
        isTyping(event.target) ||
        document.querySelector('[aria-modal="true"]')
      )
        return;
      event.preventDefault();
      if (!refreshing) void refresh();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [refresh, refreshing]);

  const view = useMemo(
    () => (data ? buildOverview(data.invoices, period) : null),
    [data, period],
  );

  // Switching period never shrinks the page under the reader, and the
  // figures settle in briefly so the recalculation is visible.
  const bodyRef = useHoldHeight<HTMLDivElement>(period);
  useChangeMotion(bodyRef, period, () => ({ opacity: 0.55 }), 180);

  return (
    <section className="nh" aria-labelledby="nh-title" aria-busy={refreshing}>
      <div className="nh-toolbar">
        <div
          className="nui-segmented nh-periods"
          role="group"
          aria-label="Period"
        >
          {PERIOD_OPTIONS.map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={period === option.key}
              aria-label={option.label}
              title={option.label}
              onClick={() => setPeriod(option.key)}
            >
              {option.short}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="nh-btn"
          onClick={() => void refresh()}
          disabled={refreshing}
          aria-label="Refresh statistics (R)"
        >
          <RefreshCw
            className={refreshing ? "nh-spin" : undefined}
            aria-hidden="true"
          />
          Refresh <kbd>R</kbd>
        </button>
        <Link to="/invoice/easy" className="nui-pill-btn is-primary nh-easy">
          <Zap aria-hidden="true" /> Easy invoice <kbd>Alt Q</kbd>
        </Link>
      </div>

      <h1 id="nh-title" className="nui-page-title">
        General statistics
      </h1>
      <p className="nui-page-lede">How the business is doing, at a glance.</p>

      {data && data.failed.length > 0 && (
        <p className="nh-alert" role="alert">
          <AlertTriangle aria-hidden="true" />
          Couldn't load {data.failed.join(", ")}. Those figures are hidden;
          everything else is current.
        </p>
      )}

      {!view ? (
        <OverviewSkeleton />
      ) : (
        <div
          ref={bodyRef}
          className={refreshing ? "nh-body is-refreshing" : "nh-body"}
        >
          <p className="nh-period">{view.ranges.label}</p>
          <div className="nh-kpis">
            <Kpi
              icon={IndianRupee}
              label="Revenue"
              value={lakhs(view.kpis.revenue)}
              exact={inr(view.kpis.revenue)}
              change={view.changes.revenue}
              allTime={period === "all"}
            />
            <Kpi
              icon={FileText}
              label="Invoices"
              value={count(view.kpis.invoices)}
              change={view.changes.invoices}
              allTime={period === "all"}
            />
            <Kpi
              icon={ReceiptText}
              label="Average invoice"
              value={inr(view.kpis.average)}
              change={view.changes.average}
              allTime={period === "all"}
            />
            <Kpi
              icon={WalletCards}
              label="Paid value"
              value={lakhs(view.kpis.paidValue)}
              exact={inr(view.kpis.paidValue)}
              change={view.changes.paidValue}
              allTime={period === "all"}
            />
            <Kpi
              icon={Clock}
              label="Outstanding"
              value={lakhs(view.kpis.outstanding)}
              exact={inr(view.kpis.outstanding)}
              change={view.changes.outstanding}
              upIsGood={false}
              tone={view.kpis.outstanding > 0 ? "warn" : undefined}
              hint={`${view.kpis.outstandingCount} unpaid or partial`}
              allTime={period === "all"}
            />
          </div>
          {/* Always shown, so switching to All doesn't move what's below. */}
          <p className="nh-note nh-compare">
            {view.ranges.comparisonLabel
              ? `Changes are ${view.ranges.comparisonLabel}.`
              : "All-time figures, so there is nothing to compare with."}
          </p>

          <Counts counts={data?.counts ?? {}} />

          <div className="nh-grid-2">
            <RevenueByMonth
              bars={view.trend.bars}
              axisMax={view.trend.axisMax}
            />
            <section className="nh-card" aria-labelledby="nh-health">
              <h2 id="nh-health" className="nh-card-title">
                Invoice health
              </h2>
              <p className="nh-card-sub">
                {view.kpis.invoices} invoices in the period
              </p>
              <Donut
                label="Payment"
                rows={PAID_ORDER.map((status) => ({
                  label: PAID_LABELS[status],
                  count:
                    view.shares.paid.find((s) => s.status === status)?.count ??
                    0,
                  amount:
                    view.shares.paid.find((s) => s.status === status)?.amount ??
                    0,
                }))}
              />
              <Donut
                label="Delivery"
                rows={DELIVERY_ORDER.map((status) => ({
                  label: DELIVERY_LABELS[status],
                  count:
                    view.shares.delivery.find((s) => s.status === status)
                      ?.count ?? 0,
                  amount:
                    view.shares.delivery.find((s) => s.status === status)
                      ?.amount ?? 0,
                }))}
              />
              <p className="nh-enriched">
                <span>Customer link (enriched)</span>
                <span className="nh-chip">
                  {view.shares.enrichment.find((s) => s.status === "enriched")
                    ?.count ?? 0}{" "}
                  of {view.kpis.invoices}
                </span>
              </p>
            </section>
          </div>

          <div className="nh-grid-2">
            <Ranked
              title="Top products"
              subtitle="Sales value in the period"
              rows={view.products}
              empty="No products sold in this period."
            />
            <Ranked
              title="Top customers"
              subtitle="Invoiced value in the period"
              rows={view.customers}
              empty="No invoices in this period."
            />
          </div>

          <p className="nh-note">
            All-time invoiced revenue {inr(view.allTimeRevenue)} (
            {priceUtils.numberToWords(view.allTimeRevenue)}).
          </p>
        </div>
      )}
    </section>
  );
}

function Delta({
  change,
  upIsGood = true,
}: {
  change: number | null;
  upIsGood?: boolean;
}) {
  if (change === null) return <span className="nh-delta">no earlier data</span>;
  if (Math.abs(change) < 0.5)
    return <span className="nh-delta">no change</span>;
  const up = change > 0;
  const good = up === upIsGood;
  const text = `${up ? "+" : ""}${change.toFixed(Math.abs(change) < 10 ? 1 : 0)}%`;
  return (
    <span className={`nh-delta ${good ? "is-good" : "is-bad"}`}>
      <span aria-hidden="true">{up ? "▲" : "▼"}</span>
      <span className="nh-sr">{up ? "up" : "down"} </span>
      {text}
    </span>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  exact,
  change,
  upIsGood,
  hint,
  tone,
  allTime,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  exact?: string;
  change: number | null;
  upIsGood?: boolean;
  hint?: string;
  tone?: "warn";
  allTime: boolean;
}) {
  return (
    <div className="nh-kpi">
      <p className="nh-kpi-label">
        <Icon aria-hidden="true" />
        {label}
      </p>
      <p className={`nh-kpi-value${tone ? ` is-${tone}` : ""}`} title={exact}>
        {value}
      </p>
      {/* Fixed height (one line, two with a hint), so cards don't change
          size between periods (the change is hidden for All). */}
      <p className={`nh-kpi-foot${hint ? " has-hint" : ""}`}>
        {hint && <span>{hint}</span>}
        {!allTime && <Delta change={change} upIsGood={upIsGood} />}
      </p>
    </div>
  );
}

const COUNT_ITEMS: [keyof Counts, string, LucideIcon, string][] = [
  ["leads", "Leads", UserPlus, appPath("sales", "leads")],
  ["customers", "Customers", Users, appPath("customers", "customers")],
  ["deals", "Deals", TrendingUp, appPath("sales", "deals")],
  ["products", "Products", Package, appPath("catalog", "products")],
  ["categories", "Categories", Layers, appPath("catalog", "categories")],
  ["stock", "Stock items", Archive, appPath("catalog", "stock")],
];

function Counts({ counts }: { counts: Partial<Counts> }) {
  const items = COUNT_ITEMS.filter(([key]) => counts[key] !== undefined);
  if (!items.length) return null;
  return (
    <ul className="nh-counts" aria-label="Records">
      {items.map(([key, label, Icon, to]) => (
        <li key={key}>
          <Link to={to}>
            <Icon aria-hidden="true" />
            <span>
              <span className="nh-count-label">{label}</span>
              <strong>{(counts[key] ?? 0).toLocaleString("en-IN")}</strong>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ChartTableSwitch({
  label,
  table,
  onChange,
}: {
  label: string;
  table: boolean;
  onChange: (table: boolean) => void;
}) {
  return (
    <div
      className="nui-segmented nh-switch"
      role="group"
      aria-label={`${label} view`}
    >
      <button
        type="button"
        aria-pressed={!table}
        onClick={() => onChange(false)}
      >
        Chart
      </button>
      <button type="button" aria-pressed={table} onClick={() => onChange(true)}>
        Table
      </button>
    </div>
  );
}

function RevenueByMonth({
  bars,
  axisMax,
}: {
  bars: TrendBar[];
  axisMax: number;
}) {
  const [table, setTable] = useState(false);
  const total = bars.reduce((sum, bar) => sum + bar.revenue, 0);
  return (
    <section className="nh-card" aria-labelledby="nh-trend">
      <h2 id="nh-trend" className="nh-card-title">
        Revenue by month
      </h2>
      <p className="nh-card-sub">
        Last 12 months. Months in the selected period are blue.
      </p>
      <ChartTableSwitch
        label="Revenue by month"
        table={table}
        onChange={setTable}
      />
      {table ? (
        <TableOf
          caption="Revenue by month, last 12 months"
          head={["Month", "Invoices", "Revenue"]}
          rows={bars.map((bar) => [
            bar.start.toLocaleDateString("en-IN", {
              month: "long",
              year: "numeric",
            }),
            count(bar.invoices),
            inr(bar.revenue),
          ])}
        />
      ) : (
        <div
          className="nh-bars"
          role="img"
          aria-label={`Revenue by month for the last 12 months, ${inr(total)} in total. Use Table for each month.`}
        >
          <div className="nh-axis" aria-hidden="true">
            <span>{axisInr(axisMax)}</span>
            <span>{axisInr(axisMax / 2)}</span>
            <span>₹0</span>
          </div>
          <div className="nh-plot">
            {bars.map((bar) => (
              <div key={bar.key} className="nh-bar-col">
                <div className="nh-bar-track">
                  <div
                    className={`nh-bar${bar.inPeriod ? " is-in" : ""}`}
                    style={{
                      height: `${Math.max(bar.revenue > 0 ? 1.5 : 0, bar.heightPct)}%`,
                    }}
                    title={`${bar.label}: ${inr(bar.revenue)} · ${bar.invoices} invoices`}
                  />
                </div>
                <span className="nh-bar-label">{bar.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function Donut({
  label,
  rows,
}: {
  label: string;
  rows: { label: string; count: number; amount: number }[];
}) {
  const [table, setTable] = useState(false);
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const segments = donutSegments(rows.map((row) => row.count));
  return (
    <div className="nh-donut-block">
      <div className="nh-donut-head">
        <h3>{label}</h3>
        <ChartTableSwitch label={label} table={table} onChange={setTable} />
      </div>
      {table ? (
        <TableOf
          caption={`${label} status of invoices in the period`}
          head={["Status", "Invoices", "Value"]}
          rows={rows.map((row) => [
            row.label,
            count(row.count),
            inr(row.amount),
          ])}
        />
      ) : (
        <div className="nh-donut">
          <svg
            viewBox="0 0 42 42"
            role="img"
            aria-label={`${label}: ${rows.map((row) => `${row.label} ${row.count}`).join(", ")} of ${total}`}
          >
            <circle className="nh-donut-ring" cx="21" cy="21" r="15.9155" />
            {total > 0 &&
              segments.map((segment, index) =>
                segment.length > 0 ? (
                  <circle
                    key={rows[index].label}
                    cx="21"
                    cy="21"
                    r="15.9155"
                    fill="none"
                    stroke={SERIES[index]}
                    strokeWidth="6"
                    strokeDasharray={`${segment.length} ${100 - segment.length}`}
                    strokeDashoffset={25 - segment.offset}
                  />
                ) : null,
              )}
            <text x="21" y="19.5" className="nh-donut-caption">
              Total
            </text>
            <text x="21" y="25.5" className="nh-donut-total">
              {total}
            </text>
          </svg>
          <ul className="nh-legend">
            {rows.map((row, index) => (
              <li key={row.label}>
                <span
                  className="nh-swatch"
                  style={{ background: SERIES[index] }}
                  aria-hidden="true"
                />
                {row.label}
                <strong>{row.count}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Ranked({
  title,
  subtitle,
  rows,
  empty,
}: {
  title: string;
  subtitle: string;
  rows: RankedRow[];
  empty: string;
}) {
  const max = Math.max(0, ...rows.map((row) => row.value));
  return (
    <section className="nh-card" aria-label={title}>
      <div className="nh-card-head">
        <h2 className="nh-card-title">{title}</h2>
        <p className="nh-card-sub">{subtitle}</p>
      </div>
      {/* Space for RANK_SLOTS rows is always kept (hidden placeholder rows),
          so the card doesn't grow or shrink between periods. */}
      <div className="nh-ranked-area">
        {rows.length === 0 && <p className="nh-empty">{empty}</p>}
        <ol className="nh-ranked" aria-hidden={rows.length === 0 || undefined}>
          {rows.map((row) => (
            <li key={row.key}>
              <div className="nh-ranked-line">
                <span className="nh-ranked-name">
                  {row.label}
                  {row.sublabel && <span> · {row.sublabel}</span>}
                </span>
                <span className="nh-ranked-value">{inr(row.value)}</span>
              </div>
              <div className="nh-meter" aria-hidden="true">
                <span
                  style={{ width: `${max > 0 ? (row.value / max) * 100 : 0}%` }}
                />
              </div>
            </li>
          ))}
          {Array.from(
            { length: Math.max(0, RANK_SLOTS - rows.length) },
            (_, index) => (
              <li
                key={`slot-${index}`}
                className="nh-ranked-slot"
                aria-hidden="true"
              >
                <div className="nh-ranked-line">
                  <span className="nh-ranked-name">&nbsp;</span>
                </div>
                <div className="nh-meter" />
              </li>
            ),
          )}
        </ol>
      </div>
    </section>
  );
}

/** Rows the Top products / Top customers lists show at most (dashboardStats). */
const RANK_SLOTS = 5;

function TableOf({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: string[];
  rows: ReactNode[][];
}) {
  return (
    <div className="nh-table-wrap">
      <table className="nh-table">
        <caption className="nh-sr">{caption}</caption>
        <thead>
          <tr>
            {head.map((cell, index) => (
              <th key={index} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, index) =>
                index === 0 ? (
                  <th key={index} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td key={index}>{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div
      className="nh-skeleton"
      aria-busy="true"
      aria-label="Loading statistics"
    >
      <div className="nh-kpis">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="nh-kpi nh-shimmer" />
        ))}
      </div>
      <div className="nh-shimmer nh-skel-strip" />
      <div className="nh-grid-2">
        <div className="nh-card nh-shimmer nh-skel-card" />
        <div className="nh-card nh-shimmer nh-skel-card" />
      </div>
    </div>
  );
}
