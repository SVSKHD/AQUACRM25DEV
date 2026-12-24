import { useEffect, useRef } from "react";
import useCardMotion from "../../components/ui/useCardMotion";
import {
  ChevronDown,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  MessageCircle,
  RefreshCw,
  Search,
  ShoppingCart,
  X,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import { OrderDialogs } from "../../components/tabs/OrderDialogs";
import {
  formatCurrency,
  formatDate,
  labelize,
  orderStatusOptions,
  paymentOptions,
  statusOptions,
  useOrdersScreen,
  type OrdersView,
} from "../../components/tabs/useOrdersScreen";
import type {
  CRMOrder,
  CRMOrderPayload,
} from "../../services/crmOrdersService";
import { normalizeInvoiceLink } from "../../utils/invoiceBulkExports";
import CatalogViewSwitch from "../catalog/CatalogViewSwitch";
import { useCatalogView } from "../catalog/useCatalogView";
import "../billing/invoicesScreen.css";
import "../catalog/catalogScreens.css";
import "./salesScreens.css";
import { inr } from "../../utils/intlCache";

const VIEWS: { value: OrdersView; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "all", label: "All" },
  { value: "date", label: "Date wise" },
];

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const orderTone = (status?: string) => {
  if (status === "delivered" || status === "completed") return "is-good";
  if (status === "cancelled") return "is-bad";
  if (status === "pending" || status === "new") return "is-warn";
  return "is-info";
};

const paymentTone = (status?: string) => {
  if (status === "paid") return "is-good";
  if (status === "failed") return "is-bad";
  if (status === "pending" || status === "partial") return "is-warn";
  return "";
};

type OrderStatus = NonNullable<CRMOrderPayload["orderStatus"]>;

/**
 * Sales → Orders in the new UI. Loading, status changes, invoices, WhatsApp
 * and the details drawer come from useOrdersScreen / OrderDialogs (shared
 * with the classic OrdersTab).
 */
export default function OrdersScreen() {
  const s = useOrdersScreen();
  const {
    orders,
    loading,
    view,
    setView,
    selectedDate,
    setSelectedDate,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    paymentFilter,
    setPaymentFilter,
    fetchOrders,
    totals,
    statusFeedback,
    setStatusFeedback,
    creatingInvoiceId,
    sendingWhatsAppId,
    updatingStatusId,
    viewingOrder,
    setViewingOrder,
    handleCopyOrderNumber,
    handleCreateInvoice,
    handleQuickStatusUpdate,
    handleSendStatusWhatsApp,
  } = s;

  const searchRef = useRef<HTMLInputElement>(null);
  // Cards settle in, and glide when search or filters change (useCardMotion).
  const gridRef = useRef<HTMLUListElement>(null);
  useCardMotion(gridRef);
  const [layout, chooseLayout] = useCatalogView("aquacrm:orders-view", "grid");

  const controlsFor = (order: CRMOrder) => (
    <OrderControls
      order={order}
      creating={creatingInvoiceId === order._id}
      sending={sendingWhatsAppId === order._id}
      statusLocked={updatingStatusId !== null}
      onView={() => setViewingOrder(order)}
      onStatusChange={(status) => void handleQuickStatusUpdate(order, status)}
      onCreateInvoice={() => void handleCreateInvoice(order)}
      onWhatsApp={() => void handleSendStatusWhatsApp(order)}
    />
  );

  const columns: AquaTableColumn<CRMOrder>[] = [
    {
      key: "orderNumber",
      header: "Order",
      wrap: true,
      render: (order) => (
        <button
          type="button"
          className="no-number"
          onClick={(event) => {
            event.stopPropagation();
            void handleCopyOrderNumber(order.orderNumber);
          }}
          title="Copy order ID"
          aria-label={`Copy order ID ${order.orderNumber}`}
        >
          <Copy aria-hidden="true" />
          <span className="ni-mono">{order.orderNumber}</span>
        </button>
      ),
      sortValue: (order) => order.orderNumber || "",
    },
    {
      key: "customer",
      header: "Customer",
      wrap: true,
      render: (order) => (
        <span className="ni-cell-stack">
          <strong>{order.customer?.name || "—"}</strong>
          {order.customer?.phone && (
            <span className="ni-muted">{order.customer.phone}</span>
          )}
        </span>
      ),
      sortValue: (order) => (order.customer?.name || "").toLowerCase(),
    },
    {
      key: "products",
      header: "Products",
      wrap: true,
      render: (order) => {
        const names = order.products.map((product) => product.productName);
        const quantity = order.products.reduce(
          (sum, product) => sum + Number(product.quantity || 0),
          0,
        );
        return (
          <span className="ni-cell-stack" title={names.join(", ")}>
            <span>
              {names.slice(0, 2).join(", ") || "No products"}
              {names.length > 2 ? ` +${names.length - 2} more` : ""}
            </span>
            <span className="ni-muted">
              {quantity} qty · {order.products.length} item(s)
            </span>
          </span>
        );
      },
    },
    {
      key: "orderDate",
      header: "Ordered",
      render: (order) => formatDate(order.orderDate),
      sortValue: (order) => String(order.orderDate || ""),
    },
    {
      key: "deliveryDate",
      header: "Delivery",
      render: (order) => formatDate(order.deliveryDate),
      sortValue: (order) => String(order.deliveryDate || ""),
    },
    {
      key: "grandTotal",
      header: "Total",
      align: "right",
      render: (order) => (
        <strong className="ni-amount">
          {formatCurrency(order.grandTotal)}
        </strong>
      ),
      sortValue: (order) => Number(order.grandTotal) || 0,
    },
    {
      key: "orderStatus",
      header: "Status",
      wrap: true,
      render: (order) => (
        <span className="ni-tags">
          <span className={`ni-chip ${orderTone(order.orderStatus)}`}>
            {labelize(order.orderStatus)}
          </span>
          <span className={`ni-chip ${paymentTone(order.paymentStatus)}`}>
            {labelize(order.paymentStatus)}
          </span>
          {(order.invoiceId || order.invoiceCreated || order.invoiceUrl) && (
            <span className="ni-chip is-info">Invoice created</span>
          )}
        </span>
      ),
    },
  ];

  // "/" focuses search (not while typing, with modifiers, or in a drawer).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.defaultPrevented ||
        viewingOrder ||
        isTyping(event.target) ||
        document.querySelector('[aria-modal="true"], [role="dialog"]')
      )
        return;
      if (event.key === "/") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewingOrder]);

  const stats = [
    { label: "Orders", value: inr(orders.length) },
    { label: "Value", value: formatCurrency(totals.value) },
    { label: "Invoiced", value: inr(totals.invoiced) },
    { label: "Delivered", value: inr(totals.delivered) },
  ];

  return (
    <section className="ni" aria-labelledby="no-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="no-title" className="ni-title">
            CRM orders
          </h1>
          <p className="ni-lede">
            Manage ecommerce orders, create invoices and open product purchase
            links.
          </p>
        </div>
      </header>

      {statusFeedback && (
        <p
          className={`no-feedback ${statusFeedback.state === "error" ? "is-bad" : "is-good"}`}
          role={statusFeedback.state === "error" ? "alert" : "status"}
        >
          <span>{statusFeedback.message}</span>
          <button
            type="button"
            className="ni-icon-btn"
            onClick={() => setStatusFeedback(null)}
            aria-label="Dismiss message"
          >
            <X aria-hidden="true" />
          </button>
        </p>
      )}

      <form
        className="ni-filterbar"
        role="search"
        aria-label="Find orders"
        onSubmit={(event) => {
          event.preventDefault();
          void fetchOrders();
        }}
      >
        <div className="nui-segmented" role="group" aria-label="Orders by day">
          {VIEWS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={view === option.value}
              onClick={() => setView(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        {view === "date" && (
          <label className="ni-filter is-active">
            <span className="ni-filter-label">Date:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value)}
            />
          </label>
        )}
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search order, customer, phone, product…"
            aria-label="Search orders (press Enter)"
            aria-keyshortcuts="/"
          />
          {!search && <kbd aria-hidden="true">/</kbd>}
        </label>
        <div className="ni-filters">
          <label className={`ni-filter${statusFilter ? " is-active" : ""}`}>
            <span className="ni-filter-label">Status:</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          <label className={`ni-filter${paymentFilter ? " is-active" : ""}`}>
            <span className="ni-filter-label">Payment:</span>
            <select
              value={paymentFilter}
              onChange={(event) => setPaymentFilter(event.target.value)}
            >
              {paymentOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          <CatalogViewSwitch
            view={layout}
            onChange={chooseLayout}
            label="Orders view"
          />
          <button
            type="button"
            className="ni-icon-btn"
            onClick={() => void fetchOrders()}
            disabled={loading}
            aria-label="Refresh orders"
            title="Refresh orders"
          >
            <RefreshCw
              aria-hidden="true"
              className={loading ? "ni-spin" : undefined}
            />
          </button>
        </div>
      </form>
      <p className="ni-hint">Press Enter to search.</p>

      <ul className="ni-stats is-4" aria-label="Orders summary">
        {stats.map((stat) => (
          <li key={stat.label} className="ni-stat">
            <p className="ni-stat-label">{stat.label}</p>
            <p className="ni-stat-value">
              {loading && !orders.length ? "…" : stat.value}
            </p>
          </li>
        ))}
      </ul>

      {layout === "table" ? (
        <AquaGenericTable
          cardView={false}
          heading="Orders"
          subHeading="Select a row to see the order"
          columns={columns}
          data={orders}
          isLoading={loading && !orders.length}
          emptyMessage="No CRM orders found"
          emptyHint="Change filters or search to find ecommerce orders."
          onRowClick={(order) => setViewingOrder(order)}
          rowFooter={controlsFor}
          getRowId={(order) => order._id}
          pageSizeOptions={[25, 50, 100]}
        />
      ) : loading && !orders.length ? (
        <p className="ni-note" role="status">
          Loading orders…
        </p>
      ) : orders.length === 0 ? (
        <div className="no-empty">
          <ShoppingCart aria-hidden="true" />
          <p className="no-empty-title">No CRM orders found</p>
          <p className="ni-muted">
            Change filters or search to find ecommerce orders.
          </p>
        </div>
      ) : (
        <ul ref={gridRef} className="no-cards" aria-busy={loading}>
          {orders.map((order) => (
            <OrderCard
              key={order._id}
              order={order}
              creating={creatingInvoiceId === order._id}
              sending={sendingWhatsAppId === order._id}
              statusLocked={updatingStatusId !== null}
              onView={() => setViewingOrder(order)}
              onCopy={() => void handleCopyOrderNumber(order.orderNumber)}
              onStatusChange={(status) =>
                void handleQuickStatusUpdate(order, status)
              }
              onCreateInvoice={() => void handleCreateInvoice(order)}
              onWhatsApp={() => void handleSendStatusWhatsApp(order)}
            />
          ))}
        </ul>
      )}

      <OrderDialogs s={s} />
    </section>
  );
}

function OrderCard({
  order,
  creating,
  sending,
  statusLocked,
  onView,
  onCopy,
  onStatusChange,
  onCreateInvoice,
  onWhatsApp,
}: {
  order: CRMOrder;
  creating: boolean;
  sending: boolean;
  statusLocked: boolean;
  onView: () => void;
  onCopy: () => void;
  onStatusChange: (status: OrderStatus) => void;
  onCreateInvoice: () => void;
  onWhatsApp: () => void;
}) {
  // Same figures and invoice rule as the classic card.
  const quantity = order.products.reduce(
    (sum, product) => sum + Number(product.quantity || 0),
    0,
  );
  const invoiceReady = Boolean(
    order.invoiceId || order.invoiceCreated || order.invoiceUrl,
  );
  const names = order.products.map((product) => product.productName);

  return (
    <li className="no-card">
      <button
        type="button"
        className="no-number"
        onClick={onCopy}
        title="Copy order ID"
        aria-label={`Copy order ID ${order.orderNumber}`}
      >
        <Copy aria-hidden="true" />
        <span className="ni-mono">{order.orderNumber}</span>
      </button>
      <p className="no-customer">{order.customer?.name || "—"}</p>
      <p className="ni-muted no-products" title={names.join(", ")}>
        {names.slice(0, 2).join(", ") || "No products"}
        {names.length > 2 ? ` +${names.length - 2} more` : ""}
      </p>
      <dl className="no-facts">
        <dt>Order</dt>
        <dd>{formatDate(order.orderDate)}</dd>
        <dt>Delivery</dt>
        <dd>{formatDate(order.deliveryDate)}</dd>
        <dt>Total</dt>
        <dd>
          <strong className="ni-amount">
            {formatCurrency(order.grandTotal)}
          </strong>
        </dd>
      </dl>
      <p className="ni-tags">
        <span className={`ni-chip ${orderTone(order.orderStatus)}`}>
          {labelize(order.orderStatus)}
        </span>
        <span className={`ni-chip ${paymentTone(order.paymentStatus)}`}>
          {labelize(order.paymentStatus)}
        </span>
        {invoiceReady && (
          <span className="ni-chip is-info">Invoice created</span>
        )}
      </p>
      <p className="ni-muted no-qty">
        {quantity} qty · {order.products.length} item(s)
      </p>
      <OrderControls
        order={order}
        creating={creating}
        sending={sending}
        statusLocked={statusLocked}
        onView={onView}
        onStatusChange={onStatusChange}
        onCreateInvoice={onCreateInvoice}
        onWhatsApp={onWhatsApp}
      />
    </li>
  );
}

type OrderControlProps = {
  order: CRMOrder;
  creating: boolean;
  sending: boolean;
  statusLocked: boolean;
  onView: () => void;
  onStatusChange: (status: OrderStatus) => void;
  onCreateInvoice: () => void;
  onWhatsApp: () => void;
};

/** Status select and actions: under each card, or under each table row. */
function OrderControls({
  order,
  creating,
  sending,
  statusLocked,
  onView,
  onStatusChange,
  onCreateInvoice,
  onWhatsApp,
}: OrderControlProps) {
  const invoiceReady = Boolean(
    order.invoiceId || order.invoiceCreated || order.invoiceUrl,
  );
  return (
    <div className="no-controls" onClick={(event) => event.stopPropagation()}>
      <label className="no-status">
        <span>Order status</span>
        <span className="ni-filter">
          <select
            value={order.orderStatus || "processing"}
            disabled={statusLocked}
            onChange={(event) =>
              onStatusChange(event.target.value as OrderStatus)
            }
            aria-label={`Order status for ${order.orderNumber}`}
          >
            {orderStatusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" />
        </span>
      </label>
      <div className="no-actions">
        <button type="button" className="ni-row-action" onClick={onView}>
          <Eye aria-hidden="true" /> View details
        </button>
        <button
          type="button"
          className="ni-row-action"
          onClick={onWhatsApp}
          disabled={sending || !order.customer?.phone}
          title={order.customer?.phone ? undefined : "No phone number"}
        >
          <MessageCircle aria-hidden="true" />
          {sending ? "Sending…" : "WhatsApp status"}
        </button>
        {invoiceReady ? (
          <a
            className="nui-pill-btn is-primary no-invoice"
            href={normalizeInvoiceLink(order.invoiceId, order.invoiceUrl)}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink aria-hidden="true" /> Open invoice
          </a>
        ) : (
          <button
            type="button"
            className="nui-pill-btn is-primary no-invoice"
            onClick={onCreateInvoice}
            disabled={creating}
          >
            <FileText aria-hidden="true" />
            {creating ? "Creating…" : "Create invoice"}
          </button>
        )}
      </div>
    </div>
  );
}
