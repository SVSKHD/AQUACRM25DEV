import { useEffect, useRef } from "react";
import {
  Megaphone,
  MessageSquare,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import { BroadcastDialogs } from "../../components/tabs/NotificationsTab";
import {
  useBroadcastsScreen,
  type Customer,
  type Notification,
} from "../../components/tabs/useBroadcastsScreen";
import "../billing/invoicesScreen.css";
import "./customersScreen.css";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const rupees = (value: number) => `₹${value.toLocaleString("en-IN")}`;

const RECIPIENT_LABEL: Record<string, string> = {
  selected: "Selected",
  high_value: "High value",
  all: "All",
};

const sentWhen = (value?: string) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      });
};

/**
 * Customers → Broadcasts in the new UI. Customers, history, the bulk and
 * single WhatsApp sends and both dialogs come from useBroadcastsScreen /
 * BroadcastDialogs (shared with the classic NotificationsTab).
 */
export default function BroadcastsScreen() {
  const s = useBroadcastsScreen();
  const {
    notifications,
    customers,
    showModal,
    setShowModal,
    loading,
    searchQuery,
    setSearchQuery,
    setCurrentPage,
    showMessageDialog,
    fetchNotifications,
    fetchCustomers,
    handleDelete,
    filteredCustomers,
    openMessageDialog,
  } = s;

  const searchRef = useRef<HTMLInputElement>(null);

  // "/" focuses search and "N" opens a new broadcast (not while typing,
  // with modifiers, or while a dialog is open).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.defaultPrevented ||
        showModal ||
        showMessageDialog ||
        isTyping(event.target) ||
        document.querySelector('[aria-modal="true"], [role="dialog"]')
      )
        return;
      if (event.key === "/") {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        setShowModal(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showModal, showMessageDialog, setShowModal]);

  // Same figures as the classic cards.
  const stats = [
    { label: "Total customers", value: customers.length, foot: "" },
    {
      label: "High-value customers",
      value: customers.filter((c) => c.total_spent >= 50000).length,
      foot: "₹50,000 or more invoiced",
    },
    {
      label: "Messages sent",
      value: notifications.filter((n) => n.status === "sent").length,
      foot: "",
    },
  ];

  const customerLabel = (row: Customer) =>
    row.customer_name || row.customer_phone || "customer";

  const actions: AquaTableAction<Customer>[] = [
    {
      label: "Send WhatsApp",
      icon: <MessageSquare aria-hidden="true" />,
      onClick: (row) => openMessageDialog(row),
      hidden: (row) => !row.customer_phone,
    },
  ];

  const columns: AquaTableColumn<Customer>[] = [
    {
      key: "customer_name",
      header: "Customer",
      render: (row) => <strong>{row.customer_name || "—"}</strong>,
      sortValue: (row) => row.customer_name.toLowerCase(),
    },
    {
      key: "customer_phone",
      header: "Phone",
      render: (row) =>
        row.customer_phone || <span className="ni-muted">No phone</span>,
    },
    {
      key: "customer_email",
      header: "Email",
      render: (row) =>
        row.customer_email && row.customer_email !== row.customer_phone ? (
          row.customer_email
        ) : (
          <span className="ni-muted">—</span>
        ),
    },
    {
      key: "total_spent",
      header: "Total spent",
      align: "right",
      render: (row) => rupees(row.total_spent),
      sortValue: (row) => row.total_spent,
    },
  ];

  const renderRowActions = (row: Customer) => (
    <div
      className="ni-row-actions"
      role="group"
      aria-label={`Actions for ${customerLabel(row)}`}
    >
      <button
        type="button"
        className="ni-row-action"
        disabled={!row.customer_phone}
        title={
          row.customer_phone
            ? "Send WhatsApp message"
            : "No phone number available"
        }
        aria-label={`Send WhatsApp to ${customerLabel(row)}`}
        onClick={(event) => {
          event.stopPropagation();
          openMessageDialog(row);
        }}
      >
        <MessageSquare aria-hidden="true" />
        Send WhatsApp
      </button>
    </div>
  );

  const historyMeta = (item: Notification) =>
    [
      item.recipient_type === "high_value" && item.min_purchase_amount
        ? `High value (${rupees(item.min_purchase_amount)}+)`
        : RECIPIENT_LABEL[item.recipient_type] || item.recipient_type,
      `${item.sent_count} recipients`,
      sentWhen(item.created_at),
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <section className="ni" aria-labelledby="nb-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nb-title" className="ni-title">
            Broadcasts
          </h1>
          <p className="ni-lede">
            Send approved WhatsApp templates to your customers.
          </p>
        </div>
        <div className="ni-head-actions">
          <button
            type="button"
            className="nui-pill-btn is-primary"
            onClick={() => setShowModal(true)}
          >
            <Megaphone aria-hidden="true" /> New broadcast <kbd>N</kbd>
          </button>
        </div>
      </header>

      <ul className="ni-stats is-3" aria-label="Broadcasts summary">
        {stats.map((stat) => (
          <li key={stat.label} className="ni-stat">
            <p className="ni-stat-label">{stat.label}</p>
            <p className="ni-stat-value">
              {loading ? "…" : stat.value.toLocaleString("en-IN")}
            </p>
            {stat.foot && <p className="ni-stat-foot">{stat.foot}</p>}
          </li>
        ))}
      </ul>

      <div className="ni-filterbar" role="group" aria-label="Find customers">
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by name, phone, email…"
            aria-label="Search customers"
            aria-keyshortcuts="/"
          />
          {!searchQuery && <kbd aria-hidden="true">/</kbd>}
        </label>
        <div className="ni-filters">
          <button
            type="button"
            className="ni-icon-btn"
            onClick={() => {
              void fetchNotifications();
              void fetchCustomers();
            }}
            disabled={loading}
            aria-label="Refresh customers and history"
            title="Refresh customers and history"
          >
            <RefreshCw
              aria-hidden="true"
              className={loading ? "ni-spin" : undefined}
            />
          </button>
        </div>
      </div>

      <AquaGenericTable
        heading="Customers"
        subHeading={`${filteredCustomers.length.toLocaleString("en-IN")} customers from invoices · highest spend first`}
        columns={columns}
        data={filteredCustomers}
        isLoading={loading}
        emptyMessage="No customers found"
        emptyHint={
          searchQuery
            ? "Try a different search term."
            : "Customer data will appear here."
        }
        onRowClick={(row) => {
          if (row.customer_phone) openMessageDialog(row);
        }}
        actions={actions}
        rowFooter={renderRowActions}
        getRowId={(row) =>
          row.customer_email || row.customer_phone || row.customer_name
        }
        pageSizeOptions={[10, 25, 50]}
      />

      <section className="nb-history" aria-labelledby="nb-history-title">
        <h2 id="nb-history-title">Message history</h2>
        {notifications.length === 0 ? (
          <p className="ni-muted nb-empty">
            {loading
              ? "Loading history…"
              : "No messages yet. Send your first broadcast to customers."}
          </p>
        ) : (
          <ul>
            {notifications.map((item) => (
              <li key={item.id} className="nb-item">
                <div className="nb-item-text">
                  <strong>{item.title}</strong>
                  <span className="ni-muted">{historyMeta(item)}</span>
                  <span className="nb-message">{item.message}</span>
                </div>
                <span
                  className={`ni-chip ${item.status === "sent" ? "is-good" : ""}`}
                >
                  {item.status === "sent" ? "Sent" : "Draft"}
                </span>
                <button
                  type="button"
                  className="ni-icon-btn nb-delete"
                  aria-label={`Delete ${item.title}`}
                  title="Delete from history"
                  onClick={() => void handleDelete(item.id)}
                >
                  <Trash2 aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <BroadcastDialogs s={s} />
    </section>
  );
}
