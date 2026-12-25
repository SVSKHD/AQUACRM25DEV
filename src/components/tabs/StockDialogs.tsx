import { type ComponentType } from "react";
import StockFormDialog from "../modular/stock/stockFormDialog";
import DeletePrompt from "../modular/stock/stockDeleteDialog";
import StockStatusSendDialog from "../modular/stock/StockStatusSendDialog";
import type { StockStatusSendDialogProps } from "../modular/stock/useStockStatusSend";

import { type StockScreenState } from "./useStockScreen";

/**
 * The stock form, stock status send and delete dialogs, shared with the new
 * UI. `SendDialog` replaces the stock status dialog (same props); the new UI
 * passes its own.
 */
export function StockDialogs({
  s,
  SendDialog = StockStatusSendDialog,
}: {
  s: StockScreenState;
  SendDialog?: ComponentType<StockStatusSendDialogProps>;
}) {
  const {
    products,
    productOptions,
    dialogOpen,
    setDialogOpen,
    sendStatusOpen,
    setSendStatusOpen,
    sendingStockStatus,
    editingProduct,
    setEditingProduct,
    deleteTarget,
    setDeleteTarget,
    handleSave,
    handleSendStockStatus,
    handleDelete,
  } = s;

  return (
    <>
      <StockFormDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setEditingProduct(null);
        }}
        onSave={handleSave}
        initial={editingProduct}
        productOptions={productOptions}
      />

      <SendDialog
        open={sendStatusOpen}
        products={products}
        isSending={sendingStockStatus}
        onClose={() => setSendStatusOpen(false)}
        onSend={handleSendStockStatus}
      />

      <DeletePrompt
        open={Boolean(deleteTarget)}
        title={deleteTarget ? deleteTarget.name : ""}
        subtitle="Are you sure you want to delete this CRM stock entry? This will not change ecommerce product stock."
        onYes={handleDelete}
        onNo={() => setDeleteTarget(null)}
      />
    </>
  );
}
