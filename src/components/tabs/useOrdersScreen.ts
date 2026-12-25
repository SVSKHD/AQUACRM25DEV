import { useEffect, useMemo, useState } from "react";
import { extractArrayPayload } from "../../utils/apiPayload";
import { useToast } from "../Toast";
import { type RequestState } from "../ui/liquid";
import {
  crmOrdersService,
  type CRMOrder,
  type CRMOrderPayload,
} from "../../services/crmOrdersService";
import { normalizeInvoiceLink } from "../../utils/invoiceBulkExports";

import { inr } from "../../utils/intlCache";

// Shared by the classic tab and the new UI screen.

export type OrdersView = "today" | "tomorrow" | "all" | "date";

export const localIso = (date: Date) => {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
export const todayIso = () => localIso(new Date());

export const orderStatuses: NonNullable<CRMOrderPayload["orderStatus"]>[] = [
  "new",
  "pending",
  "confirmed",
  "processing",
  "packed",
  "shipped",
  "out_for_delivery",
  "completed",
  "delivered",
  "cancelled",
];

export const paymentStatuses: NonNullable<CRMOrderPayload["paymentStatus"]>[] =
  ["pending", "processing", "partial", "paid", "refunded", "failed"];

export function labelize(value?: string) {
  return (value || "")
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export const statusOptions = [
  { label: "All Status", value: "" },
  ...orderStatuses.map((status) => ({
    label: labelize(status),
    value: status,
  })),
];

export const paymentOptions = [
  { label: "All Payments", value: "" },
  ...paymentStatuses.map((status) => ({
    label: labelize(status),
    value: status,
  })),
];

export const orderStatusOptions = orderStatuses.map((status) => ({
  label: labelize(status),
  value: status,
}));

export function formatCurrency(value?: number) {
  return `₹${inr(Number(value || 0))}`;
}

export function formatDate(value?: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function useOrdersScreen() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<CRMOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState<OrdersView>("today");
  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [creatingInvoiceId, setCreatingInvoiceId] = useState<string | null>(
    null,
  );
  const [sendingWhatsAppId, setSendingWhatsAppId] = useState<string | null>(
    null,
  );
  const [viewingOrder, setViewingOrder] = useState<CRMOrder | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<{
    state: RequestState;
    message: string;
  } | null>(null);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const params = {
        search,
        orderStatus: statusFilter,
        paymentStatus: paymentFilter,
        limit: 100,
      };

      const response =
        view === "today"
          ? await crmOrdersService.getToday(params)
          : view === "tomorrow"
            ? await crmOrdersService.getTomorrow(params)
            : view === "date"
              ? await crmOrdersService.getAll({ ...params, date: selectedDate })
              : await crmOrdersService.getAll(params);

      if (response.error) throw new Error(response.error);
      setOrders(extractArrayPayload<CRMOrder>(response.data));
    } catch (error) {
      console.error("Failed to fetch CRM orders", error);
      showToast("Failed to fetch CRM orders", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, selectedDate, statusFilter, paymentFilter]);

  const totals = useMemo(() => {
    return orders.reduce(
      (acc, order) => {
        acc.value += Number(order.grandTotal || 0);
        acc.pending += order.paymentStatus === "pending" ? 1 : 0;
        acc.invoiced += order.invoiceCreated || order.invoiceId ? 1 : 0;
        acc.delivered +=
          order.orderStatus === "delivered" || order.orderStatus === "completed"
            ? 1
            : 0;
        return acc;
      },
      { value: 0, pending: 0, delivered: 0, invoiced: 0 },
    );
  }, [orders]);

  const handleCopyOrderNumber = async (orderNumber: string) => {
    try {
      await navigator.clipboard.writeText(orderNumber);
      showToast("Order ID copied", "success");
    } catch (error) {
      console.error("Failed to copy order ID", error);
      showToast("Failed to copy order ID", "error");
    }
  };

  const handleSendStatusWhatsApp = async (order: CRMOrder) => {
    if (!order.customer?.phone) {
      showToast("Customer phone number is missing", "error");
      return;
    }

    setSendingWhatsAppId(order._id);
    try {
      const response = await crmOrdersService.sendStatusWhatsApp(order);
      if (response.error) throw new Error(response.error);
      showToast("WhatsApp status sent to customer", "success");
    } catch (error) {
      console.error("Failed to send WhatsApp status", error);
      showToast("Failed to send WhatsApp status", "error");
    } finally {
      setSendingWhatsAppId(null);
    }
  };

  const handleQuickStatusUpdate = async (
    order: CRMOrder,
    orderStatus: NonNullable<CRMOrderPayload["orderStatus"]>,
  ) => {
    if (updatingStatusId || order.orderStatus === orderStatus) return;
    setUpdatingStatusId(order._id);
    setStatusFeedback(null);
    try {
      const response = await crmOrdersService.updateStatus(order._id, {
        orderStatus,
        paymentStatus: order.paymentStatus,
      });
      if (response.error) throw new Error(response.error);
      setStatusFeedback({
        state: "success",
        message: `Order ${order.orderNumber} updated to ${labelize(orderStatus)}.`,
      });
      setOrders((previous) =>
        previous.map((item) =>
          item._id === order._id ? { ...item, orderStatus } : item,
        ),
      );
      setViewingOrder((current) =>
        current?._id === order._id ? { ...current, orderStatus } : current,
      );
      showToast("Order status updated", "success");
    } catch (error) {
      console.error("Failed to update order status", error);
      const message =
        error instanceof Error
          ? error.message
          : "Could not update order status. Please retry.";
      setStatusFeedback({ state: "error", message });
      showToast(message, "error");
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleCreateInvoice = async (order: CRMOrder) => {
    if (order.invoiceUrl) {
      window.open(
        normalizeInvoiceLink(order.invoiceId, order.invoiceUrl),
        "_blank",
        "noopener,noreferrer",
      );
      return;
    }

    setCreatingInvoiceId(order._id);
    try {
      const response = await crmOrdersService.createInvoice(order._id);
      if (response.error) throw new Error(response.error);
      const invoiceUrl = normalizeInvoiceLink(
        response.data?.invoiceId,
        response.data?.invoiceUrl,
      );
      showToast(
        response.data?.alreadyCreated
          ? "Invoice already created for this order"
          : "Invoice created successfully",
        "success",
      );
      await fetchOrders();
      if (invoiceUrl) window.open(invoiceUrl, "_blank", "noopener,noreferrer");
    } catch (error) {
      console.error("Failed to create invoice from order", error);
      showToast("Failed to create invoice from order", "error");
    } finally {
      setCreatingInvoiceId(null);
    }
  };

  return {
    creatingInvoiceId,
    fetchOrders,
    handleCopyOrderNumber,
    handleCreateInvoice,
    handleQuickStatusUpdate,
    handleSendStatusWhatsApp,
    loading,
    orders,
    paymentFilter,
    search,
    selectedDate,
    sendingWhatsAppId,
    setCreatingInvoiceId,
    setLoading,
    setOrders,
    setPaymentFilter,
    setSearch,
    setSelectedDate,
    setSendingWhatsAppId,
    setStatusFeedback,
    setStatusFilter,
    setUpdatingStatusId,
    setView,
    setViewingOrder,
    showToast,
    statusFeedback,
    statusFilter,
    totals,
    updatingStatusId,
    view,
    viewingOrder,
  };
}

export type OrdersScreen = ReturnType<typeof useOrdersScreen>;
