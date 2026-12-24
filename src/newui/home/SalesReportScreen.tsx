import {
  Calendar,
  CheckCircle,
  IndianRupee,
  RefreshCw,
  Target,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { useSalesStats } from "../../components/tabs/useSalesStats";
import "../billing/invoicesScreen.css";
import "./reportScreens.css";

import { inr } from "../../utils/intlCache";

const rupees = (value: number) => `₹${inr(value)}`;

/**
 * Home → Sales report in the new UI. The figures come from useSalesStats
 * (the same calls and sums as the classic Sales analytics report).
 */
export default function SalesReportScreen() {
  const {
    stats,
    stages,
    openPipeline,
    loading,
    fetchStats,
    conversionRate,
    avgDealValue,
    taskCompletion,
  } = useSalesStats();
  const [refreshing, setRefreshing] = useState(false);
  const busy = loading || refreshing;
  const show = (value: string | number) => (loading ? "…" : value);

  const refresh = async () => {
    setRefreshing(true);
    await fetchStats();
    setRefreshing(false);
  };

  const cards = [
    {
      label: "Total leads",
      icon: <Target aria-hidden="true" />,
      value: stats.totalLeads,
    },
    {
      label: "Total customers",
      icon: <Users aria-hidden="true" />,
      value: stats.totalCustomers,
    },
    {
      label: "Total deals",
      icon: <TrendingUp aria-hidden="true" />,
      value: stats.totalDeals,
    },
    {
      label: "Total revenue",
      icon: <IndianRupee aria-hidden="true" />,
      value: rupees(stats.totalRevenue),
      foot: "Closed-won deal amounts",
    },
    {
      label: "Won deals",
      icon: <CheckCircle aria-hidden="true" />,
      value: stats.wonDeals,
      tone: "is-good",
    },
    {
      label: "Lost deals",
      icon: <XCircle aria-hidden="true" />,
      value: stats.lostDeals,
      tone: stats.lostDeals ? "is-bad" : "",
    },
    {
      label: "Pending activities",
      icon: <Calendar aria-hidden="true" />,
      value: stats.pendingActivities,
    },
    {
      label: "Completed activities",
      icon: <CheckCircle aria-hidden="true" />,
      value: stats.completedActivities,
    },
  ];

  const pipeline = [
    ["Total pipeline value", rupees(stats.totalRevenue)],
    ["Open pipeline", rupees(openPipeline)],
    ["Active deals", stats.totalDeals - stats.wonDeals - stats.lostDeals],
    ["Win rate", `${conversionRate}%`],
    ["Task completion", `${taskCompletion}%`],
  ] as const;

  const maxStage = Math.max(1, ...stages.map((stage) => stage.count));

  return (
    <section className="ni" aria-labelledby="nsr-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nsr-title" className="ni-title">
            Sales report
          </h1>
          <p className="ni-lede">Overview of your sales performance.</p>
        </div>
        <div className="ni-head-actions">
          <button
            type="button"
            className="nui-pill-btn"
            onClick={() => void refresh()}
            disabled={busy}
          >
            <RefreshCw
              aria-hidden="true"
              className={busy ? "ni-spin" : undefined}
            />
            Refresh
          </button>
        </div>
      </header>

      <ul className="ni-stats is-4" aria-label="Sales summary">
        {cards.map((card) => (
          <li key={card.label} className="ni-stat">
            <p className="ni-stat-label nrep-stat-label">
              {card.icon}
              {card.label}
            </p>
            <p className={`ni-stat-value ${card.tone || ""}`}>
              {show(card.value)}
            </p>
            {card.foot && <p className="ni-stat-foot">{card.foot}</p>}
          </li>
        ))}
      </ul>

      <div className="nrep-pair">
        <section className="nrep-card" aria-labelledby="nsr-conv">
          <h2 id="nsr-conv" className="nrep-card-title">
            Deal conversion rate
          </h2>
          <p className="nrep-big">{show(`${conversionRate}%`)}</p>
          <div
            className="nrep-meter"
            role="meter"
            aria-label="Deal conversion rate"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Number(conversionRate)}
          >
            <span style={{ width: `${conversionRate}%` }} />
          </div>
          <p className="nrep-sub">
            {stats.wonDeals} won out of {stats.totalDeals} total deals
          </p>
        </section>
        <section className="nrep-card" aria-labelledby="nsr-avg">
          <h2 id="nsr-avg" className="nrep-card-title">
            Average deal value
          </h2>
          <p className="nrep-big">
            {show(rupees(parseInt(avgDealValue.toString())))}
          </p>
          <p className="nrep-sub">Based on {stats.wonDeals} closed deals</p>
        </section>

        <section className="nrep-card" aria-labelledby="nsr-pipe">
          <h2 id="nsr-pipe" className="nrep-card-title">
            Pipeline summary
          </h2>
          <dl className="nrep-facts">
            {pipeline.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{show(value)}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="nrep-card" aria-labelledby="nsr-stage">
          <h2 id="nsr-stage" className="nrep-card-title">
            Deals by stage
          </h2>
          {loading ? (
            <p className="nrep-sub">Loading deals…</p>
          ) : (
            <ul className="nrep-bars">
              {stages.map((stage) => (
                <li key={stage.value}>
                  <span className="nrep-bar-label">{stage.label}</span>
                  <span className="nrep-bar" aria-hidden="true">
                    <span
                      className={
                        stage.value === "closed_won"
                          ? "is-good"
                          : stage.value === "closed_lost"
                            ? "is-bad"
                            : undefined
                      }
                      style={{ width: `${(stage.count / maxStage) * 100}%` }}
                    />
                  </span>
                  <span className="nrep-bar-count">
                    <strong>{stage.count}</strong>
                    <span className="ni-muted">{rupees(stage.amount)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </section>
  );
}
