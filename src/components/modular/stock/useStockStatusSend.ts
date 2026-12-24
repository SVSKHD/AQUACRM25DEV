import { useMemo, useState } from "react";
import { usePersistentFormDraft } from "../../../hooks/usePersistentFormDraft";

import { numberFormat } from "../../../utils/intlCache";

export interface StockStatusProduct {
  id: string;
  productId: string;
  name: string;
  quantity: number;
  dpPrice: number;
  totalValue?: number;
}

export interface StockStatusSendDialogProps {
  open: boolean;
  products: StockStatusProduct[];
  onClose: () => void;
  onSend: (phone: string, message: string) => Promise<void>;
  isSending?: boolean;
}

export const formatCurrency = (value: number) =>
  `₹${numberFormat("en-IN", { maximumFractionDigits: 2 }).format(Number(value || 0))}`;

export const buildStockStatusMessage = (products: StockStatusProduct[]) => {
  const stockedProducts = products.filter(
    (product) => Number(product.quantity || 0) > 0,
  );
  const totalUnits = stockedProducts.reduce(
    (sum, product) => sum + Number(product.quantity || 0),
    0,
  );
  const totalValue = stockedProducts.reduce(
    (sum, product) =>
      sum + Number(product.quantity || 0) * Number(product.dpPrice || 0),
    0,
  );
  const today = new Date().toLocaleDateString("en-IN");

  const productLines = stockedProducts
    .map((product, index) => {
      const valuation =
        Number(product.quantity || 0) * Number(product.dpPrice || 0);
      return `${index + 1}. ${product.name}\n   Qty: ${product.quantity}\n   DP: ${formatCurrency(product.dpPrice)}\n   Value: ${formatCurrency(valuation)}`;
    })
    .join("\n\n");

  return `*Aquakart CRM Stock Status*\nDate: ${today}\n\n${productLines || "No CRM stock available."}\n\n*Total Units:* ${totalUnits}\n*Total Valuation:* ${formatCurrency(totalValue)}\n\nNote: This is CRM stock status only. Ecommerce product stock is separate.`;
};

/**
 * Phone draft, totals, message and copy/send for the stock status dialog,
 * shared by the classic StockStatusSendDialog and the new UI's dialog.
 */
export function useStockStatusSend({
  open,
  products,
  onSend,
}: Pick<StockStatusSendDialogProps, "open" | "products" | "onSend">) {
  const [phone, setPhone] = useState("");
  const [copied, setCopied] = useState(false);
  const sendDraft = usePersistentFormDraft({
    key: "stock:send-status",
    value: { phone },
    onRestore: (draft) => setPhone(draft.phone || ""),
    enabled: open,
  });

  const stockedProducts = useMemo(
    () => products.filter((product) => Number(product.quantity || 0) > 0),
    [products],
  );

  const totals = useMemo(
    () => ({
      units: stockedProducts.reduce(
        (sum, product) => sum + Number(product.quantity || 0),
        0,
      ),
      value: stockedProducts.reduce(
        (sum, product) =>
          sum + Number(product.quantity || 0) * Number(product.dpPrice || 0),
        0,
      ),
    }),
    [stockedProducts],
  );

  const message = useMemo(() => buildStockStatusMessage(products), [products]);

  const copyMessage = async () => {
    await navigator.clipboard.writeText(message);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const submitSend = async () => {
    await onSend(phone, message);
  };

  return {
    phone,
    setPhone,
    copied,
    sendDraft,
    stockedProducts,
    totals,
    message,
    copyMessage,
    submitSend,
  };
}
