import { useEffect, useRef } from "react";
import {
  Copy,
  Edit2,
  Eye,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import { CustomerDialogs } from "../../components/tabs/CustomerDialogs";
import {
  formatINR,
  ROLE_LABELS,
  safeDate,
  useCustomersScreen,
  type CustomerProfile,
  type CustomerSourceTab,
} from "../../components/tabs/useCustomersScreen";
import "../billing/invoicesScreen.css";
import "./customersScreen.css";

import { inr } from "../../utils/intlCache";

type Props = {
  source: CustomerSourceTab;
  onSourceChange: (source: CustomerSourceTab) => void;
};

const SOURCES: { value: CustomerSourceTab; label: string }[] = [
  { value: "online", label: "Online ecommerce" },
  { value: "offline", label: "Offline invoices" },
];

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const nameOf = (customer: CustomerProfile) => customer.name || "Customer";

/**
 * Customers → Customers in the new UI. Loading, search, saves and the drawers
 * come from useCustomersScreen / CustomerDialogs (shared with the classic
 * CustomersTab).
 */
export default function CustomersScreen({ source, onSourceChange }: Props) {
  const s = useCustomersScreen(source);
  const {
    filteredCustomers,
    loading,
    searchQuery,
    setSearchQuery,
    loadCustomers,
    openCreate,
    openDetails,
    openEdit,
    deleteProfile,
    copy,
    sendWhatsApp,
    selectedCustomer,
    showUserForm,
  } = s;

  const searchRef = useRef<HTMLInputElement>(null);
  const busy = Boolean(selectedCustomer || showUserForm);

  // "/" focuses search and "N" adds a customer (not while typing, with
  // modifiers, or while a drawer is open).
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

  // Same actions as the classic row icons.
  const actions: AquaTableAction<CustomerProfile>[] = [
    {
      label: "View",
      icon: <Eye aria-hidden="true" />,
      onClick: (row) => void openDetails(row),
    },
    {
      label: "WhatsApp",
      icon: <MessageCircle aria-hidden="true" />,
      onClick: (row) => sendWhatsApp(row.phone),
      hidden: (row) => !row.phone,
    },
    {
      label: "Edit",
      icon: <Edit2 aria-hidden="true" />,
      onClick: (row) => openEdit(row),
    },
    {
      label: "Delete",
      icon: <Trash2 aria-hidden="true" />,
      onClick: (row) => void deleteProfile(row),
      tone: "danger",
    },
  ];

  const columns: AquaTableColumn<CustomerProfile>[] = [
    {
      key: "name",
      header: "Customer",
      wrap: true,
      render: (row) => (
        <span className="ni-cell-stack">
          <strong>{nameOf(row)}</strong>
          <span className="ni-muted">
            {row.source === "online"
              ? `Online · ${ROLE_LABELS[row.role] || `role ${row.role}`}`
              : "Offline · invoice"}
          </span>
        </span>
      ),
      sortValue: (row) => nameOf(row).toLowerCase(),
    },
    {
      key: "phone",
      header: "Phone",
      render: (row) =>
        row.phone ? (
          <button
            type="button"
            className="nc-copy"
            onClick={(event) => {
              event.stopPropagation();
              copy(row.phone);
            }}
            aria-label={`Copy phone ${row.phone}`}
            title="Copy phone"
          >
            <span className="ni-mono">{row.phone}</span>
            <Copy aria-hidden="true" />
          </button>
        ) : (
          <span className="ni-muted">—</span>
        ),
    },
    {
      key: "email",
      header: "Email",
      render: (row) =>
        row.email ? (
          <span className="nc-email">{row.email}</span>
        ) : (
          <span className="ni-muted">—</span>
        ),
      sortValue: (row) => row.email.toLowerCase(),
    },
    {
      key: "address",
      header: "Address",
      wrap: true,
      headerClassName: "min-w-[14rem]",
      render: (row) =>
        row.address ? (
          <span className="nc-address" title={row.address}>
            {row.address}
          </span>
        ) : (
          <span className="ni-muted">—</span>
        ),
    },
    {
      key: "invoiceLogin",
      header: "Invoice login",
      render: (row) => (
        <span
          className={`ni-chip ${row.invoiceLoginLinked ? "is-good" : ""}`}
          title={
            row.invoiceProfileEnrichedAt
              ? `Profile enriched ${safeDate(row.invoiceProfileEnrichedAt)}`
              : undefined
          }
        >
          {row.invoiceLoginLinked ? "Linked & enriched" : "Not linked"}
        </span>
      ),
      sortValue: (row) => (row.invoiceLoginLinked ? 1 : 0),
    },
    {
      key: "activity",
      header: "Activity",
      render: (row) => (
        <span className="nc-activity">
          {(
            [
              ["orders", row.ordersCount, "Orders"],
              ["invoices", row.invoicesCount, "Invoices"],
              ["reviews", row.reviewsCount, "Reviews"],
            ] as const
          ).map(([tab, count, label]) => (
            <button
              key={tab}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                void openDetails(row, tab);
              }}
              aria-label={`${count} ${label} for ${nameOf(row)}`}
            >
              <strong>{count}</strong> {label}
            </button>
          ))}
        </span>
      ),
      sortValue: (row) => row.ordersCount + row.invoicesCount,
    },
    {
      key: "totalSpent",
      header: "Total spent",
      align: "right",
      render: (row) =>
        row.totalSpent > 0 ? (
          <strong className="ni-amount">{formatINR(row.totalSpent)}</strong>
        ) : (
          <span className="ni-muted">—</span>
        ),
      sortValue: (row) => row.totalSpent,
    },
  ];

  const renderRowActions = (row: CustomerProfile) => (
    <div
      className="ni-row-actions"
      role="group"
      aria-label={`Actions for ${nameOf(row)}`}
    >
      {actions
        .filter((action) => !action.hidden?.(row))
        .map((action) => (
          <button
            key={action.label}
            type="button"
            className={`ni-row-action${action.tone === "danger" ? " is-danger" : ""}`}
            aria-label={`${action.label} ${nameOf(row)}`}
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

  const addLabel =
    source === "online" ? "Add online user" : "Add offline customer";

  return (
    <section className="ni" aria-labelledby="nc-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nc-title" className="ni-title">
            Customers
          </h1>
          <p className="ni-lede">
            Online ecommerce users and offline invoice customers.
          </p>
        </div>
        <div className="ni-head-actions">
          <button
            type="button"
            className="nui-pill-btn is-primary"
            onClick={openCreate}
          >
            <Plus aria-hidden="true" /> {addLabel} <kbd>N</kbd>
          </button>
        </div>
      </header>

      <div className="ni-filterbar" role="group" aria-label="Find customers">
        <div
          className="nui-segmented"
          role="group"
          aria-label="Customer source"
        >
          {SOURCES.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={source === option.value}
              onClick={() => onSourceChange(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search name, phone, email, address…"
            aria-label="Search customers"
            aria-keyshortcuts="/"
          />
          {!searchQuery && <kbd aria-hidden="true">/</kbd>}
        </label>
        <button
          type="button"
          className="ni-icon-btn"
          onClick={() => void loadCustomers(source)}
          disabled={loading}
          aria-label="Refresh customers"
          title="Refresh customers"
        >
          <RefreshCw
            aria-hidden="true"
            className={loading ? "ni-spin" : undefined}
          />
        </button>
      </div>

      <AquaGenericTable
        heading={source === "online" ? "Online customers" : "Offline customers"}
        subHeading={`${inr(filteredCustomers.length)} records · select a row to open it`}
        columns={columns}
        data={filteredCustomers}
        isLoading={loading}
        emptyMessage="No customers found"
        emptyHint={
          searchQuery ? "Try another name, phone or email." : undefined
        }
        onRowClick={(row) => void openDetails(row)}
        actions={actions}
        rowFooter={renderRowActions}
        getRowId={(row) => `${row.source}-${row.key || row.id}`}
        pageSizeOptions={[10, 25, 50]}
      />

      <CustomerDialogs s={s} />
    </section>
  );
}
