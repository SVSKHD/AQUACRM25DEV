import { useEffect, useRef } from "react";
import {
  ArrowRightLeft,
  ChevronDown,
  ClipboardList,
  Edit2,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import QuotationDialogs from "../../components/tabs/QuotationDialogs";
import {
  formatCurrency,
  quotationStatusOptions,
  statusOptions,
  useQuotationsScreen,
  type Quotation,
  type QuotationsScreenProps,
} from "../../components/tabs/useQuotationsScreen";
import {
  movedPreInvoiceId,
  quotationMoveBlockedReason,
} from "../../utils/quotationPreInvoice";
import "./invoicesScreen.css";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/** "9 Dec 2026", as in the prototype. */
const shortDate = (value?: string) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

const statusTone = (status?: string) => {
  if (["Accepted", "Paid", "Converted", "Sold"].includes(status || ""))
    return "is-good";
  if (["Sent", "Payment Pending"].includes(status || "")) return "is-warn";
  if (["Rejected", "Expired"].includes(status || "")) return "is-bad";
  return "is-info";
};

/**
 * Billing → Quotations in the new UI. State, API calls and the drawers come
 * from useQuotationsScreen / QuotationDialogs (shared with the classic
 * QuotationsTab); only the layout is new.
 */
export default function QuotationsScreen(props: QuotationsScreenProps = {}) {
  const s = useQuotationsScreen(props);
  const {
    preInvoiceAccess,
    setStartPreInvoiceMove,
    quotations,
    loading,
    sendingId,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    viewingQuotation,
    setViewingQuotation,
    isFormOpen,
    moveTarget,
    totals,
    fetchQuotations,
    openCreate,
    openEdit,
    openQuotationLink,
    sendQuotation,
    sendFollowUpNow,
    deleteQuotation,
    openMove,
    changeStatus,
    onOpenPreInvoice,
  } = s;

  const searchRef = useRef<HTMLInputElement>(null);
  const busy = Boolean(isFormOpen || viewingQuotation || moveTarget);

  // "/" focuses search and "N" starts a new quotation, as in the prototype
  // (not while typing, with modifiers, or while a drawer is open).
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

  const view = (quotation: Quotation) => {
    setStartPreInvoiceMove(false);
    setViewingQuotation(quotation);
  };

  // Same actions, order and visibility rules as the classic tab.
  const actions: AquaTableAction<Quotation>[] = [
    {
      label: sendingId ? "Sending..." : "Send",
      icon: <Send aria-hidden="true" />,
      onClick: sendQuotation,
    },
    {
      label: "Follow-up now",
      icon: <RefreshCw aria-hidden="true" />,
      onClick: sendFollowUpNow,
    },
    { label: "View", icon: <Eye aria-hidden="true" />, onClick: view },
    {
      label: "Open link",
      icon: <ExternalLink aria-hidden="true" />,
      onClick: openQuotationLink,
    },
    {
      label: "Move to pre-invoice",
      icon: <ArrowRightLeft aria-hidden="true" />,
      onClick: (quotation) => {
        setStartPreInvoiceMove(true);
        setViewingQuotation(quotation);
      },
      hidden: (quotation) =>
        preInvoiceAccess.canManage !== true ||
        Boolean(quotationMoveBlockedReason(quotation)),
    },
    {
      label: "Open pre-invoice",
      icon: <ClipboardList aria-hidden="true" />,
      onClick: (quotation) => {
        const id = movedPreInvoiceId(quotation);
        if (id) onOpenPreInvoice?.(id);
      },
      hidden: (quotation) => !movedPreInvoiceId(quotation),
    },
    {
      label: "Move to invoice",
      icon: <FileText aria-hidden="true" />,
      onClick: (quotation) => openMove(quotation, false),
      hidden: (quotation) => Boolean(movedPreInvoiceId(quotation)),
    },
    {
      label: "Move to PO invoice",
      icon: <FileCheck2 aria-hidden="true" />,
      onClick: (quotation) => openMove(quotation, true),
      hidden: (quotation) => Boolean(movedPreInvoiceId(quotation)),
    },
    { label: "Edit", icon: <Edit2 aria-hidden="true" />, onClick: openEdit },
    {
      label: "Delete",
      icon: <Trash2 aria-hidden="true" />,
      onClick: deleteQuotation,
      tone: "danger",
    },
  ];

  const columns: AquaTableColumn<Quotation>[] = [
    {
      key: "quotationNo",
      header: "Quotation",
      render: (quotation) => (
        <strong className="ni-mono">{quotation.quotationNo || "—"}</strong>
      ),
      sortValue: (quotation) => quotation.quotationNo || "",
    },
    {
      key: "date",
      header: "Date",
      render: (quotation) => (
        <span className="ni-nowrap">
          {shortDate(quotation.date || quotation.createdAt)}
        </span>
      ),
      sortValue: (quotation) =>
        new Date(quotation.date || quotation.createdAt || 0).getTime() || 0,
    },
    {
      key: "customerDetails.name",
      header: "Customer",
      wrap: true,
      render: (quotation) => (
        <span className="ni-cell-stack">
          <strong>{quotation.customerDetails?.name || "—"}</strong>
          {quotation.customerDetails?.phone && (
            <span className="ni-muted">{quotation.customerDetails.phone}</span>
          )}
        </span>
      ),
      sortValue: (quotation) =>
        (quotation.customerDetails?.name || "").toLowerCase(),
    },
    {
      key: "products",
      header: "Items",
      wrap: true,
      headerClassName: "min-w-[12rem]",
      render: (quotation) => {
        const products = quotation.products || [];
        if (!products.length) return <span className="ni-muted">No items</span>;
        return (
          <span className="ni-items">
            {products
              .slice(0, 3)
              .map(
                (product) =>
                  `${product.productQuantity > 1 ? `${product.productQuantity}× ` : ""}${product.productName}`,
              )
              .join(", ")}
            {products.length > 3 && (
              <span className="ni-muted"> +{products.length - 3} more</span>
            )}
          </span>
        );
      },
      sortValue: (quotation) => quotation.products?.length || 0,
    },
    {
      key: "totalAmount",
      header: "Total",
      align: "right",
      render: (quotation) => (
        <strong className="ni-amount">
          {formatCurrency(quotation.totalAmount)}
        </strong>
      ),
      sortValue: (quotation) => Number(quotation.totalAmount) || 0,
    },
    {
      key: "status",
      header: "Status",
      render: (quotation) => (
        <label
          className={`ni-status ${statusTone(quotation.status)}`}
          onClick={(event) => event.stopPropagation()}
        >
          <span className="ni-sr">
            Status of {quotation.quotationNo || "quotation"}
          </span>
          <select
            value={quotation.status || "Draft"}
            onChange={(event) => changeStatus(quotation, event.target.value)}
          >
            {quotationStatusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" />
        </label>
      ),
      sortValue: (quotation) => quotation.status || "",
    },
  ];

  const renderRowActions = (quotation: Quotation) => (
    <div
      className="ni-row-actions"
      role="group"
      aria-label={`Actions for ${quotation.quotationNo}`}
    >
      {actions
        .filter((action) => !action.hidden?.(quotation))
        .map((action) => (
          <button
            key={action.label}
            type="button"
            className={`ni-row-action${action.tone === "danger" ? " is-danger" : ""}`}
            aria-label={`${action.label} ${quotation.quotationNo}`}
            onClick={(event) => {
              event.stopPropagation();
              action.onClick(quotation);
            }}
          >
            {action.icon}
            {action.label}
          </button>
        ))}
    </div>
  );

  const stats = [
    { label: "Total quotations", value: totals.count.toLocaleString("en-IN") },
    { label: "Quotation value", value: formatCurrency(totals.value) },
    { label: "Drafts", value: totals.drafts.toLocaleString("en-IN") },
    {
      label: "Accepted",
      value: totals.accepted.toLocaleString("en-IN"),
      good: totals.accepted > 0,
    },
  ];

  return (
    <section className="ni" aria-labelledby="nq-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nq-title" className="ni-title">
            Quotations
          </h1>
          <p className="ni-lede">
            Create, manage and track customer quotations.
          </p>
        </div>
        <div className="ni-head-actions">
          <button
            type="button"
            className="nui-pill-btn is-primary"
            onClick={openCreate}
          >
            <Plus aria-hidden="true" /> New quotation <kbd>N</kbd>
          </button>
        </div>
      </header>

      <ul className="ni-stats is-4" aria-label="Quotation summary">
        {stats.map((stat) => (
          <li key={stat.label} className="ni-stat">
            <p className="ni-stat-label">{stat.label}</p>
            <p className={`ni-stat-value${stat.good ? " is-good" : ""}`}>
              {loading && !quotations.length ? "…" : stat.value}
            </p>
          </li>
        ))}
      </ul>

      <form
        className="ni-filterbar"
        role="search"
        aria-label="Find quotations"
        onSubmit={(event) => {
          event.preventDefault();
          void fetchQuotations();
        }}
      >
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search quotation, customer, phone, GST…"
            aria-label="Search quotations (press Enter)"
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
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label === "All Status" ? "All status" : option.label}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          <button
            type="button"
            className="ni-icon-btn"
            onClick={() => void fetchQuotations()}
            disabled={loading}
            aria-label="Refresh quotations"
            title="Refresh quotations"
          >
            <RefreshCw
              aria-hidden="true"
              className={loading ? "ni-spin" : undefined}
            />
          </button>
        </div>
      </form>
      <p className="ni-hint">
        Press Enter to search. Send shares the quotation link and moves it to
        Sent.
      </p>

      <div className="ni-quotes">
        <AquaGenericTable
          heading={
            statusFilter === "all" ? "All quotations" : `${statusFilter}`
          }
          subHeading="Select a row to view the quotation; the actions are under each row."
          columns={columns}
          data={quotations}
          isLoading={loading}
          emptyMessage="No quotations found. Create your first quotation."
          actions={actions}
          rowFooter={renderRowActions}
          onRowClick={view}
          getRowId={(quotation) => quotation._id || quotation.quotationNo}
          pageSizeOptions={[25, 50, 100]}
        />
      </div>

      <QuotationDialogs s={s} />
    </section>
  );
}
