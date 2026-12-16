import { AnimatePresence, motion } from "framer-motion";
import {
  formatCurrency,
  useStockStatusSend,
  type StockStatusSendDialogProps,
} from "./useStockStatusSend";
import { Clipboard, Send, X } from "lucide-react";
import {
  LiquidButton,
  LiquidIconButton,
  LiquidInput,
  LiquidPanel,
} from "../../ui/liquid";

export type { StockStatusProduct } from "./useStockStatusSend";

export default function StockStatusSendDialog({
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
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="aquacrm-dialog-overlay fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xl sm:p-6"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0, y: 18 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: 18 }}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="stock-status-send-title"
            className="w-full max-w-5xl"
          >
            <LiquidPanel className="aquacrm-dialog-surface flex max-h-[calc(100vh-2rem)] flex-col overflow-hidden rounded-[2rem] shadow-2xl sm:max-h-[calc(100vh-3rem)]">
              <div className="flex-shrink-0 border-b border-slate-200/60 bg-white/70 p-4 backdrop-blur-2xl dark:border-white/10 dark:bg-slate-950/80 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3
                      id="stock-status-send-title"
                      className="text-xl font-black text-neutral-950 dark:text-white sm:text-2xl"
                    >
                      Send CRM Stock Status
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-white/60">
                      Product list, CRM stock quantity, DP price, valuation and
                      total valuation.
                    </p>
                  </div>
                  <LiquidIconButton
                    type="button"
                    onClick={onClose}
                    aria-label="Close stock status dialog"
                  >
                    <X className="h-5 w-5" />
                  </LiquidIconButton>
                </div>
              </div>

              <div className="aquacrm-dialog-scroll custom-scrollbar min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-blue-500/20 bg-blue-500/10 p-4">
                    <p className="text-xs font-black uppercase tracking-wide text-blue-700 dark:text-blue-300">
                      Products
                    </p>
                    <p className="mt-2 text-2xl font-black text-neutral-950 dark:text-white">
                      {stockedProducts.length}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/10 p-4">
                    <p className="text-xs font-black uppercase tracking-wide text-cyan-700 dark:text-cyan-300">
                      Total Units
                    </p>
                    <p className="mt-2 text-2xl font-black text-neutral-950 dark:text-white">
                      {totals.units.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4">
                    <p className="text-xs font-black uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                      Total Valuation
                    </p>
                    <p className="mt-2 text-2xl font-black text-neutral-950 dark:text-white">
                      {formatCurrency(totals.value)}
                    </p>
                  </div>
                </div>

                <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10">
                  <div className="grid grid-cols-[1.4fr_.45fr_.75fr_.8fr] gap-2 bg-slate-100 px-4 py-3 text-xs font-black uppercase tracking-wide text-slate-600 dark:bg-white/5 dark:text-white/60">
                    <span>Product</span>
                    <span className="text-right">Qty</span>
                    <span className="text-right">DP Price</span>
                    <span className="text-right">Valuation</span>
                  </div>
                  <div className="max-h-72 divide-y divide-slate-200 overflow-y-auto dark:divide-white/10">
                    {stockedProducts.map((product) => {
                      const value =
                        Number(product.quantity || 0) *
                        Number(product.dpPrice || 0);
                      return (
                        <div
                          key={`${product.id}-${product.productId}`}
                          className="grid grid-cols-[1.4fr_.45fr_.75fr_.8fr] gap-2 px-4 py-3 text-sm"
                        >
                          <span className="min-w-0 truncate font-bold text-neutral-950 dark:text-white">
                            {product.name}
                          </span>
                          <span className="text-right text-slate-700 dark:text-white/70">
                            {product.quantity}
                          </span>
                          <span className="text-right text-slate-700 dark:text-white/70">
                            {formatCurrency(product.dpPrice)}
                          </span>
                          <span className="text-right font-black text-neutral-950 dark:text-white">
                            {formatCurrency(value)}
                          </span>
                        </div>
                      );
                    })}
                    {!stockedProducts.length && (
                      <div className="px-4 py-8 text-center text-sm text-slate-500 dark:text-white/60">
                        No CRM stock products available to send.
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-5 grid gap-4 lg:grid-cols-[320px_1fr]">
                  <div className="rounded-2xl border border-slate-200 bg-white/45 p-4 dark:border-white/10 dark:bg-white/5">
                    <LiquidInput
                      label="WhatsApp Number"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder="Enter phone number"
                    />
                    <p className="mt-2 text-xs text-slate-500 dark:text-white/45">
                      Sends stock status only. It will not change CRM stock or
                      ecommerce stock.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white/45 p-4 dark:border-white/10 dark:bg-white/5">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <p className="text-xs font-black uppercase tracking-wide text-slate-500 dark:text-white/50">
                        Message Preview
                      </p>
                      <LiquidButton
                        type="button"
                        onClick={copyMessage}
                        variant="soft"
                        className="px-2.5 py-1.5 text-xs"
                      >
                        <Clipboard className="h-3.5 w-3.5" />
                        {copied ? "Copied" : "Copy"}
                      </LiquidButton>
                    </div>
                    <pre className="custom-scrollbar max-h-48 whitespace-pre-wrap rounded-xl bg-slate-950 p-3 text-xs leading-relaxed text-white">
                      {message}
                    </pre>
                  </div>
                </div>
              </div>

              <div className="flex flex-shrink-0 flex-col gap-2 border-t border-slate-200/60 bg-white/75 p-4 backdrop-blur-2xl dark:border-white/10 dark:bg-slate-950/85 sm:flex-row sm:justify-end sm:p-6">
                <LiquidButton type="button" onClick={onClose} variant="soft">
                  Close
                </LiquidButton>
                <LiquidButton
                  type="button"
                  onClick={() => {
                    void sendDraft.clearDraft();
                    setPhone("");
                  }}
                  variant="danger"
                >
                  Clear draft
                </LiquidButton>
                <LiquidButton
                  type="button"
                  onClick={submitSend}
                  disabled={isSending || !stockedProducts.length}
                  variant="primary"
                >
                  <Send className="h-4 w-4" />
                  {isSending ? "Sending..." : "Send Stock Status"}
                </LiquidButton>
              </div>
            </LiquidPanel>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
