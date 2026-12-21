import { useEffect, useRef } from "react";
import {
  CalendarClock,
  CheckCircle,
  Clock,
  Download,
  Edit2,
  Eye,
  FileDown,
  FileText,
  ListChecks,
  Mail,
  MessageCircle,
  PackageCheck,
  PackageX,
  ShieldCheck,
  Trash2,
  Truck,
  UserCheck,
  UserRound,
  UserX,
  XCircle,
} from "lucide-react";
import {
  DELIVERY_LABELS,
  PAID_LABELS,
  deliveryStatusOf,
  paidStatusOf,
  type DeliveryStatus,
  type EnrichmentStatus,
  type PaidStatus,
} from "../../../utils/invoiceStatus";
import { Invoice } from "./invoice.types";
import {
  LiquidBadge,
  LiquidButton,
  LiquidCheckbox,
  LiquidIconButton,
  LiquidPanel,
} from "../../ui/liquid";
import { formatAmount, formatDate } from "../../tabs/useInvoicesScreen";

export const TONES = {
  good: "aqua-tone-good",
  warn: "aqua-tone-warn",
  info: "aqua-tone-info",
  bad: "aqua-tone-bad",
  muted: "aqua-tone-muted",
};

export type StatusMeta = { icon: typeof CheckCircle; className: string };

export const paidMeta: Record<PaidStatus, StatusMeta> = {
  paid: { icon: CheckCircle, className: TONES.good },
  partial: { icon: Clock, className: TONES.warn },
  unpaid: { icon: XCircle, className: TONES.bad },
};

export const deliveryMeta: Record<DeliveryStatus, StatusMeta> = {
  delivered: { icon: PackageCheck, className: TONES.good },
  scheduled: { icon: CalendarClock, className: TONES.info },
  assigned: { icon: Truck, className: TONES.warn },
  pending: { icon: PackageX, className: TONES.muted },
};

export const enrichmentMeta: Record<EnrichmentStatus, StatusMeta> = {
  enriched: { icon: UserCheck, className: TONES.good },
  "not-enriched": { icon: UserX, className: TONES.muted },
};

/** Line items listed per row/card before collapsing into "+N more". */
export const ITEMS_SHOWN = 3;
export const LONG_PRESS_MS = 450;

export function InvoiceStat({
  label,
  value,
  hint,
  accent,
  warn,
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: boolean;
  warn?: boolean;
}) {
  return (
    <div className="snap-start rounded-[14px] border border-aqua-cardbd bg-aqua-card px-3.5 py-2.5 shadow-aqua-card">
      <p className="truncate text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-aqua-tx3">
        {label}
        {hint && (
          <span className="ml-1 font-normal normal-case tracking-normal">
            ({hint})
          </span>
        )}
      </p>
      <p
        className={`mt-1 truncate text-lg font-bold leading-7 tracking-[-0.01em] tabular-nums sm:text-xl ${
          accent
            ? "text-aqua-goodfg"
            : warn
              ? "text-aqua-warnfg"
              : "text-aqua-tx"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

export type StatusBadgeProps =
  | { kind: "paid"; status: PaidStatus }
  | { kind: "delivery"; status: DeliveryStatus };

export function StatusBadge(props: StatusBadgeProps) {
  const { icon: Icon, className } =
    props.kind === "paid" ? paidMeta[props.status] : deliveryMeta[props.status];
  const label =
    props.kind === "paid"
      ? PAID_LABELS[props.status]
      : DELIVERY_LABELS[props.status];
  return (
    <span
      className={`inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-full pl-1.5 pr-2 text-[11px] font-semibold ${className}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {label}
    </span>
  );
}

/** One row of status chips with count and amount; tapping filters, tapping again clears. */
export function StatusFilterRow<S extends string>({
  label,
  order,
  labels,
  meta,
  buckets,
  value,
  onChange,
}: {
  label: string;
  order: S[];
  labels: Record<S, string>;
  meta: Record<S, StatusMeta>;
  buckets: Record<S, { count: number; amount: number }>;
  value: S | "all";
  onChange: (value: S | "all") => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-14 shrink-0 px-1 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-white/50 sm:w-16">
        {label}
      </span>
      {/* One scrollable row on phones/tablets; wraps on wide screens. */}
      <div
        className="-my-0.5 flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-0.5 lg:flex-wrap lg:overflow-visible"
        role="group"
        aria-label={`${label} filter`}
      >
        {order.map((status) => {
          const { icon: Icon, className } = meta[status];
          const active = value === status;
          return (
            <LiquidButton
              key={status}
              type="button"
              variant="ghost"
              aria-pressed={active}
              onClick={() => onChange(active ? "all" : status)}
              className={`!min-h-8 shrink-0 !gap-1 whitespace-nowrap !rounded-full !px-2.5 !py-0 text-xs font-bold ${className} ${
                active
                  ? "ring-2 ring-inset ring-blue-500"
                  : value !== "all"
                    ? "opacity-50 hover:opacity-100"
                    : ""
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {labels[status]}
              <span className="tabular-nums">{buckets[status].count}</span>
              {buckets[status].count > 0 && (
                <span className="font-normal tabular-nums opacity-80">
                  · {formatAmount(buckets[status].amount)}
                </span>
              )}
            </LiquidButton>
          );
        })}
      </div>
    </div>
  );
}

/** Export and import actions folded into one menu so the control bar stays one row. */
export function ExportMenu({
  disabled,
  importing,
  onPdf,
  onExcel,
  onSalesExcel,
  onImport,
}: {
  disabled: boolean;
  importing: boolean;
  onPdf: () => void;
  onExcel: () => void;
  onSalesExcel: () => void;
  onImport: () => void;
}) {
  const menuRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: MouseEvent | KeyboardEvent) => {
      const menu = menuRef.current;
      if (!menu?.open) return;
      if (
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !menu.contains(event.target as Node)
      ) {
        menu.open = false;
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  const run = (action: () => void) => () => {
    if (menuRef.current) menuRef.current.open = false;
    action();
  };
  const items: [string, typeof FileText, () => void][] = [
    ["PDF (filtered list)", FileText, onPdf],
    ["Excel (filtered list)", FileDown, onExcel],
    ["Sales Excel", FileDown, onSalesExcel],
    [importing ? "Importing..." : "Import from API", Download, onImport],
  ];
  return (
    <details ref={menuRef} className="relative shrink-0">
      <summary
        className="liquid-button liquid-button-soft flex cursor-pointer list-none items-center gap-1.5 whitespace-nowrap [&::-webkit-details-marker]:hidden"
        aria-label="Export and import"
      >
        <FileDown className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">Export</span>
      </summary>
      <div className="absolute right-0 z-40 mt-2 w-52 space-y-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-white/10 dark:bg-slate-900">
        {items.map(([label, Icon, action]) => (
          <LiquidButton
            key={label}
            type="button"
            variant="ghost"
            disabled={disabled}
            onClick={run(action)}
            className="!min-h-11 w-full !justify-start !px-3 text-sm"
          >
            <Icon
              className="h-4 w-4 text-slate-500 dark:text-white/60"
              aria-hidden="true"
            />
            {label}
          </LiquidButton>
        ))}
      </div>
    </details>
  );
}

export function SelectModeButton({ onClick }: { onClick: () => void }) {
  return (
    <LiquidButton
      type="button"
      variant="ghost"
      onClick={onClick}
      className="!min-h-9 !px-3 text-sm font-semibold"
    >
      <ListChecks className="h-4 w-4" aria-hidden="true" />
      Select
    </LiquidButton>
  );
}

export function InvoiceMobileCard({
  invoice,
  onOpenAdmin,
  onOpenCustomer,
  onView,
  onDownload,
  onSendWhatsApp,
  onSendEmail,
  onEdit,
  onDelete,
  selectMode,
  selected,
  onToggleSelection,
  onLongPress,
}: {
  invoice: Invoice;
  onOpenAdmin: () => void;
  onOpenCustomer: () => void;
  onView: () => void;
  onDownload: () => void;
  onSendWhatsApp: () => void;
  onSendEmail: () => void;
  onEdit: () => void;
  onDelete: () => void;
  selectMode: boolean;
  selected: boolean;
  onToggleSelection: () => void;
  onLongPress: () => void;
}) {
  // Long-press (touch or mouse) starts selection with this card picked; the
  // click that ends the press is swallowed so it doesn't toggle it straight back.
  const pressTimer = useRef<number | null>(null);
  const pressStart = useRef<{ x: number; y: number } | null>(null);
  const longPressed = useRef(false);
  const cancelPress = () => {
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
    pressTimer.current = null;
    pressStart.current = null;
  };
  useEffect(() => cancelPress, []);
  const isControl = (target: EventTarget) =>
    target instanceof Element &&
    Boolean(target.closest("button, a, input, label"));

  return (
    <LiquidPanel
      className={`!rounded-[18px] !border-aqua-cardbd !bg-aqua-card p-3.5 !shadow-aqua-card !backdrop-blur-none ${selected ? "ring-2 ring-aqua-acc" : ""} ${selectMode ? "cursor-pointer" : ""}`}
    >
      <div
        role={selectMode ? "checkbox" : undefined}
        aria-checked={selectMode ? selected : undefined}
        aria-label={selectMode ? `Invoice ${invoice.invoice_no}` : undefined}
        tabIndex={selectMode ? 0 : undefined}
        className="select-none [-webkit-touch-callout:none]"
        onPointerDown={(event) => {
          if (selectMode || isControl(event.target)) return;
          longPressed.current = false;
          pressStart.current = { x: event.clientX, y: event.clientY };
          pressTimer.current = window.setTimeout(() => {
            longPressed.current = true;
            pressTimer.current = null;
            navigator.vibrate?.(15);
            onLongPress();
          }, LONG_PRESS_MS);
        }}
        onPointerMove={(event) => {
          const start = pressStart.current;
          if (
            start &&
            Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10
          )
            cancelPress();
        }}
        onPointerUp={cancelPress}
        onPointerLeave={cancelPress}
        onPointerCancel={cancelPress}
        onContextMenu={(event) => {
          if (longPressed.current || selectMode) event.preventDefault();
        }}
        onClick={(event) => {
          if (longPressed.current) {
            longPressed.current = false;
            return;
          }
          if (selectMode && !isControl(event.target)) onToggleSelection();
        }}
        onKeyDown={(event) => {
          if (selectMode && (event.key === " " || event.key === "Enter")) {
            event.preventDefault();
            onToggleSelection();
          }
        }}
      >
        <div className="flex items-start gap-2.5">
          {selectMode && (
            <LiquidCheckbox
              checked={selected}
              onChange={onToggleSelection}
              wrapperClassName="mt-0.5 flex-shrink-0"
              ariaLabel={`Select invoice ${invoice.invoice_no}`}
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="truncate text-sm font-black text-neutral-950 dark:text-white">
                {invoice.invoice_no || "—"}
              </h3>
              <p className="shrink-0 text-base font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatAmount(Number(invoice.total_amount) || 0)}
              </p>
            </div>
            <p className="flex flex-wrap items-center gap-1 text-xs text-slate-500 dark:text-white/50">
              {formatDate(invoice.date)}
              {invoice.gst && <LiquidBadge>GST</LiquidBadge>}
              {invoice.po && <LiquidBadge>PO</LiquidBadge>}
              {invoice.quotation && <LiquidBadge>QUO</LiquidBadge>}
            </p>
            <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm">
              <span className="truncate font-bold text-neutral-950 dark:text-white">
                {invoice.customer_name || "—"}
              </span>
              {invoice.customer_phone && (
                <a
                  href={`tel:${String(invoice.customer_phone).replace(/[^\d+]/g, "")}`}
                  className="shrink-0 text-xs text-blue-600 hover:underline dark:text-blue-300"
                >
                  {invoice.customer_phone}
                </a>
              )}
            </p>
            {invoice.customer_email && (
              <p className="truncate text-xs text-slate-500 dark:text-white/50">
                {invoice.customer_email}
              </p>
            )}
            {invoice.products.length > 0 && (
              <p className="mt-1 line-clamp-2 text-xs text-slate-700 dark:text-white/70">
                {invoice.products
                  .slice(0, ITEMS_SHOWN)
                  .map(
                    (product) =>
                      `${product.productQuantity > 1 ? `${product.productQuantity}× ` : ""}${product.productName}`,
                  )
                  .join(", ")}
                {invoice.products.length > ITEMS_SHOWN &&
                  ` +${invoice.products.length - ITEMS_SHOWN} more`}
              </p>
            )}
          </div>
        </div>

        <div className="mt-2 flex flex-wrap gap-1">
          <StatusBadge kind="paid" status={paidStatusOf(invoice)} />
          <StatusBadge kind="delivery" status={deliveryStatusOf(invoice)} />
          <InvoiceOpenedBadge invoice={invoice} />
          <InvoiceEnrichedBadge invoice={invoice} />
          {invoice.migrated && <MigrationBadge invoice={invoice} />}
        </div>
      </div>

      {/* Hidden while selecting so a tap can't edit or delete by accident. */}
      {!selectMode && (
        <div className="mt-2.5 grid grid-cols-4 gap-1.5">
          <LiquidIconButton
            className="aqua-ctl !h-11 !w-full"
            onClick={onOpenAdmin}
            title="Open Admin View"
          >
            <ShieldCheck className="h-4 w-4" />
          </LiquidIconButton>
          <LiquidIconButton
            className="aqua-ctl !h-11 !w-full"
            onClick={onOpenCustomer}
            title="Open Customer View"
          >
            <UserRound className="h-4 w-4" />
          </LiquidIconButton>
          <LiquidIconButton
            className="aqua-ctl !h-11 !w-full"
            onClick={onView}
            title="View"
          >
            <Eye className="h-4 w-4" />
          </LiquidIconButton>
          <LiquidIconButton
            className="aqua-ctl !h-11 !w-full"
            onClick={onDownload}
            title="Download Invoice"
          >
            <Download className="h-4 w-4 text-violet-500" />
          </LiquidIconButton>
          <LiquidIconButton
            className="aqua-ctl !h-11 !w-full"
            onClick={onSendWhatsApp}
            title="Send WhatsApp"
          >
            <MessageCircle className="h-4 w-4 text-green-500" />
          </LiquidIconButton>
          <LiquidIconButton
            className="aqua-ctl !h-11 !w-full"
            onClick={onSendEmail}
            title="Send Email"
          >
            <Mail className="h-4 w-4 text-sky-500" />
          </LiquidIconButton>
          <LiquidIconButton
            className="aqua-ctl !h-11 !w-full"
            onClick={onEdit}
            title="Edit"
          >
            <Edit2 className="h-4 w-4" />
          </LiquidIconButton>
          <LiquidIconButton
            className="aqua-ctl !h-11 !w-full"
            onClick={onDelete}
            title="Delete"
            aria-label="Delete invoice"
          >
            <Trash2 className="h-4 w-4 text-aqua-dangertx" />
          </LiquidIconButton>
        </div>
      )}
    </LiquidPanel>
  );
}

export function MigrationBadge({ invoice }: { invoice: Invoice }) {
  if (!invoice.migrated) return null;

  return (
    <span
      title={
        invoice.migration_reviewed
          ? "Migrated invoice reviewed; automated reminders are enabled"
          : "Migrated invoice needs customer/product review before automations run"
      }
      className={`inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-full pl-1.5 pr-2 text-[11px] font-semibold ${
        invoice.migration_reviewed
          ? TONES.good
          : "bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300"
      }`}
    >
      <ShieldCheck className="h-3 w-3" />
      {invoice.migration_reviewed ? "Migrated · Reviewed" : "Migrated · Review"}
    </span>
  );
}

export function InvoiceOpenedBadge({ invoice }: { invoice: Invoice }) {
  const opened = invoice.invoice_open_count > 0;
  const detail = opened
    ? `${invoice.invoice_open_count} open${invoice.invoice_open_count === 1 ? "" : "s"}${
        invoice.invoice_last_opened_at
          ? ` · Last ${formatDate(invoice.invoice_last_opened_at)}`
          : ""
      }`
    : "Customer has not opened this invoice";

  return (
    <span
      title={detail}
      className={`inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-full pl-1.5 pr-2 text-[11px] font-semibold ${
        opened ? TONES.info : TONES.muted
      }`}
    >
      <Eye className="h-3 w-3" />
      {opened ? `Opened · ${invoice.invoice_open_count}` : "Not opened"}
    </span>
  );
}

export function InvoiceEnrichedBadge({ invoice }: { invoice: Invoice }) {
  const enriched = invoice.invoice_login_linked;
  return (
    <span
      title={
        enriched
          ? "Invoice is linked to a verified customer account"
          : "Waiting for the customer to complete verified login"
      }
      className={`inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-full pl-1.5 pr-2 text-[11px] font-semibold ${
        enriched ? TONES.good : TONES.warn
      }`}
    >
      <UserRound className="h-3 w-3" />
      {enriched ? "Enriched" : "Pending"}
    </span>
  );
}
