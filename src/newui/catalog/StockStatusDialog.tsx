import { Clipboard, Send } from "lucide-react";
import { LiquidButton, LiquidInput } from "../../components/ui/liquid";
import {
  formatCurrency,
  useStockStatusSend,
  type StockStatusSendDialogProps,
} from "../../components/modular/stock/useStockStatusSend";
import NuiDialog, { NuiDialogSection } from "../NuiDialog";

import { inr } from "../../utils/intlCache";

/**
 * Send CRM stock status in the new UI's dialog. Same props, phone draft,
 * message, copy and send as the classic StockStatusSendDialog
 * (useStockStatusSend).
 */
export default function StockStatusDialog({
  open,
  products,
  onClose,
  onSend,
  isSending = false,
}: StockStatusSendDialogProps) {
  const {
    phone,
    setPhone,
    copied,
    sendDraft,
    stockedProducts,
    totals,
    message,
    copyMessage,
    submitSend,
  } = useStockStatusSend({ open, products, onSend });

  return (
    <NuiDialog
      open={open}
      onClose={onClose}
      size="lg"
      title="Send stock status"
      subtitle="Product list, CRM stock quantity, DP price, valuation and total valuation."
      closeLabel="Close stock status dialog"
      footer={
        <>
          <LiquidButton
            type="button"
            variant="ghost"
            onClick={() => {
              void sendDraft.clearDraft();
              setPhone("");
            }}
          >
            Clear draft
          </LiquidButton>
          <LiquidButton type="button" variant="soft" onClick={onClose}>
            Close
          </LiquidButton>
          <LiquidButton
            type="button"
            variant="primary"
            onClick={submitSend}
            disabled={isSending || !stockedProducts.length}
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {isSending ? "Sending…" : "Send stock status"}
          </LiquidButton>
        </>
      }
    >
      <div className="nui-dlg-stats">
        <div>
          <span>Products</span>
          <strong>{stockedProducts.length}</strong>
        </div>
        <div>
          <span>Units</span>
          <strong>{inr(totals.units)}</strong>
        </div>
        <div>
          <span>Total valuation</span>
          <strong>{formatCurrency(totals.value)}</strong>
        </div>
      </div>

      <NuiDialogSection title="Products in stock">
        {stockedProducts.length ? (
          <div className="nui-dlg-table-wrap is-scroll">
            <table className="nui-dlg-table">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col" className="is-num">
                    Qty
                  </th>
                  <th scope="col" className="is-num">
                    DP price
                  </th>
                  <th scope="col" className="is-num">
                    Valuation
                  </th>
                </tr>
              </thead>
              <tbody>
                {stockedProducts.map((product) => (
                  <tr key={`${product.id}-${product.productId}`}>
                    <td className="nui-dlg-strong">{product.name}</td>
                    <td className="is-num">{product.quantity}</td>
                    <td className="is-num">
                      {formatCurrency(product.dpPrice)}
                    </td>
                    <td className="is-num nui-dlg-strong">
                      {formatCurrency(
                        Number(product.quantity || 0) *
                          Number(product.dpPrice || 0),
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="nui-dlg-empty">
            No CRM stock products available to send.
          </p>
        )}
      </NuiDialogSection>

      <div className="nui-dlg-split">
        <NuiDialogSection title="Send to">
          <LiquidInput
            label="WhatsApp number"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="Enter phone number"
            inputMode="tel"
          />
          <p className="nui-dlg-note">
            Sends stock status only. It will not change CRM stock or ecommerce
            stock.
          </p>
        </NuiDialogSection>
        <NuiDialogSection
          title="Message preview"
          aside={
            <button
              type="button"
              className="nui-dlg-link"
              onClick={copyMessage}
            >
              <Clipboard aria-hidden="true" />
              {copied ? "Copied" : "Copy"}
            </button>
          }
        >
          <pre className="nui-dlg-pre">{message}</pre>
        </NuiDialogSection>
      </div>
    </NuiDialog>
  );
}
