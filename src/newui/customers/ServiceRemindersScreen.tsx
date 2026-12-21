import { useEffect, useRef } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import {
  confirmationDropdownOptions,
  confirmationFilterOptions,
  deliveryStatusOptions,
  formatDate,
  reminderTypeOptions,
  useServiceRemindersScreen,
  type Reminder,
} from "../../components/tabs/useServiceRemindersScreen";
import "../billing/invoicesScreen.css";
import "../sales/salesScreens.css";
import "./customersScreen.css";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const typeLabel = (type: string) =>
  reminderTypeOptions.find((option) => option.value === type)?.label ||
  type.split("-").join(" ");

const deliveryTone: Record<string, string> = {
  sent: "is-good",
  confirmed: "is-good",
  failed: "is-bad",
};

const deliveryLabel = (status: string) =>
  deliveryStatusOptions.find((option) => option.value === status)?.label ||
  status;

/** The two success texts the shared hook sets; anything else is an error. */
const SUCCESS = new Set(["Confirmation updated.", "WhatsApp reminder resent."]);

/**
 * Customers → Service reminders in the new UI. Loading, filters, the
 * confirmation update and Resend come from useServiceRemindersScreen
 * (shared with the classic ServiceRemindersTab).
 */
export default function ServiceRemindersScreen() {
  const {
    items,
    page,
    setPage,
    pages,
    total,
    search,
    setSearch,
    type,
    setType,
    deliveryStatus,
    setDeliveryStatus,
    confirmationStatus,
    setConfirmationStatus,
    loading,
    workingId,
    message,
    setMessage,
    load,
    applySearch,
    updateStatus,
    resend,
  } = useServiceRemindersScreen();

  const searchRef = useRef<HTMLInputElement>(null);

  // "/" focuses search (not while typing, with modifiers or in a dialog).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.defaultPrevented ||
        isTyping(event.target) ||
        document.querySelector('[aria-modal="true"], [role="dialog"]')
      )
        return;
      if (event.key === "/") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Same figures as the classic cards: Total is the server total, the rest
  // count the loaded page.
  const stats = [
    { label: "Total", value: total, tone: "", foot: "" },
    {
      label: "Sent",
      value: items.filter((x) => x.status === "sent").length,
      tone: "",
      foot: "On this page",
    },
    {
      label: "Confirmed",
      value: items.filter((x) => x.confirmationStatus === "confirmed").length,
      tone: "is-good",
      foot: "On this page",
    },
    {
      label: "Failed",
      value: items.filter((x) => x.status === "failed").length,
      tone: "is-bad",
      foot: "On this page",
    },
  ];

  const customerName = (row: Reminder) => row.customerName || "Customer";

  const actions: AquaTableAction<Reminder>[] = [
    {
      label: "Resend",
      icon: <RefreshCw aria-hidden="true" />,
      // Phone cards: same guard as the disabled desktop button.
      onClick: (row) => {
        if (workingId !== row._id) void resend(row._id);
      },
    },
  ];

  const columns: AquaTableColumn<Reminder>[] = [
    {
      key: "customer",
      header: "Customer",
      render: (row) => (
        <span className="ni-cell-stack">
          <strong>{customerName(row)}</strong>
          <span className="ni-muted">{row.customerPhone || "No phone"}</span>
        </span>
      ),
    },
    {
      key: "product",
      header: "Invoice / Product",
      wrap: true,
      headerClassName: "min-w-[14rem]",
      render: (row) => (
        <span className="ni-cell-stack">
          <span>{row.productName}</span>
          <a
            className="nsr-link"
            href={`/admin/invoice/${row.invoiceId}`}
            target="_blank"
            rel="noreferrer"
            onClick={(event) => event.stopPropagation()}
          >
            {row.invoiceNo || "View invoice"}
            <ExternalLink aria-hidden="true" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </span>
      ),
    },
    {
      key: "reminder",
      header: "Reminder",
      render: (row) => (
        <span className="ni-cell-stack">
          <span>{typeLabel(row.reminderType)}</span>
          <span className="ni-muted">Due {formatDate(row.dueDate)}</span>
        </span>
      ),
    },
    {
      key: "delivery",
      header: "Delivery",
      render: (row) => (
        <span className="ni-cell-stack nsr-delivery">
          <span className={`ni-chip ${deliveryTone[row.status] || ""}`}>
            {deliveryLabel(row.status)}
          </span>
          <span className="ni-muted">{row.attemptCount || 0} attempt(s)</span>
          {row.errorCode && <span className="nsr-error">{row.errorCode}</span>}
        </span>
      ),
    },
    {
      key: "confirmation",
      header: "Confirmation",
      render: (row) => (
        <span className="nsr-confirm">
          <label
            className="ni-filter"
            onClick={(event) => event.stopPropagation()}
          >
            <select
              value={row.confirmationStatus || "unconfirmed"}
              disabled={workingId === row._id}
              onChange={(event) =>
                void updateStatus(row._id, event.target.value)
              }
              aria-label={`Confirmation status for ${customerName(row)}`}
            >
              {confirmationDropdownOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          <span className="ni-muted">
            {row.confirmedBy
              ? `By ${row.confirmedBy} · ${formatDate(row.confirmedAt)}`
              : "Awaiting customer"}
          </span>
        </span>
      ),
    },
  ];

  const renderRowActions = (row: Reminder) => (
    <div
      className="ni-row-actions"
      role="group"
      aria-label={`Actions for ${customerName(row)}`}
    >
      <button
        type="button"
        className="ni-row-action"
        disabled={workingId === row._id}
        aria-label={`Resend reminder to ${customerName(row)}`}
        onClick={(event) => {
          event.stopPropagation();
          void resend(row._id);
        }}
      >
        <RefreshCw aria-hidden="true" />
        {workingId === row._id ? "Working…" : "Resend"}
      </button>
    </div>
  );

  const filterPill = (
    label: string,
    value: string,
    options: { value: string; label: string }[],
    onChange: (value: string) => void,
  ) => (
    <label className={`ni-filter${value ? " is-active" : ""}`}>
      <span className="ni-filter-label">{label}:</span>
      <select
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setPage(1);
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" />
    </label>
  );

  return (
    <section className="ni" aria-labelledby="nsr-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nsr-title" className="ni-title">
            Service reminders
          </h1>
          <p className="ni-lede">
            Track delivery, contact customers, and record confirmation.
          </p>
        </div>
      </header>

      {message && (
        <div
          className={`no-feedback ${SUCCESS.has(message) ? "is-good" : "is-bad"}`}
          role="status"
        >
          <span>{message}</span>
          <button
            type="button"
            className="ni-icon-btn"
            aria-label="Dismiss message"
            onClick={() => setMessage("")}
          >
            <X aria-hidden="true" />
          </button>
        </div>
      )}

      <ul className="ni-stats is-4" aria-label="Reminders summary">
        {stats.map((stat) => (
          <li key={stat.label} className="ni-stat">
            <p className="ni-stat-label">{stat.label}</p>
            <p className={`ni-stat-value ${stat.value ? stat.tone : ""}`}>
              {loading && !items.length
                ? "…"
                : stat.value.toLocaleString("en-IN")}
            </p>
            {stat.foot && <p className="ni-stat-foot">{stat.foot}</p>}
          </li>
        ))}
      </ul>

      <form
        className="ni-filterbar"
        role="search"
        aria-label="Find reminders"
        onSubmit={(event) => {
          event.preventDefault();
          applySearch();
        }}
      >
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Customer, phone, invoice or product"
            aria-label="Search reminders"
            aria-keyshortcuts="/"
          />
          {!search && <kbd aria-hidden="true">/</kbd>}
        </label>
        <div className="ni-filters">
          {filterPill("Type", type, reminderTypeOptions, setType)}
          {filterPill(
            "Delivery",
            deliveryStatus,
            deliveryStatusOptions,
            setDeliveryStatus,
          )}
          {filterPill(
            "Confirmation",
            confirmationStatus,
            confirmationFilterOptions,
            setConfirmationStatus,
          )}
          <button
            type="button"
            className="ni-icon-btn"
            onClick={() => void load()}
            disabled={loading}
            aria-label="Refresh reminders"
            title="Refresh reminders"
          >
            <RefreshCw
              aria-hidden="true"
              className={loading ? "ni-spin" : undefined}
            />
          </button>
        </div>
      </form>

      <AquaGenericTable
        heading="Reminders"
        subHeading={`${total.toLocaleString("en-IN")} reminders · press Enter in search to search`}
        columns={columns}
        data={items}
        isLoading={loading}
        emptyMessage="No reminders found"
        emptyHint="Change the filters or the search."
        actions={actions}
        rowFooter={renderRowActions}
        getRowId={(row) => row._id}
        pageSizeOptions={[10]}
      />

      {pages > 1 && (
        <nav className="ni-pager" aria-label="Reminder pages">
          <button
            type="button"
            className="ni-icon-btn"
            aria-label="Previous reminder page"
            disabled={page <= 1 || loading}
            onClick={() => setPage((current) => current - 1)}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <span aria-live="polite">
            Page {page} of {pages}
          </span>
          <button
            type="button"
            className="ni-icon-btn"
            aria-label="Next reminder page"
            disabled={page >= pages || loading}
            onClick={() => setPage((current) => current + 1)}
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </nav>
      )}
    </section>
  );
}
