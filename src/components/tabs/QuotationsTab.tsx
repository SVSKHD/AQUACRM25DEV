import {
  ArrowRightLeft,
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
import TabInnerContent from "../Layout/tabInnerlayout";
import AquaGenericTable, {
  AquaTableAction,
  AquaTableColumn,
} from "../modular/invoices/invoiceTable";
import {
  LiquidButton,
  LiquidDropdown,
  LiquidInput,
  LiquidPanel,
} from "../ui/liquid";
import {
  movedPreInvoiceId,
  quotationMoveBlockedReason,
} from "../../utils/quotationPreInvoice";

import {
  Quotation,
  statusOptions,
  quotationStatusOptions,
  formatCurrency,
  formatDate,
  useQuotationsScreen,
  type QuotationsScreenProps,
} from "./useQuotationsScreen";
import QuotationDialogs from "./QuotationDialogs";

export default function QuotationsTab(props: QuotationsScreenProps = {}) {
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
    setViewingQuotation,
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

  const columns: AquaTableColumn<Quotation>[] = [
    {
      key: "quotationNo",
      header: "Quotation",
      render: (quotation) => (
        <div className="min-w-0">
          <p className="truncate font-semibold tabular-nums text-aqua-tx">
            {quotation.quotationNo}
          </p>
          <p className="mt-0.5 text-[11px] leading-4 text-aqua-tx3">
            {formatDate(quotation.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: "customerDetails.name",
      header: "Customer",
      render: (quotation) => (
        <div className="min-w-0">
          <p className="truncate font-semibold text-aqua-tx">
            {quotation.customerDetails?.name || "—"}
          </p>
          <p className="mt-0.5 truncate text-[11px] leading-4 tabular-nums text-aqua-tx3">
            {quotation.customerDetails?.phone || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Date",
      render: (quotation) => formatDate(quotation.date),
    },
    {
      key: "products",
      header: "Items",
      render: (quotation) => (
        <span className="font-semibold">{quotation.products?.length || 0}</span>
      ),
    },
    {
      key: "totalAmount",
      header: "Total",
      align: "right",
      render: (quotation) => (
        <span className="font-bold tabular-nums text-aqua-tx">
          {formatCurrency(quotation.totalAmount)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (quotation) => (
        <LiquidDropdown
          value={quotation.status || "Draft"}
          options={quotationStatusOptions}
          onChange={(value) => changeStatus(quotation, value)}
          className="aqua-ctl w-full min-w-0 md:min-w-[150px]"
        />
      ),
    },
  ];

  const actions: AquaTableAction<Quotation>[] = [
    {
      label: sendingId ? "Sending..." : "Send",
      icon: <Send className="h-4 w-4" />,
      onClick: sendQuotation,
    },
    {
      label: "Follow-up now",
      icon: <RefreshCw className="h-4 w-4" />,
      onClick: sendFollowUpNow,
    },
    {
      label: "View",
      icon: <Eye className="h-4 w-4" />,
      onClick: (quotation) => {
        setStartPreInvoiceMove(false);
        setViewingQuotation(quotation);
      },
    },
    {
      label: "Open Link",
      icon: <ExternalLink className="h-4 w-4" />,
      onClick: openQuotationLink,
    },
    {
      label: "Move to pre-invoice",
      icon: <ArrowRightLeft className="h-4 w-4" />,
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
      icon: <ClipboardList className="h-4 w-4" />,
      onClick: (quotation) => {
        const id = movedPreInvoiceId(quotation);
        if (id) onOpenPreInvoice?.(id);
      },
      hidden: (quotation) => !movedPreInvoiceId(quotation),
    },
    {
      label: "Move to invoice",
      icon: <FileText className="h-4 w-4" />,
      onClick: (quotation) => openMove(quotation, false),
      hidden: (quotation) => Boolean(movedPreInvoiceId(quotation)),
    },
    {
      label: "Move to PO invoice",
      icon: <FileCheck2 className="h-4 w-4" />,
      onClick: (quotation) => openMove(quotation, true),
      hidden: (quotation) => Boolean(movedPreInvoiceId(quotation)),
    },
    { label: "Edit", icon: <Edit2 className="h-4 w-4" />, onClick: openEdit },
    {
      label: "Delete",
      icon: <Trash2 className="h-4 w-4" />,
      onClick: deleteQuotation,
      tone: "danger",
    },
  ];

  return (
    <div className="space-y-6">
      <TabInnerContent
        title="Quotations"
        description="Create, manage and track customer quotations"
      >
        <div className="space-y-5 p-4 sm:p-5">
          {/* One summary strip: same four figures, divided cells instead of four panels. */}
          <div className="aqua-table-card grid grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "Total Quotations",
                value: String(totals.count),
                tone: "text-aqua-tx",
              },
              {
                label: "Quotation Value",
                value: formatCurrency(totals.value),
                tone: "text-aqua-tx",
              },
              {
                label: "Drafts",
                value: String(totals.drafts),
                tone: "text-aqua-tx",
              },
              {
                label: "Accepted",
                value: String(totals.accepted),
                tone: "text-aqua-goodfg",
              },
            ].map((stat, index) => (
              <div
                key={stat.label}
                className={`flex min-w-0 flex-col gap-1 px-[18px] py-3.5 ${index % 2 ? "border-l border-aqua-line" : ""} ${index > 1 ? "border-t border-aqua-line xl:border-t-0" : ""} ${index === 2 ? "xl:border-l" : ""}`}
              >
                <p className="text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-aqua-tx3">
                  {stat.label}
                </p>
                <p
                  className={`truncate text-xl font-bold leading-7 tracking-[-0.01em] tabular-nums ${stat.tone}`}
                >
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <LiquidPanel className="p-4 sm:p-5">
            <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
              <LiquidInput
                label="Search quotations"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") fetchQuotations();
                }}
                placeholder="Search quotation, customer, phone, GST..."
              />
              {/* On desktop the status filter sits in the table header instead. */}
              <LiquidDropdown
                label="Status"
                value={statusFilter}
                options={statusOptions}
                onChange={setStatusFilter}
                wrapperClassName="lg:hidden"
              />
              <div className="flex flex-wrap gap-2 lg:justify-end">
                <LiquidButton
                  type="button"
                  variant="soft"
                  onClick={fetchQuotations}
                  disabled={loading}
                >
                  <RefreshCw
                    className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                  />
                  Refresh
                </LiquidButton>
                <LiquidButton
                  type="button"
                  variant="soft"
                  onClick={fetchQuotations}
                >
                  <Search className="h-4 w-4" />
                  Search
                </LiquidButton>
                <LiquidButton
                  type="button"
                  variant="primary"
                  onClick={openCreate}
                >
                  <Plus className="h-4 w-4" />
                  New Quotation
                </LiquidButton>
              </div>
            </div>
          </LiquidPanel>

          <AquaGenericTable
            heading="Quotation Records"
            subHeading="Use Send to share the quotation link and move status to Sent."
            columns={columns}
            data={quotations}
            isLoading={loading}
            emptyMessage="No quotations found. Create your first quotation."
            actionsLabel="Actions"
            actions={actions}
            getRowId={(quotation) => quotation._id || quotation.quotationNo}
            headerFilters={
              <div className="hidden lg:block">
                <LiquidDropdown
                  ariaLabel="Status"
                  value={statusFilter}
                  options={statusOptions}
                  onChange={setStatusFilter}
                  className="aqua-ctl"
                  wrapperClassName="w-44"
                />
              </div>
            }
          />
        </div>
      </TabInnerContent>

      <QuotationDialogs s={s} />
    </div>
  );
}
