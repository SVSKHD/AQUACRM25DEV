import {
  ClipboardList,
  ExternalLink,
  Plus,
  RefreshCw,
  Send,
  Trash2,
} from "lucide-react";
import {
  LiquidBadge,
  LiquidButton,
  LiquidCheckbox,
  LiquidDropdown,
  LiquidIconButton,
  LiquidInput,
  LiquidPanel,
  RequestState,
  SidebarRequestBanner,
} from "../ui/liquid";
import SidebarDialog from "../ui/SidebarDialog";
import ResizableFloatingSidebar from "../ui/ResizableFloatingSidebar";
import {
  invoicePreviewLines,
  quotationInvoiceProblems,
} from "../../utils/quotationInvoice";
import QuotationPreInvoiceSection from "../modular/preinvoices/QuotationPreInvoiceSection";

import {
  QuotationStatus,
  suggestedProducts,
  paidStatusOptions,
  paymentTypeOptions,
  MoveTarget,
  linkedInvoice,
  quotationStatusOptions,
  normalizeNumber,
  formatCurrency,
  formatDate,
  statusClass,
  type QuotationsScreen,
} from "./useQuotationsScreen";

/** Create/edit drawer, view drawer and move-to-invoice dialog of Quotations (both UIs). */
export default function QuotationDialogs({ s }: { s: QuotationsScreen }) {
  const {
    preInvoiceAccess,
    startPreInvoiceMove,
    availableProducts,
    saving,
    form,
    setForm,
    editingQuotation,
    viewingQuotation,
    setViewingQuotation,
    isFormOpen,
    moveTarget,
    setMoveTarget,
    movePaidStatus,
    setMovePaidStatus,
    movePaymentType,
    setMovePaymentType,
    moveState,
    setMoveState,
    moveError,
    setMoveError,
    movePreInvoiceId,
    grandTotal,
    handleMovedToPreInvoice,
    closeForm,
    clearQuotationDraft,
    openQuotationLink,
    sendQuotation,
    sendFollowUpNow,
    updateProduct,
    handleProductSelect,
    addProduct,
    addSuggestedProduct,
    removeProduct,
    saveQuotation,
    closeMove,
    moveToInvoice,
    onOpenPreInvoice,
  } = s;
  return (
    <>
      {isFormOpen && (
        <ResizableFloatingSidebar
          open={isFormOpen}
          onClose={closeForm}
          title={editingQuotation ? "Edit Quotation" : "Create Quotation"}
          subtitle="Select a product or type any custom product name."
          widthStorageKey="aquacrm:quotation-editor-width"
          initialWidth={680}
          minWidth={480}
          maxWidth={1120}
          footer={
            <div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase text-white/45">
                    Grand Total
                  </p>
                  <p className="text-3xl font-bold text-white">
                    {formatCurrency(grandTotal)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 sm:justify-end">
                  <LiquidButton
                    type="button"
                    variant="ghost"
                    onClick={closeForm}
                  >
                    Close
                  </LiquidButton>
                  <LiquidButton
                    type="button"
                    variant="danger"
                    onClick={() => void clearQuotationDraft()}
                  >
                    Clear draft
                  </LiquidButton>
                  <LiquidButton
                    type="button"
                    variant="primary"
                    onClick={saveQuotation}
                    disabled={saving}
                  >
                    {saving
                      ? "Saving..."
                      : editingQuotation
                        ? "Update Quotation"
                        : "Create Quotation"}
                  </LiquidButton>
                </div>
              </div>
            </div>
          }
        >
          <div className="space-y-5">
            <div className="rounded-2xl border border-emerald-400/15 bg-emerald-400/5 px-4 py-3 text-xs font-semibold text-emerald-100">
              Draft auto-saves locally. Closing keeps your work.
            </div>
            <div className="space-y-5">
              <LiquidPanel className="p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h4 className="text-lg font-bold text-neutral-950 dark:text-white">
                    Customer Details
                  </h4>
                  <LiquidBadge className={statusClass(form.status)}>
                    {form.status}
                  </LiquidBadge>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <LiquidInput
                    label="Customer Name"
                    value={form.customerName}
                    onChange={(event) =>
                      setForm({ ...form, customerName: event.target.value })
                    }
                  />
                  <LiquidInput
                    label="Phone"
                    value={form.customerPhone}
                    onChange={(event) =>
                      setForm({ ...form, customerPhone: event.target.value })
                    }
                  />
                  <LiquidInput
                    label="Email"
                    value={form.customerEmail}
                    onChange={(event) =>
                      setForm({ ...form, customerEmail: event.target.value })
                    }
                  />
                  <LiquidInput
                    label="Valid Until"
                    type="date"
                    value={form.validUntil}
                    onChange={(event) =>
                      setForm({ ...form, validUntil: event.target.value })
                    }
                  />
                  <LiquidInput
                    wrapperClassName="md:col-span-2"
                    label="Address"
                    value={form.customerAddress}
                    onChange={(event) =>
                      setForm({ ...form, customerAddress: event.target.value })
                    }
                  />
                </div>
              </LiquidPanel>

              <LiquidPanel className="p-5">
                <LiquidCheckbox
                  label="Add GST Details"
                  checked={form.gst}
                  onChange={(event) =>
                    setForm({ ...form, gst: event.target.checked })
                  }
                />
                {form.gst && (
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <LiquidInput
                      label="GST Name"
                      value={form.gstName}
                      onChange={(event) =>
                        setForm({ ...form, gstName: event.target.value })
                      }
                    />
                    <LiquidInput
                      label="GST Number"
                      value={form.gstNo}
                      onChange={(event) =>
                        setForm({ ...form, gstNo: event.target.value })
                      }
                    />
                    <LiquidInput
                      label="GST Phone"
                      value={form.gstPhone}
                      onChange={(event) =>
                        setForm({ ...form, gstPhone: event.target.value })
                      }
                    />
                    <LiquidInput
                      label="GST Email"
                      value={form.gstEmail}
                      onChange={(event) =>
                        setForm({ ...form, gstEmail: event.target.value })
                      }
                    />
                    <LiquidInput
                      wrapperClassName="md:col-span-2"
                      label="GST Address"
                      value={form.gstAddress}
                      onChange={(event) =>
                        setForm({ ...form, gstAddress: event.target.value })
                      }
                    />
                  </div>
                )}
              </LiquidPanel>

              <LiquidPanel className="p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-lg font-bold text-neutral-950 dark:text-white">
                      Products
                    </h4>
                    <p className="text-sm text-slate-500 dark:text-white/60">
                      Clear list + custom product support. Type anything if it
                      is not listed.
                    </p>
                  </div>
                  <LiquidButton
                    type="button"
                    variant="soft"
                    onClick={addProduct}
                  >
                    <Plus className="h-4 w-4" />
                    Add Empty Row
                  </LiquidButton>
                </div>

                <div className="mb-4 flex flex-wrap gap-2">
                  {suggestedProducts.slice(0, 5).map((product) => (
                    <LiquidButton
                      key={product.id}
                      type="button"
                      variant="soft"
                      onClick={() => addSuggestedProduct(product)}
                      className="min-h-0 px-3 py-2 text-xs"
                    >
                      + {product.name}
                    </LiquidButton>
                  ))}
                </div>

                <datalist id="quotation-products-list">
                  {availableProducts.map((product) => (
                    <option key={product.id} value={product.name}>
                      {product.sku && product.sku !== "CUSTOM"
                        ? `${product.sku} - `
                        : ""}
                      {formatCurrency(product.price)}
                    </option>
                  ))}
                </datalist>

                <div className="space-y-3">
                  {form.products.map((product, index) => {
                    const rowTotal =
                      Math.max(
                        normalizeNumber(product.productQuantity) *
                          normalizeNumber(product.productPrice) -
                          normalizeNumber(product.productDiscount),
                        0,
                      ) + normalizeNumber(product.productTax);
                    return (
                      <div
                        key={index}
                        className="rounded-2xl border border-slate-200 bg-white/50 p-3 dark:border-white/10 dark:bg-white/5"
                      >
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <p className="text-xs font-black uppercase tracking-wide text-slate-500 dark:text-white/50">
                            Product {index + 1}
                          </p>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-neutral-950 dark:text-white">
                              {formatCurrency(rowTotal)}
                            </span>
                            <LiquidIconButton
                              type="button"
                              onClick={() => removeProduct(index)}
                              className="text-rose-500"
                              aria-label={`Remove product ${index + 1}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </LiquidIconButton>
                          </div>
                        </div>
                        <div className="grid gap-3 md:grid-cols-[1.4fr_.45fr_.65fr_.65fr_.65fr_.85fr]">
                          <LiquidInput
                            label="Product"
                            list="quotation-products-list"
                            value={product.productName}
                            onChange={(event) =>
                              handleProductSelect(index, event.target.value)
                            }
                            placeholder="Select or type any product"
                          />
                          <LiquidInput
                            label="Qty"
                            type="number"
                            value={product.productQuantity}
                            onChange={(event) =>
                              updateProduct(
                                index,
                                "productQuantity",
                                Number(event.target.value),
                              )
                            }
                          />
                          <LiquidInput
                            label="Price"
                            type="number"
                            value={product.productPrice}
                            onChange={(event) =>
                              updateProduct(
                                index,
                                "productPrice",
                                Number(event.target.value),
                              )
                            }
                          />
                          <LiquidInput
                            label="Discount"
                            type="number"
                            value={product.productDiscount || 0}
                            onChange={(event) =>
                              updateProduct(
                                index,
                                "productDiscount",
                                Number(event.target.value),
                              )
                            }
                          />
                          <LiquidInput
                            label="Tax"
                            type="number"
                            value={product.productTax || 0}
                            onChange={(event) =>
                              updateProduct(
                                index,
                                "productTax",
                                Number(event.target.value),
                              )
                            }
                          />
                          <LiquidInput
                            label="Serial/SKU"
                            value={product.productSerialNo || ""}
                            onChange={(event) =>
                              updateProduct(
                                index,
                                "productSerialNo",
                                event.target.value,
                              )
                            }
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </LiquidPanel>

              <LiquidPanel className="p-5">
                <div className="grid gap-4 md:grid-cols-3">
                  <LiquidInput
                    label="Overall Discount"
                    type="number"
                    value={form.discount}
                    onChange={(event) =>
                      setForm({ ...form, discount: Number(event.target.value) })
                    }
                  />
                  <LiquidInput
                    label="Overall Tax"
                    type="number"
                    value={form.tax}
                    onChange={(event) =>
                      setForm({ ...form, tax: Number(event.target.value) })
                    }
                  />
                  <LiquidDropdown
                    label="Status"
                    value={form.status}
                    options={quotationStatusOptions}
                    onChange={(value) =>
                      setForm({ ...form, status: value as QuotationStatus })
                    }
                  />
                  <LiquidInput
                    wrapperClassName="md:col-span-3"
                    label="Notes"
                    value={form.notes}
                    onChange={(event) =>
                      setForm({ ...form, notes: event.target.value })
                    }
                  />
                  <LiquidInput
                    wrapperClassName="md:col-span-3"
                    label="Terms"
                    value={form.terms}
                    onChange={(event) =>
                      setForm({ ...form, terms: event.target.value })
                    }
                  />
                </div>
              </LiquidPanel>
            </div>
          </div>
        </ResizableFloatingSidebar>
      )}

      {viewingQuotation && (
        <ResizableFloatingSidebar
          open
          onClose={() => setViewingQuotation(null)}
          title={viewingQuotation.quotationNo}
          subtitle={`${viewingQuotation.customerDetails?.name || "Customer"} · ${viewingQuotation.customerDetails?.phone || "No phone"}`}
          widthStorageKey="aquacrm:quotation-details-width"
          initialWidth={620}
          minWidth={460}
          maxWidth={960}
        >
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <LiquidIconButton
              type="button"
              onClick={() => sendQuotation(viewingQuotation)}
              title="Send quotation on WhatsApp"
              aria-label="Send quotation on WhatsApp"
            >
              <Send className="h-5 w-5" />
            </LiquidIconButton>
            <LiquidButton
              type="button"
              variant="soft"
              onClick={() => sendFollowUpNow(viewingQuotation)}
            >
              <RefreshCw className="h-4 w-4" />
              Follow-up now
            </LiquidButton>
            <LiquidIconButton
              type="button"
              onClick={() => openQuotationLink(viewingQuotation)}
              title="Open quotation link"
              aria-label="Open quotation link"
            >
              <ExternalLink className="h-5 w-5" />
            </LiquidIconButton>
          </div>

          {preInvoiceAccess.canRead !== undefined && (
            <div className="mb-5">
              <QuotationPreInvoiceSection
                key={viewingQuotation._id}
                quotation={viewingQuotation}
                access={preInvoiceAccess}
                initialConfirm={startPreInvoiceMove}
                onMoved={handleMovedToPreInvoice}
                onOpenPreInvoice={(id) => {
                  setViewingQuotation(null);
                  onOpenPreInvoice?.(id);
                }}
              />
            </div>
          )}

          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <LiquidPanel className="p-4">
                <p className="text-xs font-semibold uppercase text-slate-500 dark:text-white/50">
                  Date
                </p>
                <p className="mt-1 font-bold text-neutral-950 dark:text-white">
                  {formatDate(viewingQuotation.date)}
                </p>
              </LiquidPanel>
              <LiquidPanel className="p-4">
                <p className="text-xs font-semibold uppercase text-slate-500 dark:text-white/50">
                  Status
                </p>
                <div className="mt-2">
                  <LiquidBadge className={statusClass(viewingQuotation.status)}>
                    {viewingQuotation.status || "Draft"}
                  </LiquidBadge>
                </div>
              </LiquidPanel>
              <LiquidPanel className="p-4">
                <p className="text-xs font-semibold uppercase text-slate-500 dark:text-white/50">
                  Total
                </p>
                <p className="mt-1 font-bold text-neutral-950 dark:text-white">
                  {formatCurrency(viewingQuotation.totalAmount)}
                </p>
              </LiquidPanel>
            </div>
            <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10">
              <table className="min-w-full">
                <thead className="bg-slate-100 dark:bg-white/5">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                      Product
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                      Qty
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                      Price
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                  {viewingQuotation.products?.map((product, index) => (
                    <tr key={index}>
                      <td className="px-4 py-3 text-sm font-semibold text-neutral-950 dark:text-white">
                        {product.productName}
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-slate-600 dark:text-white/60">
                        {product.productQuantity}
                      </td>
                      <td className="px-4 py-3 text-right text-sm text-slate-600 dark:text-white/60">
                        {formatCurrency(product.productPrice)}
                      </td>
                      <td className="px-4 py-3 text-right text-sm font-bold text-neutral-950 dark:text-white">
                        {formatCurrency(product.productTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <LiquidPanel className="p-4">
              <p className="text-xs font-semibold uppercase text-slate-500 dark:text-white/50">
                WhatsApp follow-up
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-3 text-sm text-slate-700 dark:text-white/70">
                <p>
                  <span className="text-slate-400">Enabled:</span>{" "}
                  {viewingQuotation.whatsapp?.followUpEnabled ? "Yes" : "No"}
                </p>
                <p>
                  <span className="text-slate-400">Sent:</span>{" "}
                  {viewingQuotation.whatsapp?.sendCount || 0}
                </p>
                <p>
                  <span className="text-slate-400">Follow-ups:</span>{" "}
                  {viewingQuotation.whatsapp?.followUpCount || 0}/
                  {viewingQuotation.whatsapp?.maxFollowUps ?? 3}
                </p>
                <p className="sm:col-span-2">
                  <span className="text-slate-400">Next:</span>{" "}
                  {formatDate(
                    viewingQuotation.whatsapp?.nextFollowUpAt || undefined,
                  )}
                </p>
                <p>
                  <span className="text-slate-400">Interval:</span>{" "}
                  {viewingQuotation.whatsapp?.followUpIntervalHours || 24}h
                </p>
              </div>
              {viewingQuotation.whatsapp?.lastFollowUpError && (
                <p className="mt-2 text-xs text-rose-500">
                  {viewingQuotation.whatsapp.lastFollowUpError}
                </p>
              )}
            </LiquidPanel>
            <div className="grid gap-3 md:grid-cols-2">
              <LiquidPanel className="p-4">
                <p className="text-xs font-semibold uppercase text-slate-500 dark:text-white/50">
                  GST
                </p>
                <p className="mt-1 text-sm text-slate-700 dark:text-white/70">
                  {viewingQuotation.gst
                    ? `${viewingQuotation.gstDetails?.gstName || "GST Customer"} • ${viewingQuotation.gstDetails?.gstNo || "No GST No"}`
                    : "No GST details"}
                </p>
              </LiquidPanel>
              {linkedInvoice(viewingQuotation) && (
                <LiquidPanel className="p-4 sm:col-span-3">
                  <p className="text-xs font-semibold uppercase text-slate-500 dark:text-white/50">
                    Sold · moved to invoice
                  </p>
                  <p className="mt-1 text-sm font-semibold tabular-nums text-aqua-tx">
                    {linkedInvoice(viewingQuotation)?.invoiceNo ||
                      "Invoice linked"}
                    {linkedInvoice(viewingQuotation)?.po ? " (PO invoice)" : ""}
                  </p>
                </LiquidPanel>
              )}
              <LiquidPanel className="p-4">
                <p className="text-xs font-semibold uppercase text-slate-500 dark:text-white/50">
                  Validity
                </p>
                <p className="mt-1 text-sm text-slate-700 dark:text-white/70">
                  {formatDate(viewingQuotation.validUntil)}
                </p>
              </LiquidPanel>
              <LiquidPanel className="p-4">
                <p className="text-xs font-semibold uppercase text-slate-500 dark:text-white/50">
                  Notes
                </p>
                <p className="mt-1 text-sm text-slate-700 dark:text-white/70">
                  {viewingQuotation.notes || "—"}
                </p>
              </LiquidPanel>
              <LiquidPanel className="p-4">
                <p className="text-xs font-semibold uppercase text-slate-500 dark:text-white/50">
                  Terms
                </p>
                <p className="mt-1 text-sm text-slate-700 dark:text-white/70">
                  {viewingQuotation.terms || "—"}
                </p>
              </LiquidPanel>
            </div>
          </div>
        </ResizableFloatingSidebar>
      )}

      {moveTarget && (
        <MoveToInvoiceDialog
          target={moveTarget}
          paidStatus={movePaidStatus}
          paymentType={movePaymentType}
          onPaidStatusChange={setMovePaidStatus}
          onPaymentTypeChange={setMovePaymentType}
          requestState={moveState}
          requestError={moveError}
          movedPreInvoiceId={movePreInvoiceId}
          onOpenPreInvoice={(id) => {
            setMoveTarget(null);
            onOpenPreInvoice?.(id);
          }}
          onDismissError={() => {
            setMoveState("idle");
            setMoveError(null);
          }}
          onClose={closeMove}
          onConfirm={moveToInvoice}
        />
      )}
    </>
  );
}

function MoveToInvoiceDialog({
  target,
  paidStatus,
  paymentType,
  onPaidStatusChange,
  onPaymentTypeChange,
  requestState,
  requestError,
  movedPreInvoiceId: preInvoiceId = null,
  onOpenPreInvoice,
  onDismissError,
  onClose,
  onConfirm,
}: {
  target: MoveTarget;
  paidStatus: string;
  paymentType: string;
  onPaidStatusChange: (value: string) => void;
  onPaymentTypeChange: (value: string) => void;
  requestState: RequestState;
  requestError: string | null;
  /** Set when convert-to-invoice answered QUOTATION_MOVED_TO_PRE_INVOICE. */
  movedPreInvoiceId?: string | null;
  onOpenPreInvoice?: (preInvoiceId: string) => void;
  onDismissError: () => void;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { quotation, po } = target;
  const busy = requestState === "loading";
  const existing = linkedInvoice(quotation);
  const problems = existing ? [] : quotationInvoiceProblems(quotation);
  const lines = invoicePreviewLines(quotation);
  const total = lines.reduce((sum, line) => sum + line.lineValue, 0);
  const label = po ? "PO invoice" : "invoice";

  return (
    <SidebarDialog
      open
      onClose={onClose}
      busy={busy}
      title={`Move to ${label}`}
      description={`${quotation.quotationNo} · ${quotation.customerDetails?.name || "Customer"}`}
      widthStorageKey="aquacrm:quotation-move-width"
      footer={
        <>
          <LiquidButton
            type="button"
            variant="soft"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </LiquidButton>
          <LiquidButton
            type="button"
            variant="primary"
            onClick={onConfirm}
            disabled={busy || problems.length > 0}
            requestState={busy ? "loading" : "idle"}
            loadingLabel="Creating..."
          >
            {existing ? "Mark as Sold" : `Create ${label}`}
          </LiquidButton>
        </>
      }
    >
      <div className="space-y-5">
        <SidebarRequestBanner
          state={requestState}
          message={requestError}
          title={`Couldn't move to ${label}`}
          onDismiss={onDismissError}
        />
        {preInvoiceId && onOpenPreInvoice && (
          <LiquidButton
            type="button"
            variant="soft"
            onClick={() => onOpenPreInvoice(preInvoiceId)}
          >
            <ClipboardList className="h-4 w-4" />
            Open the pre-invoice
          </LiquidButton>
        )}

        <p className="text-sm text-aqua-tx2">
          A new {label} is saved in Invoices (stock is updated and the customer
          gets it on WhatsApp, like any new invoice). The quotation stays as it
          is and is marked <strong>Sold</strong>.
        </p>

        {existing && (
          <LiquidPanel className="p-4 text-sm text-aqua-tx">
            Already moved to invoice{" "}
            <strong className="tabular-nums">{existing.invoiceNo || ""}</strong>
            . No new invoice will be created.
          </LiquidPanel>
        )}

        {problems.length > 0 && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
          >
            <p className="font-semibold">Fix the quotation first (Edit):</p>
            <ul className="mt-1 list-disc pl-5">
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          </div>
        )}

        {!existing && (
          <>
            <section aria-label="Invoice lines">
              <div className="aqua-table-card overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase text-aqua-tx3">
                      <th className="px-3 py-2 font-semibold">Item</th>
                      <th className="px-3 py-2 text-right font-semibold">
                        Qty
                      </th>
                      <th className="px-3 py-2 text-right font-semibold">
                        Line value
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line, index) => (
                      <tr key={index} className="border-t border-aqua-line">
                        <td className="px-3 py-2 text-aqua-tx">
                          {line.productName}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {line.productQuantity}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatCurrency(line.lineValue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-aqua-line font-bold text-aqua-tx">
                      <td className="px-3 py-2" colSpan={2}>
                        Invoice total
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatCurrency(total)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              {(normalizeNumber(quotation.discount) > 0 ||
                normalizeNumber(quotation.tax) > 0) && (
                <p className="mt-2 text-xs text-aqua-tx3">
                  The quotation&apos;s overall discount/tax is spread over the
                  lines so the invoice total matches the quotation.
                </p>
              )}
            </section>

            <div className="grid gap-3 sm:grid-cols-2">
              <LiquidDropdown
                label="Payment status"
                value={paidStatus}
                options={paidStatusOptions}
                onChange={onPaidStatusChange}
              />
              <LiquidDropdown
                label="Payment type"
                value={paymentType}
                options={paymentTypeOptions}
                onChange={onPaymentTypeChange}
              />
            </div>

            {(quotation.gst || po) && (
              <div className="flex flex-wrap gap-2">
                {quotation.gst && <LiquidBadge>GST</LiquidBadge>}
                {po && <LiquidBadge>PO</LiquidBadge>}
              </div>
            )}
          </>
        )}
      </div>
    </SidebarDialog>
  );
}
