import { AnimatePresence } from "framer-motion";
import {
  ExternalLink,
  FileText,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  User,
} from "lucide-react";
import ResizableFloatingSidebar from "../ui/ResizableFloatingSidebar";
import {
  LiquidButton,
  LiquidDropdown,
  LiquidPanel,
  SidebarRequestBanner,
  type RequestState,
} from "../ui/liquid";
import {
  type CRMOrder,
  type CRMOrderPayload,
} from "../../services/crmOrdersService";
import { normalizeInvoiceLink } from "../../utils/invoiceBulkExports";
import {
  labelize,
  orderStatusOptions,
  formatCurrency,
  formatDate,
  type OrdersScreen,
} from "./useOrdersScreen";

/** Drawers shared by the classic tab and the new UI. */
export function OrderDialogs({ s }: { s: OrdersScreen }) {
  const {
    creatingInvoiceId,
    handleCreateInvoice,
    handleQuickStatusUpdate,
    handleSendStatusWhatsApp,
    sendingWhatsAppId,
    setStatusFeedback,
    setViewingOrder,
    statusFeedback,
    updatingStatusId,
    viewingOrder,
  } = s;
  return (
    <>
      <AnimatePresence>
        {viewingOrder && (
          <OrderDetailsModal
            order={viewingOrder}
            onClose={() => setViewingOrder(null)}
            onCreateInvoice={handleCreateInvoice}
            creatingInvoiceId={creatingInvoiceId}
            onSendStatusWhatsApp={handleSendStatusWhatsApp}
            sendingWhatsAppId={sendingWhatsAppId}
            onStatusChange={handleQuickStatusUpdate}
            updatingStatusId={updatingStatusId}
            statusFeedback={statusFeedback}
            onDismissFeedback={() => setStatusFeedback(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}

function ProductRows({
  products,
  compact = false,
}: {
  products: CRMOrder["products"];
  compact?: boolean;
}) {
  const visibleProducts = compact ? products.slice(0, 3) : products;

  return (
    <LiquidPanel className="mt-4 overflow-hidden">
      <div className="grid grid-cols-12 gap-2 px-4 py-2 text-xs font-bold uppercase text-slate-500 dark:text-white/50">
        <span className="col-span-6">Product</span>
        <span className="col-span-2 text-right">Qty</span>
        <span className="col-span-2 text-right">Rate</span>
        <span className="col-span-2 text-right">Total</span>
      </div>
      {visibleProducts.map((product, index) => (
        <div
          key={`${product.productId || product.productName}-${index}`}
          className="grid grid-cols-12 gap-2 border-t border-slate-200/70 px-4 py-2 text-sm text-black dark:border-white/10 dark:text-white"
        >
          <span className="col-span-6 flex min-w-0 items-center gap-2">
            <span className="truncate">{product.productName}</span>
            {product.productLink && (
              <a
                href={product.productLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center text-blue-600 hover:underline dark:text-cyan-300"
                title="Open product page"
              >
                <Link2 className="h-3.5 w-3.5" />
              </a>
            )}
          </span>
          <span className="col-span-2 text-right">{product.quantity}</span>
          <span className="col-span-2 text-right">
            {formatCurrency(product.unitPrice)}
          </span>
          <span className="col-span-2 text-right font-semibold">
            {formatCurrency(
              product.totalPrice || product.quantity * product.unitPrice,
            )}
          </span>
        </div>
      ))}
      {compact && products.length > 3 && (
        <div className="border-t border-slate-200/70 px-4 py-2 text-xs text-slate-500 dark:border-white/10 dark:text-white/50">
          +{products.length - 3} more products
        </div>
      )}
    </LiquidPanel>
  );
}

function OrderDetailsModal({
  order,
  onClose,
  onCreateInvoice,
  creatingInvoiceId,
  onSendStatusWhatsApp,
  sendingWhatsAppId,
  onStatusChange,
  updatingStatusId,
  statusFeedback,
  onDismissFeedback,
}: {
  order: CRMOrder;
  onClose: () => void;
  onCreateInvoice: (order: CRMOrder) => void;
  creatingInvoiceId: string | null;
  onSendStatusWhatsApp: (order: CRMOrder) => void;
  sendingWhatsAppId: string | null;
  onStatusChange: (
    order: CRMOrder,
    status: NonNullable<CRMOrderPayload["orderStatus"]>,
  ) => void;
  updatingStatusId: string | null;
  statusFeedback: { state: RequestState; message: string } | null;
  onDismissFeedback: () => void;
}) {
  const invoiceReady = Boolean(
    order.invoiceId || order.invoiceCreated || order.invoiceUrl,
  );

  return (
    <ResizableFloatingSidebar
      open
      onClose={onClose}
      title={order.orderNumber}
      subtitle={`${order.customer.name || "Customer"} · ${order.customer.phone || "No phone"}`}
      widthStorageKey="aquacrm:order-details-width"
      initialWidth={680}
      minWidth={480}
      maxWidth={1080}
      footer={
        <div className="flex flex-col gap-3 sm:flex-row">
          {invoiceReady ? (
            <a
              href={normalizeInvoiceLink(order.invoiceId, order.invoiceUrl)}
              target="_blank"
              rel="noreferrer"
              className="liquid-button liquid-button-primary flex-1"
            >
              <ExternalLink className="h-4 w-4" />
              Open Created Invoice
            </a>
          ) : (
            <LiquidButton
              onClick={() => onCreateInvoice(order)}
              disabled={creatingInvoiceId === order._id}
              variant="primary"
              className="flex-1"
            >
              <FileText className="h-4 w-4" />
              {creatingInvoiceId === order._id
                ? "Creating Invoice..."
                : "Create Invoice From Order"}
            </LiquidButton>
          )}
          <LiquidButton
            onClick={() => onSendStatusWhatsApp(order)}
            disabled={sendingWhatsAppId === order._id || !order.customer?.phone}
            variant="soft"
            className="flex-1"
          >
            <MessageCircle className="h-4 w-4" />
            {sendingWhatsAppId === order._id ? "Sending..." : "Send WhatsApp"}
          </LiquidButton>
          <LiquidButton
            onClick={onClose}
            variant="soft"
            className="flex-1 sm:flex-none"
          >
            Close
          </LiquidButton>
        </div>
      }
    >
      {statusFeedback && (
        <SidebarRequestBanner
          state={statusFeedback.state}
          message={statusFeedback.message}
          onDismiss={onDismissFeedback}
        />
      )}
      <div className="mb-4 rounded-2xl border border-white/10 bg-white/5 p-4">
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-white/60">
          Fulfillment status
        </label>
        <LiquidDropdown
          value={order.orderStatus || "processing"}
          options={orderStatusOptions}
          disabled={updatingStatusId !== null}
          onChange={(status) =>
            onStatusChange(
              order,
              status as NonNullable<CRMOrderPayload["orderStatus"]>,
            )
          }
          ariaLabel="Change order fulfillment status"
        />
        <p className="mt-2 text-xs text-white/50">
          {updatingStatusId === order._id
            ? "Saving order status…"
            : "Changes are saved immediately and shown in the order list."}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          <LiquidPanel className="p-4">
            <h4 className="mb-3 text-sm font-black uppercase tracking-wider text-white/45">
              Customer Details
            </h4>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <InfoCard
                icon={User}
                label="Name"
                value={order.customer.name || "—"}
              />
              <InfoCard
                icon={Phone}
                label="Phone"
                value={order.customer.phone || "—"}
              />
              <InfoCard
                icon={Mail}
                label="Email"
                value={order.customer.email || "—"}
              />
              <InfoCard
                icon={MapPin}
                label="City / Pincode"
                value={`${order.customer.city || "—"} ${order.customer.pincode || ""}`}
              />
            </div>
            <div className="mt-3">
              <InfoCard
                icon={MapPin}
                label="Address"
                value={order.customer.address || "—"}
              />
            </div>
          </LiquidPanel>

          <LiquidPanel className="p-4">
            <h4 className="mb-3 text-sm font-black uppercase tracking-wider text-white/45">
              Ordered Products
            </h4>
            <ProductRows products={order.products} />
          </LiquidPanel>
        </div>

        <div className="space-y-4">
          <LiquidPanel className="p-4">
            <h4 className="mb-3 text-sm font-black uppercase tracking-wider text-white/45">
              Order Summary
            </h4>
            <div className="space-y-3">
              <Detail label="Order Date" value={formatDate(order.orderDate)} />
              <Detail
                label="Delivery Date"
                value={formatDate(order.deliveryDate)}
              />
              <Detail
                label="Order Status"
                value={labelize(order.orderStatus)}
              />
              <Detail
                label="Payment Status"
                value={labelize(order.paymentStatus)}
              />
            </div>
          </LiquidPanel>

          <LiquidPanel className="p-4">
            <div className="space-y-2">
              <SummaryRow
                label="Subtotal"
                value={formatCurrency(order.subtotal)}
              />
              <SummaryRow
                label="Discount"
                value={formatCurrency(order.discount)}
              />
              <SummaryRow
                label="Delivery"
                value={formatCurrency(order.deliveryCharge)}
              />
              <div className="border-t border-white/10 pt-3">
                <SummaryRow
                  label="Grand Total"
                  value={formatCurrency(order.grandTotal)}
                  strong
                />
              </div>
            </div>
          </LiquidPanel>
        </div>
      </div>
    </ResizableFloatingSidebar>
  );
}

function InfoCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white/45 p-3 dark:border-white/10 dark:bg-white/[0.04]">
      <div className="mb-1 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-500 dark:text-white/50">
        <Icon className="h-3.5 w-3.5 text-blue-500" />
        {label}
      </div>
      <p className="break-words text-sm font-semibold text-neutral-950 dark:text-white">
        {value || "—"}
      </p>
    </div>
  );
}

function SummaryRow({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span
        className={`text-sm ${strong ? "font-black text-neutral-950 dark:text-white" : "font-semibold text-slate-500 dark:text-white/60"}`}
      >
        {label}
      </span>
      <span
        className={`text-right ${strong ? "text-2xl font-black text-emerald-600 dark:text-emerald-300" : "font-bold text-neutral-950 dark:text-white"}`}
      >
        {value}
      </span>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
      <p className="mb-1 text-xs font-bold uppercase text-slate-500 dark:text-white/50">
        {label}
      </p>
      <p className="font-semibold text-black dark:text-white">{value || "—"}</p>
    </div>
  );
}
