import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Send,
} from "lucide-react";
import TabInnerContent from "../Layout/tabInnerlayout";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../modular/invoices/invoiceTable";
import {
  LiquidBadge,
  LiquidButton,
  LiquidDropdown,
  LiquidIconButton,
  LiquidInput,
  LiquidPanel,
} from "../ui/liquid";
import {
  PAGE_SIZE,
  STATUS_OPTIONS,
  usePreInvoicesScreen,
  type PreInvoicesScreen,
} from "./usePreInvoicesScreen";
import PreInvoiceFormDialog from "../modular/preinvoices/PreInvoiceFormDialog";
import PreInvoiceDetailDialog from "../modular/preinvoices/PreInvoiceDetailDialog";
import {
  usePreInvoiceAccess,
  type PreInvoiceAccess,
} from "../../hooks/usePreInvoiceAccess";
import {
  formatDocDate,
  formatInr,
  preInvoiceRowLinkAction,
  preInvoiceStatusTone,
  type PreInvoice,
} from "../../utils/preInvoice";
import { linkStatusSummary, toneClass } from "../../utils/paymentLink";

// Pre-invoices: payable documents (AQPI|…) the customer pays online through a
// payment link; the backend creates the final invoice after payment.

export default function PreInvoicesTab({
  openId,
  onOpenHandled,
  onOpenQuotation,
}: {
  /** Pre-invoice to open on arrival (from ?preInvoice=…). */
  openId?: string | null;
  onOpenHandled?: () => void;
  onOpenQuotation: (quotationId: string) => void;
}) {
  const access = usePreInvoiceAccess();

  if (access.canRead === undefined)
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
      </div>
    );
  if (!access.canRead) return <PreInvoicesNoAccess />;
  return (
    <PreInvoicesList
      access={access}
      openId={openId}
      onOpenHandled={onOpenHandled}
      onOpenQuotation={onOpenQuotation}
    />
  );
}

export function PreInvoicesNoAccess() {
  return (
    <TabInnerContent title="Pre-invoices">
      <div className="glass-card mx-auto flex max-w-lg flex-col items-center gap-3 p-8 text-center">
        <Lock className="h-8 w-8 text-slate-400" aria-hidden="true" />
        <p className="text-sm text-slate-600 dark:text-white/60">
          You need the <code className="font-mono">preinvoices.read</code>{" "}
          permission to view pre-invoices.
        </p>
      </div>
    </TabInnerContent>
  );
}

function PreInvoicesList({
  access,
  openId,
  onOpenHandled,
  onOpenQuotation,
}: {
  access: PreInvoiceAccess;
  openId?: string | null;
  onOpenHandled?: () => void;
  onOpenQuotation: (quotationId: string) => void;
}) {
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
    setForm,
    setDetailId,
    setDetailKey,
    canLinks,
    load,
    sendLink,
    applySearch,
  } = s;

  const columns: AquaTableColumn<PreInvoice>[] = [
    {
      key: "preInvoiceNo",
      header: "Number",
      render: (row) => (
        <span className="font-mono text-[13px] font-semibold text-aqua-tx">
          {row.preInvoiceNo}
        </span>
      ),
      filterValue: (row) => row.preInvoiceNo,
    },
    {
      key: "customer",
      header: "Customer",
      render: (row) => (
        <span>
          <span className="font-semibold">{row.customerDetails.name}</span>
          {row.sourceQuotationNo && (
            <span className="block text-xs text-aqua-tx3">
              From {row.sourceQuotationNo}
            </span>
          )}
        </span>
      ),
      filterValue: (row) => row.customerDetails.name,
    },
    {
      key: "totalAmount",
      header: "Total",
      align: "right",
      render: (row) => (
        <span className="font-semibold tabular-nums">
          {formatInr(row.totalAmount)}
        </span>
      ),
      sortValue: (row) => row.totalAmount,
      filterValue: () => "",
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <LiquidBadge className={preInvoiceStatusTone(row.status)}>
          {row.status}
        </LiquidBadge>
      ),
      filterValue: (row) => row.status,
    },
    {
      key: "payment",
      header: "Payment",
      render: (row) => (
        <LiquidBadge
          className={preInvoiceStatusTone(
            row.payment.status === "Paid" ? "Paid" : "Draft",
          )}
        >
          {row.payment.status}
        </LiquidBadge>
      ),
      filterValue: () => "",
    },
    {
      key: "link",
      header: "Link",
      render: (row) => {
        if (!canLinks) return <span className="text-aqua-tx3">—</span>;
        const link = links[row._id];
        if (link === undefined) return <span className="text-aqua-tx3">…</span>;
        const summary = linkStatusSummary(link);
        return (
          <LiquidBadge className={toneClass[summary.tone]}>
            {summary.label}
          </LiquidBadge>
        );
      },
      filterValue: () => "",
    },
    {
      key: "createdAt",
      header: "Created",
      render: (row) => (
        <span className="tabular-nums">{formatDocDate(row.createdAt)}</span>
      ),
      sortValue: (row) => row.createdAt || "",
      filterValue: () => "",
    },
  ];

  const actions: AquaTableAction<PreInvoice>[] = [
    {
      label: "Open",
      icon: <Eye className="h-4 w-4" />,
      onClick: (row) => {
        setDetailId(row._id);
        setDetailKey((key) => key + 1);
      },
    },
    {
      label: "Send link",
      icon: <Send className="h-4 w-4" />,
      onClick: (row) => void sendLink(row),
      hidden: (row) =>
        !canLinks || preInvoiceRowLinkAction(row, links[row._id]) !== "send",
    },
    {
      label: "Create & send link",
      icon: <Send className="h-4 w-4" />,
      onClick: (row) => void sendLink(row),
      hidden: (row) =>
        !canLinks || preInvoiceRowLinkAction(row, links[row._id]) !== "create",
    },
  ];

  return (
    <div className="space-y-6">
      <TabInnerContent
        title="Pre-invoices"
        description="Payable documents the customer pays online; the invoice is created after payment"
      >
        <div className="space-y-5 p-4 sm:p-5">
          <LiquidPanel className="p-4 sm:p-5">
            <div className="grid gap-3 lg:grid-cols-[1fr_220px_auto] lg:items-end">
              <LiquidInput
                label="Search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") applySearch();
                }}
                placeholder="Pre-invoice no., customer or quotation no."
              />
              <LiquidDropdown
                label="Status"
                value={status}
                options={STATUS_OPTIONS}
                onChange={(value) => {
                  setPage(1);
                  setStatus(value);
                }}
              />
              <div className="flex flex-wrap gap-2 lg:justify-end">
                <LiquidButton
                  type="button"
                  variant="soft"
                  onClick={() => void load()}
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
                  onClick={applySearch}
                >
                  <Search className="h-4 w-4" />
                  Search
                </LiquidButton>
                {access.canManage && (
                  <LiquidButton
                    type="button"
                    variant="primary"
                    onClick={() => setForm({ preInvoice: null, link: null })}
                  >
                    <Plus className="h-4 w-4" />
                    New pre-invoice
                  </LiquidButton>
                )}
              </div>
            </div>
          </LiquidPanel>

          {loadError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
            >
              {loadError}
            </p>
          )}

          <AquaGenericTable
            heading="Pre-invoices"
            subHeading={`${pagination.total} in total`}
            columns={columns}
            data={items}
            isLoading={loading}
            emptyMessage="No pre-invoices"
            emptyHint="Create one, or move a quotation to a pre-invoice."
            onRowClick={(row) => {
              setDetailId(row._id);
              setDetailKey((key) => key + 1);
            }}
            actions={actions}
            getRowId={(row) => row._id}
            pageSizeOptions={[PAGE_SIZE]}
          />

          <div className="flex items-center justify-end gap-2">
            <LiquidIconButton
              type="button"
              aria-label="Previous page"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </LiquidIconButton>
            <span className="min-w-20 text-center text-xs font-bold text-neutral-950 dark:text-white">
              {pagination.page} / {pagination.totalPages}
            </span>
            <LiquidIconButton
              type="button"
              aria-label="Next page"
              disabled={page >= pagination.totalPages || loading}
              onClick={() =>
                setPage((current) =>
                  Math.min(pagination.totalPages, current + 1),
                )
              }
              className="disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </LiquidIconButton>
          </div>
        </div>
      </TabInnerContent>

      <PreInvoiceDialogs
        s={s}
        access={access}
        onOpenQuotation={onOpenQuotation}
      />
    </div>
  );
}

/** Detail and form drawers of Pre-invoices (classic tab and new UI). */
export function PreInvoiceDialogs({
  s,
  access,
  onOpenQuotation,
}: {
  s: PreInvoicesScreen;
  access: PreInvoiceAccess;
  onOpenQuotation: (quotationId: string) => void;
}) {
  const { detailId, detailKey, setDetailId, setForm, form, load, handleSaved } =
    s;
  return (
    <>
      {detailId && (
        <PreInvoiceDetailDialog
          key={`${detailId}-${detailKey}`}
          preInvoiceId={detailId}
          access={access}
          onClose={() => setDetailId(null)}
          onEdit={(doc, link) => {
            setDetailId(null);
            setForm({ preInvoice: doc, link });
          }}
          onChanged={() => void load()}
          onOpenQuotation={(quotationId) => {
            setDetailId(null);
            onOpenQuotation(quotationId);
          }}
        />
      )}

      {access.canManage && form && (
        <PreInvoiceFormDialog
          preInvoice={form.preInvoice}
          activeLink={form.link}
          onClose={() => setForm(null)}
          onSaved={handleSaved}
        />
      )}
    </>
  );
}
