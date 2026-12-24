import { useEffect, useMemo, useState } from "react";
import { productsService, stockService } from "../../services/apiService";
import { useToast } from "../Toast";

import { numberFormat } from "../../utils/intlCache";

export interface StockItem {
  id: string;
  productId: string;
  name: string;
  quantity: number;
  dpPrice: number;
  totalValue: number;
  lastUpdated: string;
  history?: { date: string; change: number; note: string }[];
  price?: number;
  source?: string;
}

export interface ProductOption {
  id: string;
  stockId?: string;
  name: string;
  price: number;
  stock: number;
  sku?: string | null;
  source?: "product" | "stock";
}

export const formatCurrency = (value: number) =>
  `₹${numberFormat("en-IN", { maximumFractionDigits: 2 }).format(Number(value || 0))}`;

export const normalizeId = (value: any): string => {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object")
    return value._id || value.id || value.$oid || "";
  return String(value);
};

export const extractList = (data: any) => {
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.stocks)) return data.stocks;
  return [];
};

export const extractProductList = (data: any) => {
  const candidates = [
    data?.data?.products,
    data?.data?.data,
    data?.data,
    data?.products,
    data?.items,
    data?.result,
    data,
  ];
  return candidates.find((item) => Array.isArray(item)) || [];
};

export const getStockQuantity = (item: any) => Number(item?.quantity ?? 0);

export const getDpPrice = (item: any) =>
  Number(
    item?.dpPrice ??
      item?.DPPrice ??
      item?.dealerPrice ??
      item?.distributorPrice ??
      item?.dp_price ??
      item?.price ??
      item?.mrp ??
      0,
  );

export const getProductName = (item: any) =>
  item?.productName ||
  item?.name ||
  item?.title ||
  item?.product_name ||
  item?.product?.title ||
  "Product";

export const mapStock = (item: any): StockItem => {
  const productId =
    normalizeId(item?.productId) ||
    normalizeId(item?.product?._id) ||
    normalizeId(item?.product?.id) ||
    normalizeId(item?.id) ||
    normalizeId(item?._id) ||
    item?.sku ||
    item?.code ||
    `stock-${Math.random().toString(36).slice(2, 8)}`;
  const id =
    normalizeId(item?.stockId) ||
    normalizeId(item?.id) ||
    normalizeId(item?._id) ||
    productId;
  const quantity = getStockQuantity(item);
  const dpPrice = getDpPrice(item);

  return {
    id,
    productId,
    name: getProductName(item),
    quantity,
    dpPrice,
    totalValue: quantity * dpPrice,
    lastUpdated: item?.lastUpdated || item?.updatedAt || item?.createdAt || "",
    history: item?.history || [],
    price: Number(item?.price || 0),
    source: item?.source,
  };
};

export const mapProductOption = (
  product: any,
  stockByProductId: Map<string, StockItem>,
  index: number,
): ProductOption | null => {
  const productId =
    normalizeId(product?._id) ||
    normalizeId(product?.id) ||
    normalizeId(product?.product_id) ||
    normalizeId(product?.productId) ||
    normalizeId(product?.sku) ||
    `product-${index}`;

  const name = getProductName(product);
  if (!productId || !name || name === "Product") return null;

  const existingStock = stockByProductId.get(productId);
  const dpPrice = getDpPrice(product) || existingStock?.dpPrice || 0;

  return {
    id: productId,
    stockId: existingStock?.id,
    name,
    price: dpPrice,
    stock: existingStock?.quantity ?? 0,
    sku:
      product?.sku ||
      product?.sku_code ||
      product?.skuCode ||
      product?.code ||
      null,
    source: "product",
  };
};

/**
 * CRM stock records, the product list for the form, saves, deletes and the
 * stock status send, shared by the classic StockTab and the new UI's
 * StockScreen.
 */
export function useStockScreen() {
  const { showToast } = useToast();
  const [products, setProducts] = useState<StockItem[]>([]);
  const [productOptions, setProductOptions] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sendStatusOpen, setSendStatusOpen] = useState(false);
  const [sendingStockStatus, setSendingStockStatus] = useState(false);
  const [editingProduct, setEditingProduct] = useState<StockItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StockItem | null>(null);

  const totals = useMemo(() => {
    const totalUnits = products.reduce(
      (sum, product) => sum + Number(product.quantity || 0),
      0,
    );
    const totalValue = products.reduce(
      (sum, product) =>
        sum + Number(product.quantity || 0) * Number(product.dpPrice || 0),
      0,
    );
    return { totalUnits, totalValue };
  }, [products]);

  const fetchStock = async () => {
    setLoading(true);
    try {
      const [stockResponse, productResponse] = await Promise.all([
        stockService.getAllStock(),
        productsService.getAll(),
      ]);

      if (stockResponse.error || !stockResponse.data) {
        throw stockResponse.error || new Error("Failed to load stock");
      }

      const stockList = extractList(stockResponse.data).map(mapStock);
      const stockByProductId = new Map(
        stockList.map((item) => [item.productId, item]),
      );
      setProducts(stockList);

      const rawProducts =
        productResponse.error || !productResponse.data
          ? []
          : extractProductList(productResponse.data);
      const allProductOptions = rawProducts
        .map((product: any, index: number) =>
          mapProductOption(product, stockByProductId, index),
        )
        .filter(Boolean) as ProductOption[];

      const stockOnlyOptions = stockList
        .filter(
          (stock) =>
            !allProductOptions.some(
              (product) => product.id === stock.productId,
            ),
        )
        .map((stock) => ({
          id: stock.productId,
          stockId: stock.id,
          name: stock.name,
          price: stock.dpPrice,
          stock: stock.quantity,
          source: "stock" as const,
        }));

      setProductOptions(
        [...allProductOptions, ...stockOnlyOptions].sort((a, b) =>
          a.name.localeCompare(b.name),
        ),
      );

      if (productResponse.error || !rawProducts.length) {
        showToast(
          "Loaded CRM stock. Complete product list could not be loaded, showing stocked products only.",
          "error",
        );
      }
    } catch {
      showToast("Failed to load stock", "error");
      setProducts([]);
      setProductOptions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStock();
  }, []);

  const openCreate = () => {
    setEditingProduct(null);
    setDialogOpen(true);
  };

  const openEdit = (product: StockItem) => {
    setEditingProduct(product);
    setDialogOpen(true);
  };

  const handleSave = async (form: any): Promise<boolean> => {
    const productId = form.productId || form.id;
    const quantity = Number(form.quantity || 0);
    const selectedOption = productOptions.find((item) => item.id === productId);
    const existingStockId =
      editingProduct?.id ||
      selectedOption?.stockId ||
      products.find((item) => item.productId === productId)?.id;
    const payload = { productId, quantity };

    try {
      if (!productId) {
        showToast(
          "Please select a product from the complete product list",
          "error",
        );
        return false;
      }

      if (editingProduct || existingStockId) {
        const response = await stockService.updateStock(
          existingStockId,
          payload,
        );
        if (response.error) {
          showToast(response.error, "error");
          return false;
        }
        showToast("CRM stock updated", "success");
      } else {
        const response = await stockService.addStock(payload);
        if (response.error) {
          showToast(response.error, "error");
          return false;
        }
        showToast("CRM stock added", "success");
      }

      setDialogOpen(false);
      setEditingProduct(null);
      await fetchStock();
      return true;
    } catch (error: any) {
      showToast(
        error instanceof Error
          ? error.message
          : String(error || "Failed to save CRM stock"),
        "error",
      );
      return false;
    }
  };

  const handleSendStockStatus = async (phone: string, message: string) => {
    const normalizedPhone = String(phone || "").replace(/\D/g, "");
    if (!normalizedPhone) {
      showToast("Please enter WhatsApp phone number", "error");
      return;
    }

    setSendingStockStatus(true);
    const response = await stockService.sendStockStatus(
      normalizedPhone,
      message,
    );
    setSendingStockStatus(false);

    if (response.error) {
      showToast(response.error, "error");
      return;
    }

    showToast("CRM stock status sent successfully", "success");
    setSendStatusOpen(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const { error } = await stockService.deleteStock(
        deleteTarget.id || deleteTarget.productId,
      );
      if (error) throw error;
      showToast("CRM stock deleted", "success");
      setDeleteTarget(null);
      fetchStock();
    } catch (error: any) {
      showToast(error?.message || "Failed to delete CRM stock", "error");
    }
  };

  return {
    showToast,
    products,
    setProducts,
    productOptions,
    setProductOptions,
    loading,
    setLoading,
    dialogOpen,
    setDialogOpen,
    sendStatusOpen,
    setSendStatusOpen,
    sendingStockStatus,
    setSendingStockStatus,
    editingProduct,
    setEditingProduct,
    deleteTarget,
    setDeleteTarget,
    totals,
    fetchStock,
    openCreate,
    openEdit,
    handleSave,
    handleSendStockStatus,
    handleDelete,
  };
}

export type StockScreenState = ReturnType<typeof useStockScreen>;
