import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  Edit2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import { ActivityDialogs } from "../../components/tabs/ActivitiesTab";
import {
  activityIcon,
  activityTypeOptions,
  formatDateTime,
  relatedTypeOptions,
  useActivitiesScreen,
  type Activity,
  type ActivityStatus,
  type ActivityType,
} from "../../components/tabs/useActivitiesScreen";
import "../billing/invoicesScreen.css";
import "./salesScreens.css";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/** Same overdue rule as the classic list. */
const isOverdue = (activity: Activity) =>
  activity.status === "pending" &&
  Boolean(activity.due_date) &&
  new Date(activity.due_date as string).getTime() < Date.now();

const typeLabel = (type: ActivityType) =>
  activityTypeOptions.find((option) => option.value === type)?.label || type;

const relatedTypeLabel = (type: string) =>
  relatedTypeOptions.find((option) => option.value === type)?.label || type;

/**
 * Sales → Activities in the new UI. Loading, saves, completing and the form
 * drawer come from useActivitiesScreen / ActivityDialogs (shared with the
 * classic ActivitiesTab).
 */
export default function ActivitiesScreen() {
  const s = useActivitiesScreen();
  const {
    activities,
    loading,
    statusFilter,
    setStatusFilter,
    typeFilter,
    setTypeFilter,
    fetchActivities,
    relatedLabel,
    openCreate,
    openEdit,
    toggleStatus,
    deleteActivity,
    overdueCount,
    formOpen,
  } = s;

  // Search narrows the loaded list only (the server call is unchanged).
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  const listed = useMemo(() => {
    const value = search.trim().toLowerCase();
    if (!value) return activities;
    return activities.filter((activity) =>
      [
        activity.title,
        activity.description,
        activity.type,
        activity.related_to,
        relatedLabel(activity),
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(value)),
    );
  }, [activities, search, relatedLabel]);

  // "/" focuses search and "N" adds an activity (not while typing, with
  // modifiers, or while the drawer is open).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.defaultPrevented ||
        formOpen ||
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
  }, [formOpen, openCreate]);

  const pending = activities.filter((a) => a.status === "pending").length;
  const completed = activities.filter((a) => a.status === "completed").length;
  const stats = [
    { label: "Pending", value: pending, tone: "" },
    {
      label: "Overdue",
      value: overdueCount,
      tone: overdueCount ? "is-bad" : "",
    },
    { label: "Completed", value: completed, tone: "is-good" },
  ];

  // Same actions as the classic list: the round icon completed/reopened.
  const actions: AquaTableAction<Activity>[] = [
    {
      label: "Complete",
      icon: <CheckCircle2 aria-hidden="true" />,
      onClick: (row) => void toggleStatus(row),
      hidden: (row) => row.status === "completed",
    },
    {
      label: "Reopen",
      icon: <RotateCcw aria-hidden="true" />,
      onClick: (row) => void toggleStatus(row),
      hidden: (row) => row.status !== "completed",
    },
    {
      label: "Edit",
      icon: <Edit2 aria-hidden="true" />,
      onClick: (row) => openEdit(row),
    },
    {
      label: "Delete",
      icon: <Trash2 aria-hidden="true" />,
      onClick: (row) => void deleteActivity(row),
      tone: "danger",
    },
  ];

  const columns: AquaTableColumn<Activity>[] = [
    {
      key: "title",
      header: "Activity",
      wrap: true,
      headerClassName: "min-w-[14rem]",
      render: (row) => (
        <span className="ni-cell-stack">
          <strong
            className={row.status === "completed" ? "na-done" : undefined}
          >
            {row.title}
          </strong>
          {row.description && (
            <span className="ni-muted nd-notes">{row.description}</span>
          )}
        </span>
      ),
      sortValue: (row) => row.title.toLowerCase(),
    },
    {
      key: "type",
      header: "Type",
      render: (row) => {
        const Icon = activityIcon[row.type] || CheckCircle2;
        return (
          <span className="na-type">
            <Icon aria-hidden="true" />
            {typeLabel(row.type)}
          </span>
        );
      },
      sortValue: (row) => row.type,
    },
    {
      key: "related",
      header: "Related to",
      wrap: true,
      render: (row) => (
        <span>
          <span className="ni-muted">
            {relatedTypeLabel(row.related_to)} ·{" "}
          </span>
          {relatedLabel(row)}
        </span>
      ),
    },
    {
      key: "due_date",
      header: "Due",
      render: (row) =>
        row.due_date ? (
          <span className={isOverdue(row) ? "nl-overdue" : "ni-nowrap"}>
            {formatDateTime(row.due_date)}
          </span>
        ) : (
          <span className="ni-muted">No due date</span>
        ),
      sortValue: (row) =>
        row.due_date ? new Date(row.due_date).getTime() : Infinity,
    },
    {
      key: "status",
      header: "Status",
      render: (row) =>
        row.status === "completed" ? (
          <span className="ni-chip is-good">Completed</span>
        ) : isOverdue(row) ? (
          <span className="ni-chip is-bad">Overdue</span>
        ) : (
          <span className="ni-chip">Pending</span>
        ),
      sortValue: (row) =>
        row.status === "completed" ? 2 : isOverdue(row) ? 0 : 1,
    },
  ];

  const renderRowActions = (row: Activity) => (
    <div
      className="ni-row-actions"
      role="group"
      aria-label={`Actions for ${row.title}`}
    >
      {actions
        .filter((action) => !action.hidden?.(row))
        .map((action) => (
          <button
            key={action.label}
            type="button"
            className={`ni-row-action${action.tone === "danger" ? " is-danger" : ""}`}
            aria-label={`${action.label} ${row.title}`}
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

  return (
    <section className="ni" aria-labelledby="na-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="na-title" className="ni-title">
            Sales activities
          </h1>
          <p className="ni-lede">
            Calls, emails, meetings, tasks and notes linked to CRM records.
          </p>
        </div>
        <div className="ni-head-actions">
          <button
            type="button"
            className="nui-pill-btn is-primary"
            onClick={openCreate}
          >
            <Plus aria-hidden="true" /> Add activity <kbd>N</kbd>
          </button>
        </div>
      </header>

      <ul className="ni-stats is-3" aria-label="Activities summary">
        {stats.map((stat) => (
          <li key={stat.label} className="ni-stat">
            <p className="ni-stat-label">{stat.label}</p>
            <p className={`ni-stat-value ${stat.tone}`}>
              {loading && !activities.length
                ? "…"
                : stat.value.toLocaleString("en-IN")}
            </p>
          </li>
        ))}
      </ul>

      <div className="ni-filterbar" role="group" aria-label="Find activities">
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search activities"
            aria-label="Search activities"
            aria-keyshortcuts="/"
          />
          {!search && <kbd aria-hidden="true">/</kbd>}
        </label>
        <div className="ni-filters">
          <label
            className={`ni-filter${statusFilter !== "all" ? " is-active" : ""}`}
          >
            <span className="ni-filter-label">Status:</span>
            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as "all" | ActivityStatus)
              }
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          <label
            className={`ni-filter${typeFilter !== "all" ? " is-active" : ""}`}
          >
            <span className="ni-filter-label">Type:</span>
            <select
              value={typeFilter}
              onChange={(event) =>
                setTypeFilter(event.target.value as "all" | ActivityType)
              }
            >
              <option value="all">All activity types</option>
              {activityTypeOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          <button
            type="button"
            className="ni-icon-btn"
            onClick={() => void fetchActivities()}
            disabled={loading}
            aria-label="Refresh activities"
            title="Refresh activities"
          >
            <RefreshCw
              aria-hidden="true"
              className={loading ? "ni-spin" : undefined}
            />
          </button>
        </div>
      </div>

      <AquaGenericTable
        heading="Activities"
        subHeading={`${listed.length.toLocaleString("en-IN")} records · select a row to edit it`}
        columns={columns}
        data={listed}
        isLoading={loading}
        emptyMessage="No activities in this view"
        emptyHint="Change the filters, or add an activity."
        onRowClick={(row) => openEdit(row)}
        actions={actions}
        rowFooter={renderRowActions}
        getRowId={(row) => row.id}
        pageSizeOptions={[25, 50, 100]}
      />

      <ActivityDialogs s={s} />
    </section>
  );
}
