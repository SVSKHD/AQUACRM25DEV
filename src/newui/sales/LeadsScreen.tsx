import { useEffect, useRef } from "react";
import {
  ChevronDown,
  Edit2,
  Eye,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import { LeadDialogs } from "../../components/tabs/LeadsTab";
import {
  followUpFilterOptions,
  formatDateTime,
  leadStatusOptions,
  scoreOptions,
  statusLabel,
  useLeadsScreen,
  type Lead,
  type PaymentFilter,
} from "../../components/tabs/useLeadsScreen";
import "../billing/invoicesScreen.css";
import "./salesScreens.css";

type Props = {
  paymentFilter: PaymentFilter;
  onPaymentFilterChange: (value: PaymentFilter) => void;
};

const PAYMENT_OPTIONS: { value: PaymentFilter; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "cod", label: "Cash on delivery" },
  { value: "paid", label: "Paid" },
  { value: "all", label: "All leads" },
];

const SORT_OPTIONS = [
  { value: "score", label: "Score ↓" },
  { value: "follow_up", label: "Follow-up ↑" },
];

const DAY = 24 * 60 * 60 * 1000;

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const capitalise = (value?: string | null) =>
  value
    ? value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, " ")
    : "";

const scoreTone = (band?: string) =>
  band === "hot" ? "is-bad" : band === "warm" ? "is-warn" : "is-info";

const stageTone = (status?: string) => {
  if (status === "won") return "is-good";
  if (status === "lost") return "is-bad";
  if (status === "quote_sent" || status === "follow_up") return "is-warn";
  return "";
};

const paymentTone = (status?: string) =>
  status === "paid" ? "is-good" : status === "cod" ? "is-info" : "";

/** Same overdue rule as the classic cards. */
const isOverdue = (lead: Lead) =>
  Boolean(lead.next_follow_up) &&
  new Date(lead.next_follow_up as string).getTime() < Date.now() &&
  !["won", "lost"].includes(lead.status);

/** "Today", "in 3 days", "2 days ago" for the follow-up column. */
const relativeDay = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const startOf = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(date) - startOf(new Date())) / DAY);
  if (days === 0)
    return `Today ${date.toLocaleTimeString("en-IN", { timeStyle: "short" })}`;
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
};

/**
 * Sales → Leads in the new UI. Loading, filters, saves and the drawers come
 * from useLeadsScreen / LeadDialogs (shared with the classic LeadsTab).
 */
export default function LeadsScreen({
  paymentFilter,
  onPaymentFilterChange,
}: Props) {
  const s = useLeadsScreen(paymentFilter);
  const {
    summary,
    loading,
    search,
    setSearch,
    stageFilter,
    setStageFilter,
    scoreFilter,
    setScoreFilter,
    followUpFilter,
    setFollowUpFilter,
    sort,
    setSort,
    filteredLeads,
    fetchLeads,
    fetchSummary,
    openCreate,
    openEdit,
    deleteLead,
    selectedLead,
    setSelectedLead,
    formOpen,
  } = s;

  const searchRef = useRef<HTMLInputElement>(null);
  const busy = Boolean(selectedLead || formOpen);

  // "/" focuses search and "N" adds a lead (not while typing, with modifiers,
  // or while a drawer is open).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.defaultPrevented ||
        busy ||
        isTyping(event.target) ||
        document.querySelector('[aria-modal="true"], [role="dialog"]')
      )
        return;
      if (event.key === "/") {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        openCreate();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, openCreate]);

  const statusCounts = summary.by_status || {};
  const scoreCounts = summary.by_score_band || {};
  const activeCount = Object.entries(statusCounts)
    .filter(([status]) => !["won", "lost"].includes(status))
    .reduce((sum, [, count]) => sum + Number(count || 0), 0);
  const overdueCount = summary.follow_ups?.overdue || 0;

  const stats = [
    { label: "Active", value: activeCount, tone: "" },
    { label: "Hot leads", value: scoreCounts.hot || 0, tone: "" },
    {
      label: "Overdue follow-ups",
      value: overdueCount,
      tone: overdueCount > 0 ? "is-warn" : "",
    },
    { label: "Won", value: statusCounts.won || 0, tone: "is-good" },
    { label: "Lost", value: statusCounts.lost || 0, tone: "" },
  ];

  const paymentLabel =
    PAYMENT_OPTIONS.find((option) => option.value === paymentFilter)?.label ??
    "";

  const refresh = () => {
    void fetchLeads();
    void fetchSummary();
  };

  // Same actions as the classic card buttons.
  const actions: AquaTableAction<Lead>[] = [
    {
      label: "View",
      icon: <Eye aria-hidden="true" />,
      onClick: (row) => setSelectedLead(row),
    },
    {
      label: "Edit",
      icon: <Edit2 aria-hidden="true" />,
      onClick: (row) => openEdit(row),
    },
    {
      label: "Delete",
      icon: <Trash2 aria-hidden="true" />,
      onClick: (row) => void deleteLead(row),
      tone: "danger",
    },
  ];

  const columns: AquaTableColumn<Lead>[] = [
    {
      key: "contact_name",
      header: "Lead",
      wrap: true,
      render: (row) => (
        <span className="ni-cell-stack">
          <strong>{row.contact_name}</strong>
          {row.phone && <span className="ni-mono">{row.phone}</span>}
          <span className="ni-muted">
            {row.company_name || "Individual"} · {row.source || "manual"}
          </span>
        </span>
      ),
      sortValue: (row) => row.contact_name.toLowerCase(),
    },
    {
      key: "score",
      header: "Score",
      render: (row) => (
        <span className={`ni-chip ${scoreTone(row.score_band)}`}>
          {row.score ?? 0} · {capitalise(row.score_band || "cold")}
        </span>
      ),
      sortValue: (row) => row.score ?? 0,
    },
    {
      key: "status",
      header: "Stage",
      render: (row) => (
        <span className={`ni-chip ${stageTone(row.status)}`}>
          {statusLabel(row.status)}
        </span>
      ),
      sortValue: (row) => statusLabel(row.status),
    },
    {
      key: "next_follow_up",
      header: "Next follow-up",
      render: (row) => {
        if (!row.next_follow_up)
          return <span className="ni-muted">No follow-up</span>;
        const overdue = isOverdue(row);
        return (
          <span
            className={overdue ? "nl-overdue" : "ni-nowrap"}
            title={formatDateTime(row.next_follow_up)}
          >
            {overdue ? "Overdue · " : ""}
            {relativeDay(row.next_follow_up)}
          </span>
        );
      },
      sortValue: (row) =>
        row.next_follow_up ? new Date(row.next_follow_up).getTime() : Infinity,
    },
    {
      key: "locality",
      header: "Locality",
      wrap: true,
      render: (row) =>
        row.qualification?.locality || row.qualification?.pincode ? (
          <span className="ni-cell-stack">
            <span>{row.qualification?.locality || "—"}</span>
            {row.qualification?.pincode && (
              <span className="ni-muted">{row.qualification.pincode}</span>
            )}
          </span>
        ) : (
          <span className="ni-muted">—</span>
        ),
      sortValue: (row) => (row.qualification?.locality || "").toLowerCase(),
    },
    {
      key: "water",
      header: "Water",
      wrap: true,
      render: (row) => {
        const q = row.qualification || {};
        const hardness = q.hardness_ppm
          ? `${q.hardness_ppm} ppm`
          : q.hardness_level
            ? capitalise(q.hardness_level)
            : "";
        if (!q.water_source && !hardness)
          return <span className="ni-muted">—</span>;
        return (
          <span className="ni-cell-stack">
            <span>{capitalise(q.water_source) || "Source —"}</span>
            <span className="ni-muted">{hardness || "Hardness —"}</span>
          </span>
        );
      },
    },
    {
      key: "payment_status",
      header: "Payment",
      render: (row) => (
        <span className={`ni-chip ${paymentTone(row.payment_status)}`}>
          {row.payment_status === "cod"
            ? "COD"
            : capitalise(row.payment_status)}
        </span>
      ),
      sortValue: (row) => row.payment_status,
    },
  ];

  const renderRowActions = (row: Lead) => (
    <div
      className="ni-row-actions"
      role="group"
      aria-label={`Actions for ${row.contact_name}`}
    >
      {actions.map((action) => (
        <button
          key={action.label}
          type="button"
          className={`ni-row-action${action.tone === "danger" ? " is-danger" : ""}`}
          aria-label={`${action.label} ${row.contact_name}`}
          onClick={(event) => {
            event.stopPropagation();
            action.onClick(row);
          }}
        >
          {action.icon}
          {action.label}
        </button>
      ))}
    </div>
  );

  const filters: {
    label: string;
    value: string;
    options: { value: string; label: string }[];
    onChange: (value: string) => void;
    isDefault: boolean;
  }[] = [
    {
      label: "Payment",
      value: paymentFilter,
      options: PAYMENT_OPTIONS,
      onChange: (value) => onPaymentFilterChange(value as PaymentFilter),
      isDefault: paymentFilter === "pending",
    },
    {
      label: "Stage",
      value: stageFilter,
      options: [{ value: "all", label: "All stages" }, ...leadStatusOptions],
      onChange: setStageFilter,
      isDefault: stageFilter === "all",
    },
    {
      label: "Score",
      value: scoreFilter,
      options: scoreOptions,
      onChange: setScoreFilter,
      isDefault: scoreFilter === "all",
    },
    {
      label: "Follow-up",
      value: followUpFilter,
      options: followUpFilterOptions,
      onChange: setFollowUpFilter,
      isDefault: followUpFilter === "all",
    },
    {
      label: "Sort",
      value: sort,
      options: SORT_OPTIONS,
      onChange: (value) => setSort(value as "score" | "follow_up"),
      isDefault: sort === "score",
    },
  ];

  return (
    <section className="ni" aria-labelledby="nl-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nl-title" className="ni-title">
            Sales pipeline
          </h1>
          <p className="ni-lede">
            Aquakart leads from website, planner, WhatsApp and manual sales.
          </p>
        </div>
        <div className="ni-head-actions">
          <button
            type="button"
            className="nui-pill-btn is-primary"
            onClick={openCreate}
          >
            <Plus aria-hidden="true" /> Add lead <kbd>N</kbd>
          </button>
        </div>
      </header>

      <ul className="ni-stats is-5" aria-label="Pipeline summary">
        {stats.map((stat) => (
          <li key={stat.label} className="ni-stat">
            <p className="ni-stat-label">{stat.label}</p>
            <p className={`ni-stat-value ${stat.tone}`}>
              {stat.value.toLocaleString("en-IN")}
            </p>
          </li>
        ))}
      </ul>

      <div className="ni-filterbar" role="group" aria-label="Find leads">
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, phone, locality, PIN…"
            aria-label="Search leads"
            aria-keyshortcuts="/"
          />
          {!search && <kbd aria-hidden="true">/</kbd>}
        </label>
        <div className="ni-filters">
          {filters.map((filter) => (
            <label
              key={filter.label}
              className={`ni-filter${filter.isDefault ? "" : " is-active"}`}
            >
              <span className="ni-filter-label">{filter.label}:</span>
              <select
                value={filter.value}
                onChange={(event) => filter.onChange(event.target.value)}
              >
                {filter.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" />
            </label>
          ))}
          <button
            type="button"
            className="ni-icon-btn"
            onClick={refresh}
            disabled={loading}
            aria-label="Refresh leads"
            title="Refresh leads"
          >
            <RefreshCw
              aria-hidden="true"
              className={loading ? "ni-spin" : undefined}
            />
          </button>
        </div>
      </div>

      <AquaGenericTable
        heading={
          paymentFilter === "all" ? "All leads" : `${paymentLabel} leads`
        }
        subHeading={`${filteredLeads.length.toLocaleString("en-IN")} records · select a row to open it`}
        columns={columns}
        data={filteredLeads}
        isLoading={loading}
        emptyMessage="No leads match this view"
        emptyHint="Change the filters, or add a lead."
        onRowClick={(row) => setSelectedLead(row)}
        actions={actions}
        rowFooter={renderRowActions}
        getRowId={(row) => row.id}
        pageSizeOptions={[25, 50, 100]}
      />

      <LeadDialogs s={s} />
    </section>
  );
}
