import { useEffect, useRef, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Edit2,
  History,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import JobDetail from "../../components/modular/jobs/JobDetail";
import { JobsDialogs } from "../../components/tabs/JobsDialogs";
import {
  EMPTY_FILTERS,
  useJobsScreen,
  type Filters,
} from "../../components/tabs/useJobsScreen";
import { useJobsAccess } from "../../hooks/useJobsAccess";
import type { ScheduledJob } from "../../services/jobsService";
import {
  describeSchedule,
  formatInZone,
  formatRelative,
  isDue,
} from "../../utils/jobSchedule";
import "../billing/invoicesScreen.css";
import "../sales/salesScreens.css";
import "./adminScreens.css";

import { inr } from "../../utils/intlCache";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/**
 * Admin → Scheduled jobs in the new UI. Loading, filters, the enable switch,
 * run / delete (with the same confirms), the form drawer and the job detail
 * page come from useJobsScreen / JobsDialogs / JobDetail (shared with the
 * classic JobsTab). Needs jobs.read; managing needs jobs.manage.
 */
export default function JobsScreen() {
  const { canRead, canManage } = useJobsAccess();

  if (canRead === undefined) {
    return (
      <section className="ni" aria-busy="true" aria-label="Scheduled jobs">
        <p className="nadm-empty">Loading…</p>
      </section>
    );
  }

  if (!canRead) {
    return (
      <section className="ni" aria-labelledby="njob-title">
        <header className="ni-head">
          <div className="ni-head-text">
            <h1 id="njob-title" className="ni-title">
              Scheduled jobs
            </h1>
          </div>
        </header>
        <div className="nadm-card nadm-locked">
          <Lock aria-hidden="true" />
          <p>
            You need the <code>jobs.read</code> permission to view scheduled
            jobs.
          </p>
        </div>
      </section>
    );
  }

  return <JobsWorkspace canManage={canManage === true} />;
}

function NextRun({
  job,
  running,
  now,
}: {
  job: ScheduledJob;
  running: boolean;
  now: number;
}) {
  if (!job.enabled) return <span className="ni-muted">Paused</span>;
  if (running) return <span className="ni-chip is-info">Running now</span>;
  if (!job.nextRunAt) return <span className="ni-muted">—</span>;
  if (isDue(job, now))
    return (
      <span
        className="ni-chip is-warn"
        title="The scheduler checks every 30 s, so the job starts shortly."
      >
        Due
      </span>
    );
  return (
    <span className="ni-cell-stack">
      <span>{formatRelative(job.nextRunAt, now)}</span>
      <span className="ni-muted">
        {formatInZone(job.nextRunAt, job.timezone)}
      </span>
    </span>
  );
}

const STATUS_LABEL = {
  running: "Running",
  success: "Success",
  failed: "Failed",
} as const;
const STATUS_TONE = {
  running: "is-info",
  success: "is-good",
  failed: "is-bad",
} as const;

function JobsWorkspace({ canManage }: { canManage: boolean }) {
  const s = useJobsScreen();
  const {
    actions,
    jobs,
    pagination,
    page,
    setPage,
    filters,
    search,
    setSearch,
    loading,
    error,
    selectedJobId,
    setSelectedJobId,
    drawer,
    setDrawer,
    confirm,
    setConfirm,
    togglingIds,
    refreshKey,
    now,
    activeJobIds,
    actionLabel,
    loadJobs,
    setFilter,
    toggleEnabled,
    requestRun,
    actionOptions,
  } = s;
  const searchRef = useRef<HTMLInputElement>(null);
  const anyDialog = drawer.open || Boolean(confirm);
  const filtered = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);
  const openCreate = () => setDrawer({ open: true, job: null });

  // "/" focuses search and "N" opens a new job (not while typing, with
  // modifiers, on the detail page or while a dialog is open).
  useEffect(() => {
    if (selectedJobId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.defaultPrevented ||
        anyDialog ||
        isTyping(event.target) ||
        document.querySelector('[aria-modal="true"], [role="dialog"]')
      )
        return;
      if (event.key === "/") {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (
        event.key.toLowerCase() === "n" &&
        canManage &&
        actions.length
      ) {
        event.preventDefault();
        setDrawer({ open: true, job: null });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [actions.length, anyDialog, canManage, selectedJobId, setDrawer]);

  if (selectedJobId) {
    return (
      <section className="ni" aria-label="Scheduled job">
        <JobDetail
          jobId={selectedJobId}
          actionLabel={actionLabel}
          canManage={canManage}
          refreshKey={refreshKey}
          runningNow={activeJobIds.has(selectedJobId)}
          onBack={() => setSelectedJobId(null)}
          onEdit={(job) => setDrawer({ open: true, job })}
          onRun={requestRun}
          onDelete={(job) => setConfirm({ kind: "delete", job })}
        />
        <JobsDialogs s={s} />
      </section>
    );
  }

  const isRunning = (job: ScheduledJob) =>
    job.lastStatus === "running" || activeJobIds.has(job._id);

  const rowItems = (job: ScheduledJob) => {
    const running = isRunning(job);
    return [
      canManage && {
        label: "Run now",
        icon: <Play aria-hidden="true" />,
        disabled: running,
        onClick: () => requestRun(job),
      },
      canManage && {
        label: "Edit",
        icon: <Edit2 aria-hidden="true" />,
        onClick: () => setDrawer({ open: true, job }),
      },
      {
        label: "History",
        icon: <History aria-hidden="true" />,
        onClick: () => setSelectedJobId(job._id),
      },
      canManage &&
        !job.system && {
          label: "Delete",
          icon: <Trash2 aria-hidden="true" />,
          danger: true,
          onClick: () => setConfirm({ kind: "delete", job }),
        },
    ].filter(Boolean) as {
      label: string;
      icon: ReactNode;
      disabled?: boolean;
      danger?: boolean;
      onClick: () => void;
    }[];
  };

  const phoneActions: AquaTableAction<ScheduledJob>[] = [
    ...(canManage
      ? [
          {
            label: "Run now",
            icon: <Play aria-hidden="true" />,
            onClick: (job: ScheduledJob) => {
              if (!isRunning(job)) requestRun(job);
            },
          },
          {
            label: "Edit",
            icon: <Edit2 aria-hidden="true" />,
            onClick: (job: ScheduledJob) => setDrawer({ open: true, job }),
          },
        ]
      : []),
    {
      label: "History",
      icon: <History aria-hidden="true" />,
      onClick: (job: ScheduledJob) => setSelectedJobId(job._id),
    },
  ];

  const columns: AquaTableColumn<ScheduledJob>[] = [
    {
      key: "name",
      header: "Name",
      wrap: true,
      headerClassName: "min-w-[14rem]",
      render: (job) => (
        <span className="ni-cell-stack">
          <strong>
            {job.name}
            {job.system && (
              <span className="ni-chip nadm-system">Built-in</span>
            )}
          </strong>
          {job.description && (
            <span className="ni-muted njob-desc">{job.description}</span>
          )}
        </span>
      ),
    },
    {
      key: "action",
      header: "Action",
      wrap: true,
      render: (job) => actionLabel(job.action),
    },
    {
      key: "schedule",
      header: "Schedule",
      wrap: true,
      render: (job) => describeSchedule(job),
    },
    {
      key: "enabled",
      header: "Enabled",
      render: (job) => (
        <button
          type="button"
          role="switch"
          aria-checked={job.enabled}
          aria-label={job.enabled ? `Pause ${job.name}` : `Resume ${job.name}`}
          className="nadm-switch is-compact"
          disabled={!canManage || togglingIds.has(job._id)}
          onClick={(event) => {
            event.stopPropagation();
            void toggleEnabled(job);
          }}
        >
          <span className="nadm-switch-track" aria-hidden="true">
            <span className="nadm-switch-thumb" />
          </span>
        </button>
      ),
    },
    {
      key: "next",
      header: "Next run",
      wrap: true,
      render: (job) => <NextRun job={job} running={isRunning(job)} now={now} />,
    },
    {
      key: "last",
      header: "Last status",
      wrap: true,
      render: (job) => {
        const status = isRunning(job) ? "running" : job.lastStatus;
        return (
          <span className="ni-cell-stack">
            {status ? (
              <span
                className={`ni-chip ${STATUS_TONE[status]}`}
                title={job.lastError || undefined}
              >
                {STATUS_LABEL[status]}
              </span>
            ) : (
              <span className="ni-muted">Never run</span>
            )}
            {job.lastRunAt && (
              <span className="ni-muted">
                {formatRelative(job.lastRunAt, now)}
              </span>
            )}
          </span>
        );
      },
    },
    {
      key: "runs",
      header: "Runs",
      align: "right",
      render: (job) => (
        <span className="ni-cell-stack">
          <span>{job.runCount}</span>
          {job.failureCount > 0 && (
            <span className="njob-failed">{job.failureCount} failed</span>
          )}
        </span>
      ),
    },
  ];

  const pill = (
    label: string,
    value: string,
    onChange: (value: string) => void,
    options: { value: string; label: string }[],
  ) => (
    <label className={`ni-filter${value ? " is-active" : ""}`}>
      <span className="ni-filter-label">{label}:</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" />
    </label>
  );

  const pages = pagination?.pages || 1;

  return (
    <section className="ni" aria-labelledby="njob-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="njob-title" className="ni-title">
            Scheduled jobs
          </h1>
          <p className="ni-lede">
            Automate WhatsApp, email and AI messages, and manage the CRM's
            built-in reminder jobs.
          </p>
        </div>
        <div className="ni-head-actions">
          {canManage && (
            <button
              type="button"
              className="nui-pill-btn is-primary"
              onClick={openCreate}
              disabled={!actions.length}
            >
              <Plus aria-hidden="true" /> New job <kbd>N</kbd>
            </button>
          )}
        </div>
      </header>

      <div className="ni-filterbar" role="group" aria-label="Find jobs">
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name"
            aria-label="Search jobs by name"
            aria-keyshortcuts="/"
          />
          {!search && <kbd aria-hidden="true">/</kbd>}
        </label>
        <div className="ni-filters">
          {pill(
            "Enabled",
            filters.enabled,
            (value) => setFilter({ enabled: value as Filters["enabled"] }),
            [
              { value: "", label: "Enabled & paused" },
              { value: "true", label: "Enabled" },
              { value: "false", label: "Paused" },
            ],
          )}
          {pill(
            "Status",
            filters.status,
            (value) => setFilter({ status: value as Filters["status"] }),
            [
              { value: "", label: "Any status" },
              { value: "running", label: "Running" },
              { value: "success", label: "Success" },
              { value: "failed", label: "Failed" },
            ],
          )}
          {pill(
            "Action",
            filters.action,
            (value) => setFilter({ action: value }),
            [
              { value: "", label: "All actions" },
              ...actionOptions.map((action) => ({
                value: action.key,
                label: `${action.label}${action.systemOnly ? " (built-in)" : ""}`,
              })),
            ],
          )}
          {pill(
            "Type",
            filters.system,
            (value) => setFilter({ system: value as Filters["system"] }),
            [
              { value: "", label: "Built-in & custom" },
              { value: "true", label: "Built-in" },
              { value: "false", label: "Custom" },
            ],
          )}
          <button
            type="button"
            className="ni-icon-btn"
            onClick={() => void loadJobs()}
            disabled={loading}
            aria-label="Refresh jobs"
            title="Refresh jobs"
          >
            <RefreshCw
              aria-hidden="true"
              className={loading ? "ni-spin" : undefined}
            />
          </button>
        </div>
      </div>

      {error && (
        <p className="no-feedback is-bad njob-error" role="alert">
          {error}
        </p>
      )}

      <AquaGenericTable
        heading="Jobs"
        subHeading={
          pagination
            ? `${inr(pagination.total)} jobs${pages > 1 ? ` · page ${page} of ${pages}` : ""}`
            : undefined
        }
        columns={columns}
        data={jobs}
        isLoading={loading}
        emptyMessage={
          filtered
            ? "No jobs match these filters."
            : canManage
              ? "No scheduled jobs yet. Choose New job to create one."
              : "No scheduled jobs yet."
        }
        onRowClick={(job) => setSelectedJobId(job._id)}
        actions={phoneActions}
        rowFooter={(job) => (
          <div
            className="ni-row-actions"
            role="group"
            aria-label={`Actions for ${job.name}`}
          >
            {rowItems(job).map((item) => (
              <button
                key={item.label}
                type="button"
                className={`ni-row-action${item.danger ? " is-danger" : ""}`}
                aria-label={`${item.label} ${job.name}`}
                disabled={item.disabled}
                onClick={(event) => {
                  event.stopPropagation();
                  item.onClick();
                }}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        )}
        getRowId={(job) => job._id}
        pageSizeOptions={[20, 50]}
      />

      {pages > 1 && (
        <nav className="ni-pager" aria-label="Job pages">
          <button
            type="button"
            className="ni-icon-btn"
            aria-label="Previous job page"
            disabled={page <= 1 || loading}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <span aria-live="polite">
            Page {page} of {pages}
          </span>
          <button
            type="button"
            className="ni-icon-btn"
            aria-label="Next job page"
            disabled={page >= pages || loading}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </nav>
      )}

      <JobsDialogs s={s} />
    </section>
  );
}
