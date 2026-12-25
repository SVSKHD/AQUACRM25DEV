import { Activity, Clock, Eye, RefreshCw, Users } from "lucide-react";
import AquaGenericTable, {
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import {
  formatDuration,
  shortSession,
  useLiveAnalytics,
} from "../../components/tabs/useLiveAnalytics";
import type { LiveAnalyticsResponse } from "../../services/analyticsService";
import "../billing/invoicesScreen.css";
import "./reportScreens.css";

import { inr } from "../../utils/intlCache";

type Visitor = LiveAnalyticsResponse["liveVisitors"][number];
type TopPage = LiveAnalyticsResponse["topPages"][number];

const timeLabel = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleTimeString("en-IN");
};

/**
 * Home → Live analytics in the new UI. Loading and the 15-second refresh
 * come from useLiveAnalytics (shared with the classic AnalyticsTab).
 */
export default function AnalyticsScreen() {
  const { data, loading, error, load } = useLiveAnalytics();
  const first = loading && !data;

  const stats = [
    {
      label: "Active now",
      icon: <Activity aria-hidden="true" />,
      value: String(data?.summary.activeUsers ?? 0),
      foot: "Seen in the last 2 minutes",
    },
    {
      label: "Page views today",
      icon: <Eye aria-hidden="true" />,
      value: (data?.summary.pageViewsToday ?? 0).toLocaleString("en-IN"),
      foot: "",
    },
    {
      label: "Visitors today",
      icon: <Users aria-hidden="true" />,
      value: (data?.summary.visitorsToday ?? 0).toLocaleString("en-IN"),
      foot: "",
    },
    {
      label: "Avg engagement",
      icon: <Clock aria-hidden="true" />,
      value: formatDuration(data?.summary.averageEngagementSeconds ?? 0),
      foot: "",
    },
  ];

  const visitorColumns: AquaTableColumn<Visitor>[] = [
    {
      key: "sessionId",
      header: "Visitor",
      render: (row) => (
        <span className="ni-mono">{shortSession(row.sessionId)}</span>
      ),
    },
    {
      key: "pagePath",
      header: "Current page",
      wrap: true,
      headerClassName: "min-w-[12rem]",
      render: (row) => (
        <span className="ni-cell-stack nrep-page">
          <strong>{row.pageTitle || row.pagePath}</strong>
          {row.pageTitle && <span className="ni-muted">{row.pagePath}</span>}
        </span>
      ),
      sortValue: (row) => row.pagePath,
    },
    {
      key: "durationSeconds",
      header: "Stayed",
      align: "right",
      render: (row) => formatDuration(row.durationSeconds),
      sortValue: (row) => row.durationSeconds,
    },
    {
      key: "referrer",
      header: "Referrer",
      render: (row) => (
        <span className="nrep-trunc" title={row.referrer || "Direct"}>
          {row.referrer || "Direct"}
        </span>
      ),
    },
    {
      key: "lastSeenAt",
      header: "Last seen",
      render: (row) => timeLabel(row.lastSeenAt),
      sortValue: (row) => new Date(row.lastSeenAt).getTime() || 0,
    },
  ];

  const pageColumns: AquaTableColumn<TopPage>[] = [
    {
      key: "pagePath",
      header: "Page",
      wrap: true,
      headerClassName: "min-w-[12rem]",
      render: (row) => (
        <span className="ni-cell-stack nrep-page">
          <strong>{row.pageTitle || row.pagePath}</strong>
          {row.pageTitle && <span className="ni-muted">{row.pagePath}</span>}
        </span>
      ),
      sortValue: (row) => row.pagePath,
    },
    {
      key: "views",
      header: "Views",
      align: "right",
      render: (row) => <strong>{inr(row.views)}</strong>,
      sortValue: (row) => row.views,
    },
    {
      key: "users",
      header: "Visitors",
      align: "right",
      render: (row) => inr(row.users),
      sortValue: (row) => row.users,
    },
    {
      key: "averageDurationSeconds",
      header: "Avg stay",
      align: "right",
      render: (row) => formatDuration(row.averageDurationSeconds),
      sortValue: (row) => row.averageDurationSeconds,
    },
  ];

  return (
    <section className="ni" aria-labelledby="nan-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nan-title" className="ni-title">
            Live analytics
          </h1>
          <p className="ni-lede">
            Real-time Aquakart ecommerce visitor activity. Refreshes every 15
            seconds
            {data?.generatedAt
              ? ` · last updated ${timeLabel(data.generatedAt)}`
              : ""}
            .
          </p>
        </div>
        <div className="ni-head-actions">
          <button
            type="button"
            className="nui-pill-btn"
            onClick={() => void load(true)}
            disabled={loading}
          >
            <RefreshCw
              aria-hidden="true"
              className={loading ? "ni-spin" : undefined}
            />
            Refresh
          </button>
        </div>
      </header>

      {error && (
        <p className="nrep-note is-bad" role="alert">
          {error}
        </p>
      )}

      <ul className="ni-stats is-4" aria-label="Visitor summary">
        {stats.map((stat) => (
          <li key={stat.label} className="ni-stat">
            <p className="ni-stat-label nrep-stat-label">
              {stat.icon}
              {stat.label}
            </p>
            <p className="ni-stat-value">{first ? "…" : stat.value}</p>
            {stat.foot && <p className="ni-stat-foot">{stat.foot}</p>}
          </li>
        ))}
      </ul>

      <div className="nrep-pair is-tables">
        <AquaGenericTable
          heading="Live visitors"
          subHeading="Active when the page heartbeat was seen within the last 2 minutes."
          columns={visitorColumns}
          data={data?.liveVisitors || []}
          isLoading={first}
          emptyMessage="No active visitors right now"
          getRowId={(row) => row.sessionId}
          pageSizeOptions={[10, 25, 50]}
        />
        <AquaGenericTable
          heading="Top pages"
          subHeading="Last 24 hours"
          columns={pageColumns}
          data={data?.topPages || []}
          isLoading={first}
          emptyMessage="No page views in the last 24 hours"
          getRowId={(row) => row.pagePath}
          pageSizeOptions={[10, 25, 50]}
        />
      </div>
    </section>
  );
}
