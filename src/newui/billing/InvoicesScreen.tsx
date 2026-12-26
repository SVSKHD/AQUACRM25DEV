import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  CalendarDays,
  ChevronDown,
  Copy,
  Download,
  Edit2,
  Eye,
  FileDown,
  FileText,
  List,
  ListChecks,
  Mail,
  MessageCircle,
  MessageSquareText,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
  Zap,
} from "lucide-react";
import {
  DELIVERY_LABELS,
  ENRICHMENT_LABELS,
  PAID_LABELS,
  deliveryStatusOf,
  paidStatusOf,
  type DeliveryStatus,
  type PaidStatus,
} from "../../utils/invoiceStatus";
import { parsePeriodValue } from "../../utils/invoicePeriod";
import { findGstDetails } from "../../utils/gstin";
import { lookupGstinOnPortal } from "../../services/gstinPortal";
import {
  DELIVERY_ORDER,
  ENRICHMENT_ORDER,
  PAID_ORDER,
  formatAmount,
  formatDate,
  useInvoicesScreen,
} from "../../components/tabs/useInvoicesScreen";
import AquaGenericTable, {
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import AquaInvoiceFormDialog from "../../components/modular/invoices/invoiceDialog";
import InvoiceViewDialog from "./InvoiceViewDialog";
import InvoiceMessageDialog from "./InvoiceMessageDialog";
import InvoiceBackfillPanel from "../../components/modular/invoices/InvoiceBackfillPanel";
import InvoiceCalendar from "../../components/modular/invoices/InvoiceCalendar";
import {
  ExportMenu,
  ITEMS_SHOWN,
  InvoiceEnrichedBadge,
  InvoiceMobileCard,
  MigrationBadge,
  StatusBadge,
} from "../../components/modular/invoices/InvoiceListParts";
import type {
  Invoice,
  InvoiceTypeFilter,
} from "../../components/modular/invoices/invoice.types";
import { parseInvoiceDate } from "../../components/modular/invoices/mapInvoice";
import { LiquidButton, LiquidCheckbox } from "../../components/ui/liquid";
import "./invoicesScreen.css";

import { inr } from "../../utils/intlCache";

const EASY_INVOICE_PATH = "/invoice/easy";

/** "15 Dec 2026", as in the prototype (the classic tab keeps 15/12/2026). */
const shortDate = (value?: string | null) =>
  parseInvoiceDate(value)?.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }) ?? "—";

const TYPE_OPTIONS: { value: InvoiceTypeFilter; label: string }[] = [
  { value: "all", label: "All invoices" },
  { value: "gst", label: "GST" },
  { value: "no-gst", label: "No GST" },
  { value: "po", label: "PO" },
];

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const dialogOpen = () =>
  Boolean(document.querySelector('[aria-modal="true"], [role="dialog"]'));

/**
 * Billing → Invoices in the new UI. All state, API calls, filters, exports and
 * dialogs come from useInvoicesScreen (shared with the classic InvoicesTab);
 * only the layout is new.
 */
export default function InvoicesScreen() {
  const {
    invoices,
    showModal,
    setShowModal,
    showViewModal,
    setShowViewModal,
    invoiceRequestState,
    setInvoiceRequestState,
    invoiceRequestError,
    setInvoiceRequestError,
    editingInvoice,
    viewingInvoice,
    setViewingInvoice,
    deleteTarget,
    setDeleteTarget,
    loading,
    importing,
    importStatus,
    availableProducts,
    setSelectedMonth,
    setSelectedYear,
    invoiceTypeFilter,
    setInvoiceTypeFilter,
    invoiceSourceFilter,
    setInvoiceSourceFilter,
    openedFilter,
    setOpenedFilter,
    paidFilter,
    setPaidFilter,
    deliveryFilter,
    setDeliveryFilter,
    selectMode,
    setSelectMode,
    invoiceSearch,
    setInvoiceSearch,
    invoiceView,
    calendarDay,
    setCalendarDay,
    formData,
    setFormData,
    productForm,
    setProductForm,
    editingProductIndex,
    selectedInvoiceIds,
    setSelectedInvoiceIds,
    fetchInvoices,
    statusSummary,
    enrichmentChipValue,
    setEnrichmentChip,
    statusFiltersActive,
    clearStatusFilters,
    searchedInvoices,
    calendarYear,
    calendarMonth,
    setInvoiceView,
    showCalendarMonth,
    listedInvoices,
    selectedInvoices,
    allFilteredInvoicesSelected,
    toggleAllFilteredInvoices,
    toggleInvoiceSelection,
    exitSelectMode,
    periodChoices,
    currentPeriod,
    totalValue,
    totalInvoices,
    openedInvoices,
    enrichedInvoices,
    migratedInvoices,
    migratedReviewedInvoices,
    currentInvoiceCount,
    averageSale,
    outstandingValue,
    profitOnSales,
    calculateTotal,
    clearDraft,
    isDraftDirty,
    handleSubmit,
    handleWhatsAppSend,
    customerMessage,
    setCustomerMessage,
    openCustomerMessage,
    handleEmailSend,
    handleInvoiceDownload,
    openAdminView,
    openCustomerView,
    handleEdit,
    handleClone,
    handleDelete,
    handleProductSelect,
    addProduct,
    editProduct,
    cancelEditProduct,
    removeProduct,
    exportToCsv,
    exportToSalesCsv,
    exportToPdf,
    copySelectedLinks,
    exportSelectedToExcel,
    exportSelectedToPdf,
    importInvoicesFromAPI,
  } = useInvoicesScreen();

  const reduceMotion = useReducedMotion();
  const searchRef = useRef<HTMLInputElement>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await fetchInvoices({ withLoading: false });
    } finally {
      setRefreshing(false);
    }
  };

  // "/" focuses search and "N" opens Create invoice, as in the prototype
  // (not while typing, with modifiers, or while a dialog is open).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.defaultPrevented ||
        isTyping(event.target) ||
        dialogOpen() ||
        showViewModal ||
        deleteTarget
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
  }, [setShowModal, showViewModal, deleteTarget]);

  const openView = (invoice: Invoice) => {
    setViewingInvoice(invoice);
    setShowViewModal(true);
  };

  const periodLabel =
    periodChoices
      .find((option) => option.value === currentPeriod)
      ?.label.replace(/\s*\(\d+\)$/, "") ?? "All time";

  const changeSource = (next: "current" | "migrated" | "all") => {
    setInvoiceSourceFilter(next);
    setSelectedInvoiceIds(new Set());
    if (next === "migrated") {
      setSelectedMonth("all");
      setSelectedYear("all");
    }
  };

  const changePeriod = (value: string) => {
    const next = parsePeriodValue(value);
    setSelectedYear(next.year);
    setSelectedMonth(next.month);
    setCalendarDay(null);
    // The calendar needs one month; a year or all time goes back to the list.
    if (next.month === "all" && invoiceView === "calendar")
      setInvoiceView("list");
  };

  // The screen opens on the current month; that is the "no filter" period.
  const [defaultPeriod] = useState(currentPeriod);

  const filtersActive =
    statusFiltersActive ||
    invoiceTypeFilter !== "all" ||
    openedFilter !== "all" ||
    invoiceSourceFilter !== "current" ||
    currentPeriod !== defaultPeriod;

  const clearAllFilters = () => {
    clearStatusFilters();
    setInvoiceTypeFilter("all");
    setOpenedFilter("all");
    changeSource("current");
    changePeriod(defaultPeriod);
  };

  const rowActions = (invoice: Invoice) => [
    { label: "View", icon: Eye, run: () => openView(invoice) },
    {
      label: "Admin view",
      icon: ShieldCheck,
      run: () => openAdminView(invoice),
    },
    {
      label: "Customer view",
      icon: UserRound,
      run: () => openCustomerView(invoice),
    },
    { label: "PDF", icon: Download, run: () => handleInvoiceDownload(invoice) },
    {
      label: "WhatsApp",
      icon: MessageCircle,
      run: () => handleWhatsAppSend(invoice),
    },
    {
      label: "Message",
      icon: MessageSquareText,
      run: () => openCustomerMessage(invoice),
    },
    { label: "Email", icon: Mail, run: () => handleEmailSend(invoice) },
    { label: "Edit", icon: Edit2, run: () => handleEdit(invoice) },
    { label: "Clone", icon: Copy, run: () => handleClone(invoice) },
    {
      label: "Delete",
      icon: Trash2,
      run: () => setDeleteTarget(invoice),
      danger: true,
    },
  ];

  const columns: AquaTableColumn<Invoice>[] = [
    {
      key: "invoice_no",
      header: "Invoice",
      wrap: true,
      render: (invoice) => (
        <span className="ni-cell-stack">
          <strong className="ni-mono">{invoice.invoice_no || "—"}</strong>
          {(invoice.gst || invoice.po || invoice.quotation) && (
            <span className="ni-tags">
              {invoice.gst && <span className="ni-tag">GST</span>}
              {invoice.po && <span className="ni-tag">PO</span>}
              {invoice.quotation && <span className="ni-tag">Quotation</span>}
            </span>
          )}
        </span>
      ),
      sortValue: (invoice) => invoice.invoice_no || "",
    },
    {
      key: "date",
      header: "Date",
      render: (invoice) => (
        <span className="ni-nowrap">{shortDate(invoice.date)}</span>
      ),
      sortValue: (invoice) => parseInvoiceDate(invoice.date)?.getTime() ?? 0,
    },
    {
      key: "customer_name",
      header: "Customer",
      wrap: true,
      render: (invoice) => (
        <span className="ni-cell-stack">
          <strong>{invoice.customer_name || "—"}</strong>
          {invoice.customer_phone && (
            <a
              className="ni-muted ni-link"
              href={`tel:${String(invoice.customer_phone).replace(/[^\d+]/g, "")}`}
              onClick={(event) => event.stopPropagation()}
            >
              {invoice.customer_phone}
            </a>
          )}
          {invoice.gst && invoice.gst_no && (
            <span className="ni-muted ni-mono">GSTIN {invoice.gst_no}</span>
          )}
        </span>
      ),
      sortValue: (invoice) => (invoice.customer_name || "").toLowerCase(),
    },
    {
      key: "products",
      header: "Items",
      wrap: true,
      headerClassName: "min-w-[12rem]",
      // productPrice is the line value: never multiplied by quantity.
      render: (invoice) =>
        invoice.products.length ? (
          <span className="ni-items">
            {invoice.products
              .slice(0, ITEMS_SHOWN)
              .map(
                (product) =>
                  `${product.productQuantity > 1 ? `${product.productQuantity}× ` : ""}${product.productName}`,
              )
              .join(", ")}
            {invoice.products.length > ITEMS_SHOWN && (
              <span className="ni-muted">
                {" "}
                +{invoice.products.length - ITEMS_SHOWN} more
              </span>
            )}
          </span>
        ) : (
          <span className="ni-muted">No items</span>
        ),
      sortValue: (invoice) => invoice.products.length,
    },
    {
      key: "total_amount",
      header: "Amount",
      align: "right",
      render: (invoice) => (
        <span className="ni-cell-stack ni-right">
          <strong className="ni-amount">
            {formatAmount(Number(invoice.total_amount) || 0)}
          </strong>
          {invoice.payment_type && (
            <span className="ni-muted ni-cap">
              {invoice.payment_type.replace(/_/g, " ")}
            </span>
          )}
        </span>
      ),
      sortValue: (invoice) => Number(invoice.total_amount) || 0,
    },
    {
      key: "status",
      header: "Status",
      wrap: true,
      render: (invoice) => (
        <span className="ni-tags">
          <StatusBadge kind="paid" status={paidStatusOf(invoice)} />
          <StatusBadge kind="delivery" status={deliveryStatusOf(invoice)} />
          <InvoiceEnrichedBadge invoice={invoice} />
          {invoice.migrated && <MigrationBadge invoice={invoice} />}
        </span>
      ),
      sortValue: (invoice) => PAID_ORDER.indexOf(paidStatusOf(invoice)),
    },
    {
      key: "invoice_open_count",
      header: "Opened",
      render: (invoice) =>
        invoice.invoice_open_count > 0 ? (
          <span
            className="ni-nowrap"
            title={
              invoice.invoice_last_opened_at
                ? `Last opened ${formatDate(invoice.invoice_last_opened_at)}`
                : undefined
            }
          >
            {invoice.invoice_open_count}×
          </span>
        ) : (
          <span className="ni-muted ni-nowrap">Not opened</span>
        ),
      sortValue: (invoice) => invoice.invoice_open_count || 0,
    },
  ];

  const renderRowActions = (invoice: Invoice) => (
    <div
      className="ni-row-actions"
      role="group"
      aria-label={`Actions for ${invoice.invoice_no}`}
    >
      {rowActions(invoice).map(({ label, icon: Icon, run, danger }) => (
        <button
          key={label}
          type="button"
          className={`ni-row-action${danger ? " is-danger" : ""}`}
          aria-label={`${label} ${invoice.invoice_no}`}
          onClick={(event) => {
            event.stopPropagation();
            run();
          }}
        >
          <Icon aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );

  const stats: {
    label: string;
    value: string;
    foot?: string;
    warn?: boolean;
  }[] = [
    {
      label: "Total value",
      value: formatAmount(totalValue),
      foot: `Current filters · ${periodLabel}`,
    },
    { label: "Invoices", value: inr(totalInvoices) },
    { label: "Average sale", value: formatAmount(averageSale) },
    {
      label: "Profit",
      value: formatAmount(profitOnSales),
      foot: "Sales minus dealer price",
    },
    {
      label: "Outstanding",
      value: formatAmount(outstandingValue),
      foot: "Unpaid + partial",
      warn: outstandingValue > 0,
    },
    {
      label: "Customer opened",
      value: `${openedInvoices}/${totalInvoices}`,
    },
    {
      label: "Enriched",
      value: `${enrichedInvoices}/${totalInvoices}`,
      foot: "Customer linked an account",
    },
  ];

  const emptyMessage = invoiceSearch
    ? "No invoices match your search"
    : "No invoices found";

  return (
    <section className="ni" aria-labelledby="ni-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="ni-title" className="ni-title">
            Invoices
          </h1>
          <p className="ni-lede">Manage customer invoices and billing.</p>
        </div>
        <div className="ni-head-actions">
          <Link to={EASY_INVOICE_PATH} className="nui-pill-btn">
            <Zap aria-hidden="true" /> Easy invoice <kbd>Alt Q</kbd>
          </Link>
          <button
            type="button"
            className="nui-pill-btn is-primary"
            onClick={() => setShowModal(true)}
          >
            <Plus aria-hidden="true" /> Create invoice <kbd>N</kbd>
          </button>
        </div>
      </header>

      {loading ? (
        <div className="ni-stats" aria-busy="true">
          {stats.map((stat) => (
            <div key={stat.label} className="ni-stat">
              <span className="ni-skel ni-skel-label" />
              <span className="ni-skel ni-skel-value" />
            </div>
          ))}
        </div>
      ) : (
        <ul className="ni-stats" aria-label="Invoice summary">
          {stats.map((stat) => (
            <li key={stat.label} className="ni-stat">
              <p className="ni-stat-label">{stat.label}</p>
              <p className={`ni-stat-value${stat.warn ? " is-warn" : ""}`}>
                {stat.value}
              </p>
              {stat.foot && <p className="ni-stat-foot">{stat.foot}</p>}
            </li>
          ))}
        </ul>
      )}

      <div className="ni-filterbar" role="group" aria-label="Filter invoices">
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={invoiceSearch}
            onChange={(event) => setInvoiceSearch(event.target.value)}
            placeholder="Search anything: name, phone, GSTIN, invoice no, product, amount…"
            aria-label="Search invoices"
            aria-keyshortcuts="/"
          />
          {!invoiceSearch && <kbd aria-hidden="true">/</kbd>}
        </label>
        <div className="ni-filters">
          <FilterSelect
            label="Type"
            value={invoiceTypeFilter}
            onChange={(value) =>
              setInvoiceTypeFilter(value as InvoiceTypeFilter)
            }
            options={TYPE_OPTIONS}
          />
          <FilterSelect
            label="Paid"
            value={paidFilter}
            onChange={(value) => setPaidFilter(value as PaidStatus | "all")}
            options={[
              { value: "all", label: "Any" },
              ...PAID_ORDER.map((status) => ({
                value: status,
                label: `${PAID_LABELS[status]} (${statusSummary.paid[status].count}) · ${formatAmount(statusSummary.paid[status].amount)}`,
              })),
            ]}
          />
          <FilterSelect
            label="Delivery"
            value={deliveryFilter}
            onChange={(value) =>
              setDeliveryFilter(value as DeliveryStatus | "all")
            }
            options={[
              { value: "all", label: "Any" },
              ...DELIVERY_ORDER.map((status) => ({
                value: status,
                label: `${DELIVERY_LABELS[status]} (${statusSummary.delivery[status].count}) · ${formatAmount(statusSummary.delivery[status].amount)}`,
              })),
            ]}
          />
          <FilterSelect
            label="Source"
            value={invoiceSourceFilter}
            onChange={(value) =>
              changeSource(value as "current" | "migrated" | "all")
            }
            options={[
              { value: "current", label: `Current (${currentInvoiceCount})` },
              {
                value: "migrated",
                label: `Migrated (${migratedInvoices.length})`,
              },
              { value: "all", label: `All (${invoices.length})` },
            ]}
          />
          <FilterSelect
            label="Customer opened"
            value={openedFilter}
            onChange={setOpenedFilter}
            options={[
              { value: "all", label: "Any" },
              { value: "opened", label: "Opened" },
              { value: "not-opened", label: "Not opened" },
            ]}
          />
          <FilterSelect
            label="Enriched"
            value={enrichmentChipValue}
            onChange={(value) =>
              setEnrichmentChip(value as typeof enrichmentChipValue)
            }
            options={[
              { value: "all", label: "Any" },
              ...ENRICHMENT_ORDER.map((status) => ({
                value: status,
                label: `${ENRICHMENT_LABELS[status]} (${statusSummary.enrichment[status].count}) · ${formatAmount(statusSummary.enrichment[status].amount)}`,
              })),
            ]}
          />
          <FilterSelect
            label="Period"
            hideLabel
            value={currentPeriod}
            onChange={changePeriod}
            options={periodChoices}
          />
        </div>
      </div>

      <div className="ni-tools">
        <div className="nui-segmented" role="group" aria-label="Invoice view">
          {(
            [
              { value: "list", label: "List", icon: List },
              { value: "calendar", label: "Calendar", icon: CalendarDays },
            ] as const
          ).map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              aria-pressed={invoiceView === value}
              onClick={() => setInvoiceView(value)}
            >
              <Icon aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        {!selectMode && listedInvoices.length > 0 && (
          <button
            type="button"
            className="nui-pill-btn"
            onClick={() => setSelectMode(true)}
          >
            <ListChecks aria-hidden="true" /> Select
          </button>
        )}
        <ExportMenu
          disabled={importing}
          importing={importing}
          onPdf={exportToPdf}
          onExcel={exportToCsv}
          onSalesExcel={exportToSalesCsv}
          onImport={importInvoicesFromAPI}
        />
        <button
          type="button"
          className="ni-icon-btn"
          onClick={() => void refresh()}
          disabled={refreshing || loading}
          aria-label="Refresh invoices"
          title="Refresh invoices"
        >
          <RefreshCw
            aria-hidden="true"
            className={refreshing ? "ni-spin" : undefined}
          />
        </button>
        {filtersActive && (
          <button
            type="button"
            className="ni-text-btn"
            onClick={clearAllFilters}
          >
            <X aria-hidden="true" /> Clear filters
          </button>
        )}
      </div>

      {invoiceSearch && (
        <p className="ni-note" role="status">
          <strong>{searchedInvoices.length}</strong> match
          {searchedInvoices.length === 1 ? "" : "es"} across all invoices
          (filters ignored while searching).{" "}
          <button
            type="button"
            className="ni-text-btn"
            onClick={() => setInvoiceSearch("")}
          >
            Clear search
          </button>
        </p>
      )}
      {invoiceSourceFilter === "migrated" && (
        <p className="ni-note">
          {migratedReviewedInvoices}/{migratedInvoices.length} reviewed for
          invoice and product automations. Edit a migrated invoice and link each
          product to a current AquaKart product to enable automations.
        </p>
      )}
      {importStatus && (
        <p className="ni-note" role="status">
          {importStatus}
        </p>
      )}

      <InvoiceBackfillPanel />

      {selectMode && (
        <div
          className="ni-bulk"
          role="toolbar"
          aria-label="Bulk invoice actions"
        >
          <LiquidCheckbox
            checked={allFilteredInvoicesSelected}
            indeterminate={
              selectedInvoices.length > 0 && !allFilteredInvoicesSelected
            }
            onChange={toggleAllFilteredInvoices}
            ariaLabel="Select all invoices in the list"
          />
          <p className="ni-bulk-count" aria-live="polite">
            {selectedInvoices.length ? (
              <>
                <strong>{selectedInvoices.length} selected</strong>
                <span className="ni-muted">
                  {" "}
                  ·{" "}
                  {formatAmount(
                    selectedInvoices.reduce(
                      (sum, invoice) =>
                        sum + (Number(invoice.total_amount) || 0),
                      0,
                    ),
                  )}
                </span>
              </>
            ) : (
              <span className="ni-muted">Tap invoices to select</span>
            )}
          </p>
          <BulkButton
            onClick={copySelectedLinks}
            disabled={!selectedInvoices.length}
            icon={<Copy aria-hidden="true" />}
            label="Links"
            title="Copy links"
          />
          <BulkButton
            onClick={exportSelectedToExcel}
            disabled={!selectedInvoices.length}
            icon={<FileDown aria-hidden="true" />}
            label="Excel"
            title="One Excel file"
          />
          <BulkButton
            onClick={exportSelectedToPdf}
            disabled={!selectedInvoices.length}
            icon={<FileText aria-hidden="true" />}
            label="PDF"
            title="One PDF file"
          />
          <button
            type="button"
            className="nui-pill-btn is-primary"
            onClick={exitSelectMode}
            title="Done (Esc)"
          >
            Done
          </button>
        </div>
      )}

      {invoiceView === "calendar" && (
        <div className="ni-calendar">
          <InvoiceCalendar
            invoices={searchedInvoices}
            year={calendarYear}
            month={calendarMonth}
            selectedDay={calendarDay}
            onSelectDay={setCalendarDay}
            onMonthChange={showCalendarMonth}
          />
        </div>
      )}

      <div className="ni-table">
        <AquaGenericTable
          heading={invoiceSearch ? "Search results" : periodLabel}
          subHeading={
            invoiceSearch
              ? undefined
              : "Select a row to open the invoice; the actions are under each row."
          }
          columns={columns}
          data={listedInvoices}
          isLoading={loading}
          emptyMessage={emptyMessage}
          onRowClick={(row) => {
            if (selectMode) {
              toggleInvoiceSelection(row.id);
              return;
            }
            openView(row);
          }}
          getRowId={(invoice) => invoice.id}
          selectedRowIds={selectMode ? selectedInvoiceIds : undefined}
          onSelectionChange={
            selectMode
              ? (ids) =>
                  setSelectedInvoiceIds(
                    new Set(Array.from(ids, (id) => String(id))),
                  )
              : undefined
          }
          rowFooter={selectMode ? undefined : renderRowActions}
          pageSizeOptions={[25, 50, 100]}
        />
      </div>

      <div className="ni-cards">
        {loading ? (
          <p className="ni-note" role="status">
            Loading invoices…
          </p>
        ) : listedInvoices.length === 0 ? (
          <p className="ni-empty">{emptyMessage}</p>
        ) : (
          <>
            <p className="ni-cards-count">
              {inr(listedInvoices.length)} invoice
              {listedInvoices.length === 1 ? "" : "s"} · long-press a card to
              select
            </p>
            {listedInvoices.map((invoice) => (
              <InvoiceMobileCard
                key={invoice.id}
                invoice={invoice}
                onOpenAdmin={() => openAdminView(invoice)}
                onOpenCustomer={() => openCustomerView(invoice)}
                onView={() => openView(invoice)}
                onDownload={() => handleInvoiceDownload(invoice)}
                onSendWhatsApp={() => handleWhatsAppSend(invoice)}
                onCopyMessage={() => openCustomerMessage(invoice)}
                onSendEmail={() => handleEmailSend(invoice)}
                onEdit={() => handleEdit(invoice)}
                onDelete={() => setDeleteTarget(invoice)}
                selectMode={selectMode}
                selected={selectedInvoiceIds.has(invoice.id)}
                onToggleSelection={() => toggleInvoiceSelection(invoice.id)}
                onLongPress={() => {
                  setSelectMode(true);
                  setSelectedInvoiceIds((current) =>
                    new Set(current).add(invoice.id),
                  );
                }}
              />
            ))}
          </>
        )}
      </div>

      <AquaInvoiceFormDialog
        showModal={showModal}
        onClose={() => setShowModal(false)}
        onClear={clearDraft}
        editingInvoice={editingInvoice}
        formData={formData}
        setFormData={setFormData}
        handleSubmit={handleSubmit}
        productForm={productForm}
        setProductForm={setProductForm}
        availableProducts={availableProducts}
        handleProductSelect={handleProductSelect}
        addProduct={addProduct}
        editingProductIndex={editingProductIndex}
        editProduct={editProduct}
        removeProduct={removeProduct}
        cancelEditProduct={cancelEditProduct}
        isDraftDirty={isDraftDirty}
        calculateTotal={calculateTotal}
        requestState={invoiceRequestState}
        requestError={invoiceRequestError}
        onDismissRequestError={() => {
          setInvoiceRequestState("idle");
          setInvoiceRequestError("");
        }}
        findGstDetails={(gstin) =>
          findGstDetails(gstin, invoices, { excludeId: editingInvoice?.id })
        }
        lookupGstinOnPortal={lookupGstinOnPortal}
      />
      <InvoiceViewDialog
        showModal={showViewModal}
        viewingInvoice={viewingInvoice}
        setModal={setShowViewModal}
        onOpenAdmin={() => viewingInvoice && openAdminView(viewingInvoice)}
        onOpenCustomer={() =>
          viewingInvoice && openCustomerView(viewingInvoice)
        }
      />
      {customerMessage && (
        <InvoiceMessageDialog
          message={customerMessage}
          onClose={() => setCustomerMessage(null)}
        />
      )}

      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            className="ni-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.15 }}
            onClick={() => setDeleteTarget(null)}
          >
            <motion.div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="ni-delete-title"
              aria-describedby="ni-delete-text"
              className="ni-confirm"
              initial={reduceMotion ? false : { scale: 0.97, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { scale: 0.97, opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.18 }}
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => {
                if (event.key === "Escape") setDeleteTarget(null);
              }}
            >
              <h2 id="ni-delete-title">Delete invoice?</h2>
              <p id="ni-delete-text">
                You are about to delete invoice{" "}
                <strong>{deleteTarget.invoice_no}</strong> for{" "}
                <strong>{deleteTarget.customer_name}</strong>. This action
                cannot be undone.
              </p>
              <div className="ni-confirm-actions">
                <LiquidButton
                  onClick={() => setDeleteTarget(null)}
                  variant="soft"
                  autoFocus
                >
                  Cancel
                </LiquidButton>
                <LiquidButton onClick={handleDelete} variant="danger">
                  Delete
                </LiquidButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
  hideLabel,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  hideLabel?: boolean;
}) {
  const active = value !== options[0]?.value;
  return (
    <label className={`ni-filter${active ? " is-active" : ""}`}>
      <span className={hideLabel ? "ni-sr" : "ni-filter-label"}>
        {label}
        {hideLabel ? "" : ":"}
      </span>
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
}

function BulkButton({
  onClick,
  disabled,
  icon,
  label,
  title,
}: {
  onClick: () => void;
  disabled: boolean;
  icon: ReactNode;
  label: string;
  title: string;
}) {
  return (
    <button
      type="button"
      className="nui-pill-btn"
      onClick={onClick}
      disabled={disabled}
      aria-label={title}
      title={title}
    >
      {icon}
      <span className="ni-hide-sm">{label}</span>
    </button>
  );
}
