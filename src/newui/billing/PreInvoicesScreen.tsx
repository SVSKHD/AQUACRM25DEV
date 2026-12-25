import { useEffect, useRef } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Plus,
  RefreshCw,
  Search,
  Send,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import {
  PreInvoiceDialogs,
  PreInvoicesNoAccess,
} from "../../components/tabs/PreInvoiceDialogs";
import {
  PAGE_SIZE,
  STATUS_OPTIONS,
  usePreInvoicesScreen,
} from "../../components/tabs/usePreInvoicesScreen";
import {
  usePreInvoiceAccess,
  type PreInvoiceAccess,
} from "../../hooks/usePreInvoiceAccess";
import {
  formatDocDate,
  formatInr,
  preInvoiceRowLinkAction,
  type PreInvoice,
} from "../../utils/preInvoice";
import { linkStatusSummary } from "../../utils/paymentLink";
import "./invoicesScreen.css";

import { inr } from "../../utils/intlCache";

type Props = {
  openId?: string | null;
  onOpenHandled?: () => void;
  onOpenQuotation: (quotationId: string) => void;
};

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const statusTone = (status: string) => {
  if (status === "Paid" || status === "Converted") return "is-good";
  if (status === "Payment Pending") return "is-warn";
  if (status === "Cancelled") return "is-bad";
  return "is-neutral";
};

/**
 * Billing → Pre-invoices in the new UI. Loading, paging, payment-link
 * look-ups, row actions and drawers come from usePreInvoicesScreen /
 * PreInvoiceDialogs (shared with the classic PreInvoicesTab).
 */
export default function PreInvoicesScreen(props: Props) {
  const access = usePreInvoiceAccess();
  if (access.canRead === undefined)
    return (
      <p className="ni-note" role="status">
        Checking access…
      </p>
    );
  if (!access.canRead) return <PreInvoicesNoAccess />;
  return <PreInvoicesList access={access} {...props} />;
}

function PreInvoicesList({
  access,
  openId,
  onOpenHandled,
  onOpenQuotation,
}: Props & { access: PreInvoiceAccess }) {
  const s = usePreInvoicesScreen({ access, openId, onOpenHandled });
  const {
    items,
    pagination,
    page,
    setPage,
    status,
    setStatus,
    searchInput,
    setSearchInput,
    loading,
    loadError,
    links,
    form,
    setForm,
    detailId,
    sending,
    canLinks,
    load,
    sendLink,
    applySearch,
    openDetail,
  } = s;

  const searchRef = useRef<HTMLInputElement>(null);
  const canCreate = access.canManage === true;
  const busy = Boolean(detailId || form);

  // "/" focuses search and "N" starts a new pre-invoice (not while typing,
  // with modifiers, or while a drawer is open).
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
      } else if (event.key.toLowerCase() === "n" && canCreate) {
        event.preventDefault();
        setForm({ preInvoice: null, link: null });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, canCreate, setForm]);

  // Same actions and visibility rules as the classic tab.
  const actions: AquaTableAction<PreInvoice>[] = [
    {
      label: "Open",
      icon: <Eye aria-hidden="true" />,
      onClick: (row) => openDetail(row._id),
    },
    {
      label: "Send link",
      icon: <Send aria-hidden="true" />,
      onClick: (row) => void sendLink(row),
      hidden: (row) =>
        !canLinks || preInvoiceRowLinkAction(row, links[row._id]) !== "send",
    },
    {
      label: "Create & send link",
      icon: <Send aria-hidden="true" />,
      onClick: (row) => void sendLink(row),
      hidden: (row) =>
        !canLinks || preInvoiceRowLinkAction(row, links[row._id]) !== "create",
    },
  ];

  const columns: AquaTableColumn<PreInvoice>[] = [
    {
      key: "preInvoiceNo",
      header: "Pre-invoice",
      wrap: true,
      render: (row) => (
        <span className="ni-cell-stack">
          <strong className="ni-mono">{row.preInvoiceNo}</strong>
          {row.sourceQuotationNo && (
            <span className="ni-muted">From {row.sourceQuotationNo}</span>
          )}
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "Date",
      render: (row) => (
        <span className="ni-nowrap">{formatDocDate(row.createdAt)}</span>
      ),
      sortValue: (row) => row.createdAt || "",
    },
    {
      key: "customer",
      header: "Customer",
      wrap: true,
      render: (row) => (
        <span className="ni-cell-stack">
          <strong>{row.customerDetails.name || "—"}</strong>
          {row.customerDetails.phone && (
            <span className="ni-muted">{row.customerDetails.phone}</span>
          )}
        </span>
      ),
      sortValue: (row) => (row.customerDetails.name || "").toLowerCase(),
    },
    {
      key: "products",
      header: "Items",
      wrap: true,
      headerClassName: "min-w-[12rem]",
      render: (row) =>
        row.products.length ? (
          <span className="ni-items">
            {row.products
              .slice(0, 3)
              .map(
                (line) =>
                  `${line.productQuantity > 1 ? `${line.productQuantity}× ` : ""}${line.productName}`,
              )
              .join(", ")}
            {row.products.length > 3 && (
              <span className="ni-muted"> +{row.products.length - 3} more</span>
            )}
          </span>
        ) : (
          <span className="ni-muted">No items</span>
        ),
    },
    {
      key: "totalAmount",
      header: "Total",
      align: "right",
      render: (row) => (
        <strong className="ni-amount">{formatInr(row.totalAmount)}</strong>
      ),
      sortValue: (row) => row.totalAmount,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <span className="ni-tags">
          <span className={`ni-chip ${statusTone(row.status)}`}>
            {row.status}
          </span>
          {row.payment.status && row.payment.status !== row.status && (
            <span
              className={`ni-chip ${row.payment.status === "Paid" ? "is-good" : "is-neutral"}`}
              title="Payment"
            >
              Payment: {row.payment.status}
            </span>
          )}
        </span>
      ),
      sortValue: (row) => row.status,
    },
    {
      key: "link",
      header: "Link",
      render: (row) => {
        if (!canLinks) return <span className="ni-muted">—</span>;
        const link = links[row._id];
        if (link === undefined)
          return (
            <span className="ni-muted" aria-label="Loading link">
              …
            </span>
          );
        const summary = linkStatusSummary(link);
        return (
          <span className={`ni-chip is-${summary.tone}`}>{summary.label}</span>
        );
      },
    },
  ];

  const renderRowActions = (row: PreInvoice) => (
    <div
      className="ni-row-actions"
      role="group"
      aria-label={`Actions for ${row.preInvoiceNo}`}
    >
      {actions
        .filter((action) => !action.hidden?.(row))
        .map((action) => {
          const isSending = action.label !== "Open" && sending.has(row._id);
          return (
            <button
              key={action.label}
              type="button"
              className="ni-row-action"
              aria-label={`${action.label} ${row.preInvoiceNo}`}
              disabled={isSending}
              onClick={(event) => {
                event.stopPropagation();
                action.onClick(row);
              }}
            >
              {action.icon}
              {isSending ? "Sending…" : action.label}
            </button>
          );
        })}
    </div>
  );

  const totalPages = Math.max(1, pagination.totalPages || 1);

  return (
    <section className="ni" aria-labelledby="np-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="np-title" className="ni-title">
            Pre-invoices
          </h1>
          <p className="ni-lede">
            Payable documents the customer pays online; the invoice is created
            after payment.
          </p>
        </div>
        {canCreate && (
          <div className="ni-head-actions">
            <button
              type="button"
              className="nui-pill-btn is-primary"
              onClick={() => setForm({ preInvoice: null, link: null })}
            >
              <Plus aria-hidden="true" /> New pre-invoice <kbd>N</kbd>
            </button>
          </div>
        )}
      </header>

      <form
        className="ni-filterbar"
        role="search"
        aria-label="Find pre-invoices"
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
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Pre-invoice no., customer or quotation no."
            aria-label="Search pre-invoices (press Enter)"
            aria-keyshortcuts="/"
          />
          {!searchInput && <kbd aria-hidden="true">/</kbd>}
        </label>
        <div className="ni-filters">
          <label className={`ni-filter${status !== "all" ? " is-active" : ""}`}>
            <span className="ni-filter-label">Status:</span>
            <select
              value={status}
              onChange={(event) => {
                setPage(1);
                setStatus(event.target.value);
              }}
            >
              {STATUS_OPTIONS.map((option) => (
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
            onClick={() => void load()}
            disabled={loading}
            aria-label="Refresh pre-invoices"
            title="Refresh pre-invoices"
          >
            <RefreshCw
              aria-hidden="true"
              className={loading ? "ni-spin" : undefined}
            />
          </button>
        </div>
      </form>
      <p className="ni-hint">Press Enter to search.</p>

      {loadError && (
        <p className="ni-alert" role="alert">
          {loadError}
        </p>
      )}

      <AquaGenericTable
        heading={status === "all" ? "All pre-invoices" : status}
        subHeading={`${inr(pagination.total)} in total · select a row to open it`}
        columns={columns}
        data={items}
        isLoading={loading}
        emptyMessage="No pre-invoices"
        emptyHint="Create one, or move a quotation to a pre-invoice."
        onRowClick={(row) => openDetail(row._id)}
        actions={actions}
        rowFooter={renderRowActions}
        getRowId={(row) => row._id}
        pageSizeOptions={[PAGE_SIZE]}
      />

      {totalPages > 1 && (
        <nav className="ni-pager" aria-label="Pre-invoice pages">
          <button
            type="button"
            className="ni-icon-btn"
            aria-label="Previous page"
            disabled={page <= 1 || loading}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <span aria-live="polite">
            Page {pagination.page} of {totalPages}
          </span>
          <button
            type="button"
            className="ni-icon-btn"
            aria-label="Next page"
            disabled={page >= totalPages || loading}
            onClick={() =>
              setPage((current) => Math.min(totalPages, current + 1))
            }
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </nav>
      )}

      <PreInvoiceDialogs
        s={s}
        access={access}
        onOpenQuotation={onOpenQuotation}
      />
    </section>
  );
}
