import { ShieldCheck, UserRound } from "lucide-react";
import { LiquidButton } from "../../components/ui/liquid";
import type { Invoice } from "../../components/modular/invoices/invoice.types";
import priceUtils from "../../utils/priceUtils";
import dateUtils from "../../utils/dateUtils";
import {
  DELIVERY_LABELS,
  PAID_LABELS,
  deliveryStatusOf,
  paidStatusOf,
} from "../../utils/invoiceStatus";
import NuiDialog, { NuiDialogSection, NuiFacts } from "../NuiDialog";

import { numberFormat } from "../../utils/intlCache";

interface InvoiceViewDialogProps {
  showModal: boolean;
  viewingInvoice: Invoice | null;
  setModal: (value: boolean) => void;
  onOpenAdmin: () => void;
  onOpenCustomer: () => void;
}

const formatAmount = (value: number) =>
  Number.isFinite(value)
    ? numberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
      }).format(value)
    : "₹0";

const PAID_TONE = { paid: "is-good", partial: "is-warn", unpaid: "is-bad" };

/**
 * The invoice view in the new UI's dialog: the same facts, figures and
 * actions as the classic AquaInvoiceViewDialog (same props), laid out as
 * label / value rows and a products table.
 */
export default function InvoiceViewDialog({
  showModal,
  viewingInvoice,
  setModal,
  onOpenAdmin,
  onOpenCustomer,
}: InvoiceViewDialogProps) {
  if (!viewingInvoice) return null;
  const invoice = viewingInvoice;
  const paid = paidStatusOf(invoice);
  const delivery = deliveryStatusOf(invoice);
  const deliveryTone =
    delivery === "delivered"
      ? "is-good"
      : delivery === "pending"
        ? ""
        : "is-warn";
  const deliveryTitle =
    [
      invoice.delivery_date ? dateUtils.formatDate(invoice.delivery_date) : "",
      invoice.delivered_by || "",
    ]
      .filter(Boolean)
      .join(" · ") || undefined;
  const opens = invoice.invoice_open_count;

  return (
    <NuiDialog
      open={showModal}
      onClose={() => setModal(false)}
      size="lg"
      title={invoice.invoice_no}
      subtitle={`Issued on ${dateUtils.formatDate(invoice.date)}`}
      meta={
        <>
          <span className={`ni-chip ${PAID_TONE[paid]}`}>
            {PAID_LABELS[paid]}
          </span>
          <span className={`ni-chip ${deliveryTone}`} title={deliveryTitle}>
            {DELIVERY_LABELS[delivery]}
          </span>
          {invoice.gst && <span className="ni-chip is-info">GST</span>}
        </>
      }
      footer={
        <>
          <LiquidButton
            type="button"
            variant="ghost"
            onClick={() => setModal(false)}
          >
            Close
          </LiquidButton>
          <LiquidButton type="button" variant="soft" onClick={onOpenCustomer}>
            <UserRound className="h-4 w-4" aria-hidden="true" /> Customer view
          </LiquidButton>
          <LiquidButton type="button" variant="primary" onClick={onOpenAdmin}>
            <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Admin view
          </LiquidButton>
        </>
      }
    >
      <div className="nui-dlg-status">
        <div>
          <span className="nui-dlg-status-label">Customer opened</span>
          <span className={opens > 0 ? "is-good" : undefined}>
            {opens > 0
              ? `Yes · ${opens} time${opens === 1 ? "" : "s"}`
              : "Not opened"}
          </span>
          {invoice.invoice_last_opened_at && (
            <span className="nui-dlg-status-note">
              Last opened {dateUtils.formatDate(invoice.invoice_last_opened_at)}
            </span>
          )}
        </div>
        <div>
          <span className="nui-dlg-status-label">Invoice enrichment</span>
          <span
            className={invoice.invoice_login_linked ? "is-good" : "is-warn"}
          >
            {invoice.invoice_login_linked ? "Enriched" : "Pending enrichment"}
          </span>
          <span className="nui-dlg-status-note">
            {invoice.invoice_login_linked
              ? "Linked to a verified customer account"
              : String(invoice.customer_phone).startsWith("+")
                ? "Daily reminders go to Indian numbers only"
                : "Daily reminders will continue until linked"}
          </span>
        </div>
      </div>

      <NuiDialogSection title="Customer">
        <NuiFacts
          items={[
            { label: "Name", value: invoice.customer_name },
            { label: "Phone", value: invoice.customer_phone },
            { label: "Email", value: invoice.customer_email || "N/A" },
            { label: "Address", value: invoice.customer_address },
          ]}
        />
      </NuiDialogSection>

      {invoice.gst && (
        <NuiDialogSection title="GST details">
          <NuiFacts
            items={[
              { label: "GST name", value: invoice.gst_name || "N/A" },
              {
                label: "GST number",
                value: (
                  <span className="nui-dlg-upper">
                    {invoice.gst_no || "N/A"}
                  </span>
                ),
              },
              { label: "GST phone", value: invoice.gst_phone || "N/A" },
              { label: "GST email", value: invoice.gst_email || "N/A" },
              {
                label: "GST address",
                value: invoice.gst_address || "N/A",
                wide: true,
              },
            ]}
          />
        </NuiDialogSection>
      )}

      <NuiDialogSection title={`Products (${invoice.products.length})`}>
        <div className="nui-dlg-table-wrap">
          <table className="nui-dlg-table">
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col" className="is-num">
                  Qty
                </th>
                <th scope="col" className="is-num">
                  Item total
                </th>
              </tr>
            </thead>
            <tbody>
              {invoice.products.map((product, index) => (
                <tr key={index}>
                  <td>
                    <span className="nui-dlg-strong">
                      {product.productName}
                    </span>
                    {product.productSerialNo && (
                      <span className="nui-dlg-muted">
                        SN: {product.productSerialNo}
                      </span>
                    )}
                  </td>
                  <td className="is-num">{product.productQuantity}</td>
                  {/* productPrice is the line value (PR #89), not a unit price. */}
                  <td className="is-num">
                    <span className="nui-dlg-strong">
                      {formatAmount(product.productPrice)}
                    </span>
                    <span className="nui-dlg-muted">
                      Base{" "}
                      {formatAmount(
                        priceUtils.getBasePrice(product.productPrice),
                      )}{" "}
                      · GST{" "}
                      {formatAmount(
                        priceUtils.getGSTValue(product.productPrice),
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={2}>
                  Grand total (INR)
                </th>
                <td className="is-num nui-dlg-total">
                  {formatAmount(Number(invoice.total_amount) || 0)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </NuiDialogSection>

      <NuiDialogSection title="Payment">
        <NuiFacts
          items={[
            {
              label: "Payment method",
              value: (
                <span className="nui-dlg-cap">
                  {invoice.payment_type || "N/A"}
                </span>
              ),
            },
            { label: "Reference", value: invoice.id.slice(-8).toUpperCase() },
          ]}
        />
      </NuiDialogSection>
    </NuiDialog>
  );
}
