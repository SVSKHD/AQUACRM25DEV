import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarDays,
  Copy,
  Download,
  Edit2,
  FileDown,
  FileText,
  List,
  Mail,
  MessageCircle,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import {
  DELIVERY_LABELS,
  ENRICHMENT_LABELS,
  PAID_LABELS,
  deliveryStatusOf,
  enrichmentStatusOf,
  paidStatusOf,
} from "../../utils/invoiceStatus";
import priceUtils from "../../utils/priceUtils";
import TabInnerContent from "../Layout/tabInnerlayout";
import AquaGenericTable, {
  AquaTableAction,
  AquaTableColumn,
} from "../modular/invoices/invoiceTable";
import AquaInvoiceFormDialog from "../modular/invoices/invoiceDialog";
import AquaInvoiceViewDialog from "../modular/invoices/invoiceView";
import InvoiceBackfillPanel from "../modular/invoices/InvoiceBackfillPanel";
import InvoiceCalendar from "../modular/invoices/InvoiceCalendar";
import { parsePeriodValue } from "../../utils/invoicePeriod";
import { findGstDetails } from "../../utils/gstin";
import { lookupGstinOnPortal } from "../../services/gstinPortal";
import { Invoice, InvoiceTypeFilter } from "../modular/invoices/invoice.types";
import { parseInvoiceDate } from "../modular/invoices/mapInvoice";
import {
  LiquidBadge,
  LiquidButton,
  LiquidCheckbox,
  LiquidDropdown,
  LiquidIconButton,
  LiquidInput,
  LiquidPanel,
} from "../ui/liquid";
import {
  DELIVERY_ORDER,
  ENRICHMENT_ORDER,
  PAID_ORDER,
  formatAmount,
  formatDate,
  useInvoicesScreen,
} from "./useInvoicesScreen";

import {
  paidMeta,
  deliveryMeta,
  enrichmentMeta,
  ITEMS_SHOWN,
  InvoiceStat,
  StatusBadge,
  StatusFilterRow,
  ExportMenu,
  SelectModeButton,
  InvoiceMobileCard,
  MigrationBadge,
  InvoiceOpenedBadge,
  InvoiceEnrichedBadge,
} from "../modular/invoices/InvoiceListParts";
const invoiceTypeOptions = [
  { value: "all", label: "All Invoices" },
  { value: "gst", label: "GST Invoices" },
  { value: "no-gst", label: "No GST" },
  { value: "po", label: "PO Invoices" },
];

// Status tones come from the theme tokens (liquidControls.css), light and dark.

export default function InvoicesTab() {
  const {
    navigate,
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
    filteredInvoices,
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

  // Each row wraps onto several lines so every field is visible at a glance:
  // grouped columns instead of single-line truncated cells.
  const invoiceTableColumns: AquaTableColumn<Invoice>[] = [
    {
      key: "invoice_no",
      header: "Invoice",
      wrap: true,
      className: "px-3 py-3",
      render: (invoice) => (
        <span className="flex flex-col gap-1">
          <span className="whitespace-nowrap font-bold text-neutral-950 dark:text-white">
            {invoice.invoice_no || "—"}
          </span>
          <span className="text-xs text-slate-500 dark:text-white/50">
            {formatDate(invoice.date)}
          </span>
          {(invoice.gst || invoice.po || invoice.quotation) && (
            <span className="flex flex-wrap gap-1">
              {invoice.gst && <LiquidBadge>GST</LiquidBadge>}
              {invoice.po && <LiquidBadge>PO</LiquidBadge>}
              {invoice.quotation && <LiquidBadge>QUO</LiquidBadge>}
            </span>
          )}
        </span>
      ),
      filterValue: (invoice) =>
        `${invoice.invoice_no} ${formatDate(invoice.date)} ${invoice.gst ? "gst" : ""} ${invoice.po ? "po" : ""}`,
      sortValue: (invoice) => parseInvoiceDate(invoice.date)?.getTime() ?? 0,
    },
    {
      key: "customer_name",
      header: "Customer",
      wrap: true,
      className: "px-3 py-3",
      headerClassName: "min-w-[10rem]",
      render: (invoice) => (
        <span className="flex flex-col gap-0.5 text-xs">
          <span className="text-sm font-bold text-neutral-950 dark:text-white">
            {invoice.customer_name || "—"}
          </span>
          {invoice.customer_phone && (
            <a
              href={`tel:${String(invoice.customer_phone).replace(/[^\d+]/g, "")}`}
              onClick={(event) => event.stopPropagation()}
              className="w-fit text-blue-600 hover:underline dark:text-blue-300"
            >
              {invoice.customer_phone}
            </a>
          )}
          {invoice.customer_email && (
            <span className="break-all text-slate-600 dark:text-white/60">
              {invoice.customer_email}
            </span>
          )}
          {invoice.customer_address && (
            <span
              className="line-clamp-2 text-slate-500 dark:text-white/50"
              title={invoice.customer_address}
            >
              {invoice.customer_address}
            </span>
          )}
          {invoice.gst && (invoice.gst_name || invoice.gst_no) && (
            <span className="mt-0.5 text-slate-600 dark:text-white/60">
              {invoice.gst_name && (
                <span className="font-semibold">{invoice.gst_name}</span>
              )}
              {invoice.gst_no && (
                <span className="block font-mono text-[11px]">
                  GSTIN {invoice.gst_no}
                </span>
              )}
            </span>
          )}
        </span>
      ),
      filterValue: (invoice) =>
        [
          invoice.customer_name,
          invoice.customer_phone,
          invoice.customer_email,
          invoice.customer_address,
          invoice.gst_name,
          invoice.gst_no,
        ].join(" "),
      sortValue: (invoice) => (invoice.customer_name || "").toLowerCase(),
    },
    {
      key: "products",
      header: "Items",
      wrap: true,
      className: "px-3 py-3",
      headerClassName: "min-w-[10rem]",
      // productPrice is the line value (PR #89): shown as-is, never × quantity.
      render: (invoice) =>
        invoice.products.length ? (
          <ul className="space-y-1 text-xs">
            {invoice.products.slice(0, ITEMS_SHOWN).map((product, index) => (
              <li
                key={`${product.productName}-${index}`}
                className="flex items-start justify-between gap-2"
              >
                <span className="min-w-0">
                  <span className="font-semibold text-neutral-950 dark:text-white">
                    {product.productQuantity > 1 && (
                      <span className="text-blue-600 dark:text-blue-300">
                        {product.productQuantity}×{" "}
                      </span>
                    )}
                    {product.productName}
                  </span>
                  {product.productSerialNo && (
                    <span className="block font-mono text-[11px] text-slate-500 dark:text-white/50">
                      S/N {product.productSerialNo}
                    </span>
                  )}
                </span>
                <span className="shrink-0 tabular-nums text-slate-600 dark:text-white/60">
                  {formatAmount(Number(product.productPrice) || 0)}
                </span>
              </li>
            ))}
            {invoice.products.length > ITEMS_SHOWN && (
              <li className="text-slate-500 dark:text-white/50">
                +{invoice.products.length - ITEMS_SHOWN} more item
                {invoice.products.length - ITEMS_SHOWN === 1 ? "" : "s"}
              </li>
            )}
          </ul>
        ) : (
          <span className="text-xs text-slate-400">No items</span>
        ),
      filterValue: (invoice) =>
        invoice.products
          .map(
            (product) =>
              `${product.productName} ${product.productSerialNo || ""}`,
          )
          .join(" "),
      sortValue: (invoice) => invoice.products.length,
    },
    {
      key: "total_amount",
      header: "Amount",
      wrap: true,
      className: "px-3 py-3 text-right",
      render: (invoice) => {
        const total = Number(invoice.total_amount) || 0;
        return (
          <span className="flex flex-col items-end gap-0.5 text-xs">
            <span className="whitespace-nowrap text-base font-black tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatAmount(total)}
            </span>
            <span className="whitespace-nowrap tabular-nums text-slate-500 dark:text-white/50">
              {formatAmount(priceUtils.getBasePrice(total))} + GST{" "}
              {formatAmount(priceUtils.getGSTValue(total))}
            </span>
            <span className="capitalize text-slate-600 dark:text-white/60">
              {(invoice.payment_type || "—").replace(/_/g, " ")}
            </span>
          </span>
        );
      },
      filterValue: (invoice) =>
        `${invoice.total_amount} ${invoice.payment_type}`,
      sortValue: (invoice) => Number(invoice.total_amount) || 0,
    },
    {
      key: "status",
      header: "Status",
      wrap: true,
      className: "px-3 py-3",
      render: (invoice) => (
        <span className="flex flex-col items-start gap-1 text-[11px] text-slate-500 dark:text-white/50">
          <StatusBadge kind="paid" status={paidStatusOf(invoice)} />
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <StatusBadge kind="delivery" status={deliveryStatusOf(invoice)} />
            {(invoice.delivery_date || invoice.delivered_by) && (
              <span>
                {invoice.delivery_date ? formatDate(invoice.delivery_date) : ""}
                {invoice.delivery_date && invoice.delivered_by ? " · " : ""}
                {invoice.delivered_by || ""}
              </span>
            )}
          </span>
          <span className="flex flex-wrap gap-1">
            <InvoiceOpenedBadge invoice={invoice} />
            <InvoiceEnrichedBadge invoice={invoice} />
            {invoice.migrated && <MigrationBadge invoice={invoice} />}
          </span>
        </span>
      ),
      filterValue: (invoice) =>
        `${PAID_LABELS[paidStatusOf(invoice)]} ${DELIVERY_LABELS[deliveryStatusOf(invoice)]} ${ENRICHMENT_LABELS[enrichmentStatusOf(invoice)]} ${invoice.delivered_by || ""}`,
      sortValue: (invoice) => PAID_ORDER.indexOf(paidStatusOf(invoice)),
    },
  ];

  const invoiceTableActions: AquaTableAction<Invoice>[] = [
    {
      label: "Download invoice",
      icon: <Download className="h-4 w-4" />,
      onClick: handleInvoiceDownload,
    },
    {
      label: "Admin view",
      icon: <ShieldCheck className="h-4 w-4" />,
      onClick: openAdminView,
    },
    {
      label: "Customer view",
      icon: <UserRound className="h-4 w-4" />,
      onClick: openCustomerView,
    },
    {
      label: "Send WhatsApp",
      icon: <MessageCircle className="h-4 w-4" />,
      onClick: handleWhatsAppSend,
    },
    {
      label: "Send email",
      icon: <Mail className="h-4 w-4" />,
      onClick: handleEmailSend,
    },
    {
      label: "Clone",
      icon: <Copy className="h-4 w-4" />,
      onClick: handleClone,
    },
    { label: "Edit", icon: <Edit2 className="h-4 w-4" />, onClick: handleEdit },
    {
      label: "Delete",
      icon: <Trash2 className="h-4 w-4" />,
      onClick: (row) => setDeleteTarget(row),
      tone: "danger",
    },
  ];

  // Actions inline as an icon grid: no extra "Actions" row under every invoice.
  const tableColumns: AquaTableColumn<Invoice>[] = [
    ...invoiceTableColumns,
    {
      key: "actions",
      header: "Actions",
      className: "px-3 py-3",
      headerClassName: "w-[9.5rem]",
      render: (invoice) => (
        <span className="grid w-[8.75rem] grid-cols-4 gap-1">
          {invoiceTableActions.map((action) => (
            <LiquidIconButton
              key={action.label}
              type="button"
              title={action.label}
              aria-label={`${action.label} ${invoice.invoice_no}`}
              onClick={(event) => {
                event.stopPropagation();
                action.onClick(invoice);
              }}
              className={`aqua-ctl !h-8 !w-8 !min-h-0 ${action.tone === "danger" ? "!text-aqua-dangertx hover:!border-aqua-dangerbd hover:!bg-aqua-dangerbg" : "text-aqua-tx2"}`}
            >
              {action.icon}
            </LiquidIconButton>
          ))}
        </span>
      ),
    },
  ];

  // Period (year + month in one picker) and Customer opened, shown in the
  // control panel below 1024px and in the table header (compact) on desktop.
  const renderPeriodFilters = (compact: boolean) => (
    <>
      <LiquidDropdown
        label={compact ? undefined : "Period"}
        ariaLabel="Period"
        className={compact ? "aqua-ctl" : undefined}
        wrapperClassName={compact ? "w-48" : undefined}
        value={currentPeriod}
        options={periodChoices}
        searchable
        searchPlaceholder="Type a month or year…"
        onChange={(value) => {
          const next = parsePeriodValue(value);
          setSelectedYear(next.year);
          setSelectedMonth(next.month);
          setCalendarDay(null);
          // The calendar needs one month; a year or all time goes back to the list.
          if (next.month === "all" && invoiceView === "calendar")
            setInvoiceView("list");
        }}
      />
      <LiquidDropdown
        label={compact ? undefined : "Customer opened"}
        ariaLabel="Customer opened"
        className={compact ? "aqua-ctl" : undefined}
        value={openedFilter}
        options={[
          // Compact header has no visible label, so "All" names the filter.
          { label: compact ? "Opened: All" : "All", value: "all" },
          { label: "Opened", value: "opened" },
          { label: "Not opened", value: "not-opened" },
        ]}
        onChange={setOpenedFilter}
        wrapperClassName={compact ? "w-32" : undefined}
      />
    </>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <TabInnerContent
      title="Invoices"
      description="Manage customer invoices and billing"
    >
      <div className="space-y-3">
        {/* Control bar: search, export, create, then source, type and period filters. */}
        <LiquidPanel className="space-y-2 p-2 sm:p-3">
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <LiquidInput
                type="search"
                value={invoiceSearch}
                onChange={(event) => setInvoiceSearch(event.target.value)}
                placeholder="Search anything: name, phone, GSTIN, invoice no, product, amount…"
                aria-label="Search invoices"
                className="w-full"
                style={{ paddingLeft: "2.25rem" }}
              />
            </div>
            <ExportMenu
              disabled={importing}
              importing={importing}
              onPdf={exportToPdf}
              onExcel={exportToCsv}
              onSalesExcel={exportToSalesCsv}
              onImport={importInvoicesFromAPI}
            />
            <LiquidButton
              type="button"
              onClick={() => navigate("/invoice/easy")}
              variant="soft"
              className="shrink-0 whitespace-nowrap"
              aria-label="Easy invoice"
              title="Paste details and create an invoice"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Easy invoice</span>
            </LiquidButton>
            <LiquidButton
              onClick={() => setShowModal(true)}
              variant="primary"
              className="shrink-0 whitespace-nowrap"
              aria-label="Create invoice"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Create Invoice</span>
              <span className="sm:hidden">New</span>
            </LiquidButton>
          </div>

          {invoiceSearch && (
            <p
              className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs text-slate-600 dark:text-white/60"
              role="status"
            >
              <span>
                <strong className="text-neutral-950 dark:text-white">
                  {searchedInvoices.length}
                </strong>{" "}
                match{searchedInvoices.length === 1 ? "" : "es"} across all
                invoices (filters ignored while searching)
              </span>
              <LiquidButton
                type="button"
                variant="ghost"
                onClick={() => setInvoiceSearch("")}
                className="!min-h-0 !px-1 !py-0 text-xs"
              >
                Clear search
              </LiquidButton>
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="aqua-track"
              role="group"
              aria-label="Invoice source"
            >
              {[
                { value: "current", label: `Current (${currentInvoiceCount})` },
                {
                  value: "migrated",
                  label: `Migrated (${migratedInvoices.length})`,
                },
                { value: "all", label: `All (${invoices.length})` },
              ].map((option) => (
                <LiquidButton
                  key={option.value}
                  variant="ghost"
                  aria-pressed={invoiceSourceFilter === option.value}
                  className="aqua-seg"
                  onClick={() => {
                    const next = option.value as "current" | "migrated" | "all";
                    setInvoiceSourceFilter(next);
                    setSelectedInvoiceIds(new Set());
                    if (next === "migrated") {
                      setSelectedMonth("all");
                      setSelectedYear("all");
                    }
                  }}
                >
                  {option.label}
                </LiquidButton>
              ))}
            </div>
            <div className="aqua-track" role="group" aria-label="Invoice type">
              {invoiceTypeOptions.map((option) => (
                <LiquidButton
                  key={option.value}
                  variant="ghost"
                  aria-pressed={invoiceTypeFilter === option.value}
                  className="aqua-seg"
                  onClick={() =>
                    setInvoiceTypeFilter(option.value as InvoiceTypeFilter)
                  }
                >
                  {option.label.replace(" Invoices", "")}
                </LiquidButton>
              ))}
            </div>
            <div
              className="aqua-track ml-auto"
              role="group"
              aria-label="Invoice view"
            >
              {(
                [
                  { value: "list", label: "List", icon: List },
                  { value: "calendar", label: "Calendar", icon: CalendarDays },
                ] as const
              ).map(({ value, label, icon: Icon }) => (
                <LiquidButton
                  key={value}
                  variant="ghost"
                  aria-pressed={invoiceView === value}
                  className="aqua-seg"
                  onClick={() => setInvoiceView(value)}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </LiquidButton>
              ))}
            </div>
          </div>

          {/* Below 1024px these sit here; on desktop they move into the table header. */}
          <div className="grid grid-cols-2 gap-2 lg:hidden">
            {renderPeriodFilters(false)}
          </div>
          {invoiceSourceFilter === "migrated" && (
            <p className="px-1 text-xs font-semibold text-slate-600 dark:text-white/60">
              {migratedReviewedInvoices}/{migratedInvoices.length} reviewed for
              invoice and product automations. Edit a migrated invoice and link
              each product to a current AquaKart product to enable automations.
            </p>
          )}
        </LiquidPanel>

        {importStatus && (
          <LiquidPanel className="p-3 text-sm font-bold text-neutral-950 dark:text-white">
            {importStatus}
          </LiquidPanel>
        )}

        <InvoiceBackfillPanel />

        {/* Summary: one stat strip (scrolls sideways on narrow screens) plus status chips. */}
        <LiquidPanel className="space-y-3 p-2 sm:p-3">
          <div className="-mx-1 grid snap-x auto-cols-[minmax(8.5rem,1fr)] grid-flow-col gap-2 overflow-x-auto px-1 pb-1 xl:grid-flow-row xl:grid-cols-7 xl:overflow-visible xl:pb-0">
            <InvoiceStat label="Total value" value={formatAmount(totalValue)} />
            <InvoiceStat label="Invoices" value={String(totalInvoices)} />
            <InvoiceStat
              label="Average sale"
              value={formatAmount(averageSale)}
            />
            <InvoiceStat
              label="Profit"
              value={formatAmount(profitOnSales)}
              accent
            />
            <InvoiceStat
              label="Outstanding"
              hint="unpaid + partial"
              value={formatAmount(outstandingValue)}
              warn={outstandingValue > 0}
            />
            <InvoiceStat
              label="Customer opened"
              value={`${openedInvoices}/${totalInvoices}`}
            />
            <InvoiceStat
              label="Enriched"
              value={`${enrichedInvoices}/${totalInvoices}`}
              accent
            />
          </div>

          <div className="space-y-1.5 border-t border-slate-200/70 pt-2 dark:border-white/10">
            <div className="flex items-center justify-between gap-2 px-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-white/50">
                Status · current filters · tap to filter
              </p>
              {statusFiltersActive && (
                <LiquidButton
                  type="button"
                  variant="ghost"
                  onClick={clearStatusFilters}
                  className="!min-h-0 !px-1 !py-0 text-xs"
                >
                  Clear filters
                </LiquidButton>
              )}
            </div>
            <StatusFilterRow
              label="Paid"
              order={PAID_ORDER}
              labels={PAID_LABELS}
              meta={paidMeta}
              buckets={statusSummary.paid}
              value={paidFilter}
              onChange={setPaidFilter}
            />
            <StatusFilterRow
              label="Delivery"
              order={DELIVERY_ORDER}
              labels={DELIVERY_LABELS}
              meta={deliveryMeta}
              buckets={statusSummary.delivery}
              value={deliveryFilter}
              onChange={setDeliveryFilter}
            />
            <StatusFilterRow
              label="Enriched"
              order={ENRICHMENT_ORDER}
              labels={ENRICHMENT_LABELS}
              meta={enrichmentMeta}
              buckets={statusSummary.enrichment}
              value={enrichmentChipValue}
              onChange={setEnrichmentChip}
            />
          </div>
        </LiquidPanel>

        {/* Bulk bar exists only in selection mode; checkboxes stay hidden otherwise. */}
        {selectMode && (
          <div className="sticky top-24 z-30">
            <LiquidPanel className="p-2 shadow-xl ring-1 ring-sky-400/40 sm:p-3">
              <div
                className="flex items-center gap-2"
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
                  wrapperClassName="shrink-0 px-1"
                />
                <p
                  className="min-w-0 flex-1 truncate text-sm font-black text-neutral-950 dark:text-white"
                  aria-live="polite"
                >
                  {selectedInvoices.length ? (
                    <>
                      {selectedInvoices.length} selected
                      <span className="hidden font-normal text-slate-500 dark:text-white/50 sm:inline">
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
                    <span className="font-semibold text-slate-500 dark:text-white/60">
                      Tap invoices to select
                    </span>
                  )}
                </p>
                <LiquidButton
                  onClick={copySelectedLinks}
                  variant="soft"
                  disabled={!selectedInvoices.length}
                  aria-label="Copy links"
                  title="Copy links"
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />{" "}
                  <span className="hidden sm:inline">Links</span>
                </LiquidButton>
                <LiquidButton
                  onClick={exportSelectedToExcel}
                  variant="soft"
                  disabled={!selectedInvoices.length}
                  aria-label="One Excel file"
                  title="One Excel file"
                >
                  <FileDown className="h-4 w-4" aria-hidden="true" />{" "}
                  <span className="hidden sm:inline">Excel</span>
                </LiquidButton>
                <LiquidButton
                  onClick={exportSelectedToPdf}
                  variant="soft"
                  disabled={!selectedInvoices.length}
                  aria-label="One PDF file"
                  title="One PDF file"
                >
                  <FileText className="h-4 w-4" aria-hidden="true" />{" "}
                  <span className="hidden sm:inline">PDF</span>
                </LiquidButton>
                <LiquidButton
                  onClick={exitSelectMode}
                  variant="primary"
                  title="Done (Esc)"
                >
                  Done
                </LiquidButton>
              </div>
            </LiquidPanel>
          </div>
        )}

        {invoiceView === "calendar" && (
          <InvoiceCalendar
            invoices={searchedInvoices}
            year={calendarYear}
            month={calendarMonth}
            selectedDay={calendarDay}
            onSelectDay={setCalendarDay}
            onMonthChange={showCalendarMonth}
          />
        )}

        {/* The grouped table needs ≥1024px; below that, cards (2 columns on iPad). */}
        <div className="hidden lg:block">
          <AquaGenericTable
            heading="Invoices"
            subHeading={`${listedInvoices.length} result${listedInvoices.length === 1 ? "" : "s"}`}
            columns={tableColumns}
            data={listedInvoices}
            isLoading={loading}
            emptyMessage={
              invoiceSearch
                ? "No invoices match your search"
                : "No invoices found"
            }
            onRowClick={(row) => {
              if (selectMode) {
                toggleInvoiceSelection(row.id);
                return;
              }
              setViewingInvoice(row);
              setShowViewModal(true);
            }}
            getRowId={(invoice) => invoice.id}
            headerFilters={renderPeriodFilters(true)}
            selectedRowIds={selectMode ? selectedInvoiceIds : undefined}
            onSelectionChange={
              selectMode
                ? (selectedIds) =>
                    setSelectedInvoiceIds(
                      new Set(
                        Array.from(selectedIds, (invoiceId) =>
                          String(invoiceId),
                        ),
                      ),
                    )
                : undefined
            }
            headerActions={
              !selectMode && listedInvoices.length > 0 ? (
                <SelectModeButton onClick={() => setSelectMode(true)} />
              ) : undefined
            }
          />
        </div>

        {listedInvoices.length > 0 && !selectMode && (
          <div className="flex items-center justify-between gap-2 px-1 lg:hidden">
            <span className="text-xs text-slate-500 dark:text-white/50">
              {listedInvoices.length} invoice
              {listedInvoices.length === 1 ? "" : "s"}
              <span className="hidden sm:inline">
                {" "}
                · long-press a card to select
              </span>
            </span>
            <SelectModeButton onClick={() => setSelectMode(true)} />
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:hidden">
          {listedInvoices.length === 0 ? (
            <LiquidPanel className="p-6 text-center text-sm text-slate-500 dark:text-white/50 md:col-span-2">
              {invoiceSearch
                ? "No invoices match your search"
                : "No invoices found"}
            </LiquidPanel>
          ) : (
            listedInvoices.map((invoice) => (
              <InvoiceMobileCard
                key={invoice.id}
                invoice={invoice}
                onOpenAdmin={() => openAdminView(invoice)}
                onOpenCustomer={() => openCustomerView(invoice)}
                onView={() => {
                  setViewingInvoice(invoice);
                  setShowViewModal(true);
                }}
                onDownload={() => handleInvoiceDownload(invoice)}
                onSendWhatsApp={() => handleWhatsAppSend(invoice)}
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
            ))
          )}
        </div>

        {filteredInvoices.length === 0 && invoices.length === 0 && (
          <div className="py-16 text-center">
            <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-3xl bg-slate-100 dark:bg-white/5">
              <FileText className="h-12 w-12 text-slate-400 dark:text-white/20" />
            </div>
            <h3 className="mb-2 text-xl font-bold text-neutral-950 dark:text-white">
              No invoices found
            </h3>
            <p className="mx-auto max-w-xs text-black dark:text-white/60">
              Create a new invoice to get started.
            </p>
          </div>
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
      <AquaInvoiceViewDialog
        showModal={showViewModal}
        viewingInvoice={viewingInvoice}
        setModal={setShowViewModal}
        onOpenAdmin={() => viewingInvoice && openAdminView(viewingInvoice)}
        onOpenCustomer={() =>
          viewingInvoice && openCustomerView(viewingInvoice)
        }
      />

      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xl"
            onClick={() => setDeleteTarget(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              onClick={(event) => event.stopPropagation()}
              className="liquid-panel w-full max-w-md p-8"
            >
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/10">
                <Trash2 className="h-8 w-8 text-rose-600 dark:text-rose-400" />
              </div>
              <h3 className="mb-2 text-xl font-bold text-neutral-950 dark:text-white">
                Delete Invoice?
              </h3>
              <p className="mb-6 text-sm leading-relaxed text-black dark:text-white/60">
                You are about to delete invoice{" "}
                <strong>{deleteTarget.invoice_no}</strong> for{" "}
                <strong>{deleteTarget.customer_name}</strong>. This action
                cannot be undone.
              </p>
              <div className="flex gap-3">
                <LiquidButton
                  onClick={() => setDeleteTarget(null)}
                  variant="soft"
                  className="flex-1"
                >
                  Cancel
                </LiquidButton>
                <LiquidButton
                  onClick={handleDelete}
                  variant="danger"
                  className="flex-1"
                >
                  Delete
                </LiquidButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </TabInnerContent>
  );
}
