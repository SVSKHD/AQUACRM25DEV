import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../../config/api";
import {
  deliveryStatusOf,
  enrichmentStatusOf,
  paidStatusOf,
  type DeliveryStatus,
  type EnrichmentStatus,
  type PaidStatus,
} from "../../utils/invoiceStatus";
import { invoicesService, productsService } from "../../services/apiService";
import priceUtils from "../../utils/priceUtils";
import {
  buildInvoicePayload,
  initialInvoiceForm,
  invoiceTotal,
  normalizeCatalogProducts,
} from "../../utils/invoicePayload";
import {
  isForeignPhone,
  isPhoneComplete,
  toPhoneValue,
} from "../../utils/customerPhone";
import { downloadPublicInvoicePdf } from "../../utils/invoicePdf";
import {
  getAdminInvoicePath,
  resolvePersistedInvoiceId,
} from "../../utils/invoiceViews";
import {
  downloadInvoicesExcel,
  downloadInvoicesPdf,
  getInvoiceLinksText,
} from "../../utils/invoiceBulkExports";
import { useToast } from "../Toast";
import {
  countByPeriod,
  periodOptions,
  periodValue,
} from "../../utils/invoicePeriod";
import {
  matchesInvoiceSearch,
  parseInvoiceSearch,
} from "../../utils/invoiceSearch";
import {
  DbProduct,
  Invoice,
  InvoiceTypeFilter,
} from "../modular/invoices/invoice.types";
import {
  mapInvoiceFromApi,
  parseInvoiceDate,
} from "../modular/invoices/mapInvoice";

import { numberFormat } from "../../utils/intlCache";

export const initialFormData = initialInvoiceForm;

/** Invoice whose copyable customer message is open; `failure` = why it opened. */
export type InvoiceMessage = { invoice: Invoice; failure?: string };

const SMS_INSTEAD =
  "WhatsApp failed, so an SMS was sent. You can also send this message yourself.";
const whatsappFailure = (reason?: string) =>
  `WhatsApp failed${reason ? `: ${reason.replace(/[.\s]+$/, "")}` : ""}. Copy this message and send it yourself.`;

export const initialProductForm = {
  productName: "",
  productQuantity: 1,
  productPrice: 0,
  productSerialNo: "",
  productId: "",
  productSlug: "",
  productLink: "",
};

export const manualProducts: DbProduct[] = [
  { name: "Crompton 1 hp", price: 12000, id: "crompton-1-hp", sku: null },
  {
    name: "Kent Automatic Sandfilter",
    price: 15000,
    id: "kent-auto-sandfilter",
    sku: null,
  },
  { name: "Crompton 0.5 hp", price: 8000, id: "crompton-0-5-hp", sku: null },
  { name: "Racold Heat pump", price: 12000, id: "racold-heat-pump", sku: null },
  {
    name: "Plumbing-services",
    price: 1000,
    id: "plumbing-services",
    sku: null,
  },
];

export const PAID_ORDER: PaidStatus[] = ["paid", "partial", "unpaid"];

export const DELIVERY_ORDER: DeliveryStatus[] = [
  "delivered",
  "scheduled",
  "assigned",
  "pending",
];

export const ENRICHMENT_ORDER: EnrichmentStatus[] = [
  "enriched",
  "not-enriched",
];

export function formatAmount(value: number) {
  return Number.isFinite(value)
    ? numberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
      }).format(value)
    : "₹0";
}

export function formatDate(value?: string | null) {
  const parsed = parseInvoiceDate(value);
  return parsed ? parsed.toLocaleDateString("en-IN") : "—";
}

/**
 * State, loaders, filters, stats, handlers and exports of the Invoices screen.
 * Shared by the classic InvoicesTab and the new UI (src/newui/billing), so both
 * behave the same; only the layout differs.
 */
export function useInvoicesScreen() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const deliveryInFlight = useRef(new Set<string>());
  const [showModal, setShowModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [invoiceRequestState, setInvoiceRequestState] = useState<
    "idle" | "loading" | "error" | "success"
  >("idle");
  const [invoiceRequestError, setInvoiceRequestError] = useState("");
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [viewingInvoice, setViewingInvoice] = useState<Invoice | null>(null);
  const [customerMessage, setCustomerMessage] = useState<InvoiceMessage | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState("");
  const [availableProducts, setAvailableProducts] = useState<DbProduct[]>([]);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<number | "all">(
    new Date().getMonth() + 1,
  );
  const [selectedYear, setSelectedYear] = useState<number | "all">(
    new Date().getFullYear(),
  );
  const [invoiceTypeFilter, setInvoiceTypeFilter] =
    useState<InvoiceTypeFilter>("all");
  const [invoiceSourceFilter, setInvoiceSourceFilter] = useState<
    "current" | "migrated" | "all"
  >("current");
  const [openedFilter, setOpenedFilter] = useState("all");
  const [enrichedFilter, setEnrichedFilter] = useState("all");
  const [paidFilter, setPaidFilter] = useState<PaidStatus | "all">("all");
  const [deliveryFilter, setDeliveryFilter] = useState<DeliveryStatus | "all">(
    "all",
  );
  // Checkboxes and the bulk bar appear only while selecting (Select button or long-press).
  const [selectMode, setSelectMode] = useState(false);
  const [invoiceSearch, setInvoiceSearch] = useState("");
  // List or calendar; remembered per browser.
  const [invoiceView, setInvoiceViewState] = useState<"list" | "calendar">(
    () => {
      try {
        return localStorage.getItem("invoices:view") === "calendar"
          ? "calendar"
          : "list";
      } catch {
        return "list";
      }
    },
  );
  const [calendarDay, setCalendarDay] = useState<number | null>(null);
  const [formData, setFormData] = useState({ ...initialFormData });
  const [productForm, setProductForm] = useState({ ...initialProductForm });
  const [editingProductIndex, setEditingProductIndex] = useState<number | null>(
    null,
  );
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<Set<string>>(
    new Set(),
  );

  const fetchInvoices = async ({
    withLoading = true,
  }: { withLoading?: boolean } = {}) => {
    if (withLoading) setLoading(true);
    try {
      const { data, error } = await invoicesService.getAll();
      if (error) {
        setInvoices([]);
        return;
      }
      const rawInvoices = Array.isArray(data)
        ? data
        : Array.isArray((data as any)?.data)
          ? (data as any).data
          : [];
      setInvoices(
        rawInvoices
          .map(mapInvoiceFromApi)
          .filter((invoice: Invoice) => Boolean(invoice.id)),
      );
    } finally {
      if (withLoading) setLoading(false);
    }
  };

  const fetchProducts = async () => {
    const { data, error } = await productsService.getAll();
    if (error || !data) {
      setAvailableProducts(manualProducts);
      return;
    }
    const normalized = normalizeCatalogProducts(data);
    setAvailableProducts([...normalized, ...manualProducts]);
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      await Promise.all([
        fetchInvoices({ withLoading: false }),
        fetchProducts(),
      ]);
      setLoading(false);
    };
    load();
  }, []);

  useEffect(() => {
    const draft = localStorage.getItem("invoiceDraft");
    if (draft) {
      try {
        const parsed = JSON.parse(draft);
        if (parsed.formData)
          setFormData({ ...initialFormData, ...parsed.formData });
        if (parsed.productForm)
          setProductForm({ ...initialProductForm, ...parsed.productForm });
      } catch (error) {
        console.error("Failed to parse saved draft", error);
      }
    }
    setDraftHydrated(true);
  }, []);

  useEffect(() => {
    if (!draftHydrated) return;
    localStorage.setItem(
      "invoiceDraft",
      JSON.stringify({ formData, productForm }),
    );
  }, [formData, productForm, draftHydrated]);

  // Period, type, source and opened narrow the set the status chips count.
  const periodInvoices = useMemo(() => {
    return invoices.filter((invoice) => {
      const date = parseInvoiceDate(invoice.date);
      const monthOk =
        selectedMonth === "all" ||
        Boolean(date && date.getMonth() + 1 === selectedMonth);
      const yearOk =
        selectedYear === "all" ||
        Boolean(date && date.getFullYear() === selectedYear);
      const typeOk =
        invoiceTypeFilter === "all" ||
        (invoiceTypeFilter === "gst" && invoice.gst) ||
        (invoiceTypeFilter === "no-gst" && !invoice.gst) ||
        (invoiceTypeFilter === "po" && invoice.po);
      const sourceOk =
        invoiceSourceFilter === "all" ||
        (invoiceSourceFilter === "current" && !invoice.migrated) ||
        (invoiceSourceFilter === "migrated" && invoice.migrated);
      const opened = invoice.invoice_open_count > 0;
      const openedOk =
        openedFilter === "all" ||
        (openedFilter === "opened" && opened) ||
        (openedFilter === "not-opened" && !opened);
      return monthOk && yearOk && typeOk && sourceOk && openedOk;
    });
  }, [
    invoices,
    selectedMonth,
    selectedYear,
    invoiceTypeFilter,
    invoiceSourceFilter,
    openedFilter,
  ]);

  // The status chips (paid, delivery, enriched) filter on top of the period set.
  const filteredInvoices = useMemo(
    () =>
      periodInvoices.filter((invoice) => {
        const enrichedOk =
          enrichedFilter === "all" ||
          (enrichedFilter === "enriched" && invoice.invoice_login_linked) ||
          (enrichedFilter === "pending" && !invoice.invoice_login_linked);
        return (
          enrichedOk &&
          (paidFilter === "all" || paidStatusOf(invoice) === paidFilter) &&
          (deliveryFilter === "all" ||
            deliveryStatusOf(invoice) === deliveryFilter)
        );
      }),
    [periodInvoices, enrichedFilter, paidFilter, deliveryFilter],
  );

  const statusSummary = useMemo(() => {
    type Bucket = { count: number; amount: number };
    const buckets = <S extends string>(order: S[]) =>
      Object.fromEntries(
        order.map((key) => [key, { count: 0, amount: 0 }]),
      ) as Record<S, Bucket>;
    const paid = buckets(PAID_ORDER);
    const delivery = buckets(DELIVERY_ORDER);
    const enrichment = buckets(ENRICHMENT_ORDER);
    periodInvoices.forEach((invoice) => {
      const amount = Number(invoice.total_amount) || 0;
      [
        paid[paidStatusOf(invoice)],
        delivery[deliveryStatusOf(invoice)],
        enrichment[enrichmentStatusOf(invoice)],
      ].forEach((bucket) => {
        bucket.count += 1;
        bucket.amount += amount;
      });
    });
    return { paid, delivery, enrichment };
  }, [periodInvoices]);

  // The Enriched chips drive main's existing enrichedFilter ("enriched" / "pending").
  const enrichmentChipValue: EnrichmentStatus | "all" =
    enrichedFilter === "enriched"
      ? "enriched"
      : enrichedFilter === "pending"
        ? "not-enriched"
        : "all";
  const setEnrichmentChip = (value: EnrichmentStatus | "all") =>
    setEnrichedFilter(
      value === "enriched"
        ? "enriched"
        : value === "not-enriched"
          ? "pending"
          : "all",
    );
  const statusFiltersActive =
    paidFilter !== "all" ||
    deliveryFilter !== "all" ||
    enrichedFilter !== "all";
  const clearStatusFilters = () => {
    setPaidFilter("all");
    setDeliveryFilter("all");
    setEnrichedFilter("all");
  };

  const searchedInvoices = useMemo(() => {
    const query = parseInvoiceSearch(invoiceSearch);
    if (!query.tokens.length) return filteredInvoices;

    // Search is intentionally global across every loaded invoice. The regular
    // month/year/source filters remain useful for browsing, but they should not
    // hide a matching invoice when the user knows a customer, phone, GST,
    // invoice number, product, amount, or other invoice detail.
    return invoices.filter((invoice) => {
      const invoiceDate = formatDate(invoice.date);
      const deliveryDate = formatDate(invoice.delivery_date);
      const searchableFields = [
        invoice.id,
        invoice.invoice_no,
        invoiceDate,
        invoice.date,
        invoice.customer_name,
        invoice.customer_phone,
        invoice.customer_email,
        invoice.customer_address,
        invoice.gst ? "gst gst invoice with gst" : "no gst non gst without gst",
        invoice.po ? "po purchase order" : "",
        invoice.quotation ? "quotation quote" : "",
        invoice.gst_no,
        invoice.gst_name,
        invoice.gst_phone,
        invoice.gst_email,
        invoice.gst_address,
        invoice.paid_status,
        invoice.payment_type,
        invoice.total_amount,
        formatAmount(Number(invoice.total_amount) || 0),
        invoice.delivered_by,
        deliveryDate,
        invoice.delivery_date,
        invoice.aquakart_online_user ? "online user" : "offline user",
        invoice.aquakart_invoice ? "aquakart invoice" : "",
        invoice.invoice_login_linked
          ? "enriched linked"
          : "pending not enriched",
        invoice.invoice_open_count > 0
          ? "opened customer opened"
          : "not opened",
        invoice.invoice_open_count,
        invoice.invoice_last_opened_at,
        invoice.migrated ? "migrated" : "current",
        invoice.migration_reviewed
          ? "migration reviewed reviewed"
          : "migration pending",
        invoice.created_at,
        ...invoice.products.flatMap((product) => [
          product.productName,
          product.productSerialNo,
          product.productId,
          product.productSlug,
          product.productLink,
          product.productQuantity,
          product.productPrice,
          formatAmount(Number(product.productPrice) || 0),
        ]),
      ];

      // Every typed word must match some field; case, spaces and dashes don't matter.
      return matchesInvoiceSearch(searchableFields, query);
    });
  }, [invoices, filteredInvoices, invoiceSearch]);

  // The calendar always shows one month: the picked one, else this month.
  const today = new Date();
  const calendarYear =
    selectedYear === "all" ? today.getFullYear() : selectedYear;
  const calendarMonth =
    selectedMonth === "all"
      ? selectedYear === "all" || selectedYear === today.getFullYear()
        ? today.getMonth() + 1
        : 12
      : selectedMonth;

  const setInvoiceView = (next: "list" | "calendar") => {
    setInvoiceViewState(next);
    setCalendarDay(null);
    try {
      localStorage.setItem("invoices:view", next);
    } catch {
      /* private mode: not remembered */
    }
    if (next === "calendar") {
      setSelectedYear(calendarYear);
      setSelectedMonth(calendarMonth);
    }
  };

  const showCalendarMonth = (year: number, month: number) => {
    setSelectedYear(year);
    setSelectedMonth(month);
    setCalendarDay(null);
  };

  // Calendar view: tapping a day narrows the list to that date.
  const listedInvoices = useMemo(() => {
    if (invoiceView !== "calendar" || !calendarDay) return searchedInvoices;
    return searchedInvoices.filter((invoice) => {
      const date = parseInvoiceDate(invoice.date);
      return (
        date?.getFullYear() === calendarYear &&
        date.getMonth() + 1 === calendarMonth &&
        date.getDate() === calendarDay
      );
    });
  }, [searchedInvoices, invoiceView, calendarDay, calendarYear, calendarMonth]);

  const selectedInvoices = useMemo(
    () => invoices.filter((invoice) => selectedInvoiceIds.has(invoice.id)),
    [invoices, selectedInvoiceIds],
  );

  const allFilteredInvoicesSelected =
    listedInvoices.length > 0 &&
    listedInvoices.every((invoice) => selectedInvoiceIds.has(invoice.id));

  const toggleAllFilteredInvoices = () => {
    setSelectedInvoiceIds((current) => {
      const next = new Set(current);
      listedInvoices.forEach((invoice) => {
        if (allFilteredInvoicesSelected) next.delete(invoice.id);
        else next.add(invoice.id);
      });
      return next;
    });
  };

  const toggleInvoiceSelection = (invoiceId: string) =>
    setSelectedInvoiceIds((current) => {
      const next = new Set(current);
      if (next.has(invoiceId)) next.delete(invoiceId);
      else next.add(invoiceId);
      return next;
    });

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedInvoiceIds(new Set());
  };

  // Esc leaves selection mode, unless a dialog or sidebar is open (it handles Esc itself).
  useEffect(() => {
    if (!selectMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (document.querySelector('[role="dialog"]')) return;
      setSelectMode(false);
      setSelectedInvoiceIds(new Set());
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [selectMode]);

  useEffect(() => {
    const availableIds = new Set(invoices.map((invoice) => invoice.id));
    setSelectedInvoiceIds((current) => {
      const next = new Set(
        Array.from(current).filter((invoiceId) => availableIds.has(invoiceId)),
      );
      return next.size === current.size ? current : next;
    });
  }, [invoices]);

  const years = useMemo(() => {
    const current = new Date().getFullYear();
    const set = new Set<number>();
    invoices.forEach((invoice) => {
      const date = parseInvoiceDate(invoice.date);
      if (date) set.add(date.getFullYear());
    });
    for (let i = 0; i < 5; i++) set.add(current - i);
    return Array.from(set).sort((a, b) => b - a);
  }, [invoices]);

  // One "Period" picker: All time, a whole year, or a month of a year (with counts).
  const periodCounts = useMemo(
    () =>
      countByPeriod(invoices.map((invoice) => parseInvoiceDate(invoice.date))),
    [invoices],
  );
  const periodChoices = useMemo(
    () => periodOptions(years, periodCounts),
    [years, periodCounts],
  );
  const currentPeriod = periodValue({
    year: selectedYear,
    month: selectedYear === "all" ? "all" : selectedMonth,
  });

  const totalValue = filteredInvoices.reduce(
    (total, invoice) => total + invoice.total_amount,
    0,
  );
  const totalInvoices = filteredInvoices.length;
  const openedInvoices = filteredInvoices.filter(
    (invoice) => invoice.invoice_open_count > 0,
  ).length;
  const enrichedInvoices = filteredInvoices.filter(
    (invoice) => invoice.invoice_login_linked,
  ).length;
  const migratedInvoices = invoices.filter((invoice) => invoice.migrated);
  const migratedReviewedInvoices = migratedInvoices.filter(
    (invoice) => invoice.migration_reviewed,
  ).length;
  const currentInvoiceCount = invoices.length - migratedInvoices.length;
  const averageSale = totalInvoices > 0 ? totalValue / totalInvoices : 0;
  const outstandingValue = filteredInvoices.reduce(
    (total, invoice) =>
      paidStatusOf(invoice) === "paid"
        ? total
        : total + (Number(invoice.total_amount) || 0),
    0,
  );
  const profitOnSales = filteredInvoices.reduce((totalProfit, invoice) => {
    return (
      totalProfit +
      invoice.products.reduce((invoiceProfit, item) => {
        const product = availableProducts.find(
          (p) => p.name.toLowerCase() === item.productName.toLowerCase(),
        );
        return invoiceProfit + (item.productPrice - (product?.dpPrice || 0));
      }, 0)
    );
  }, 0);

  const calculateTotal = invoiceTotal;
  const buildApiPayload = buildInvoicePayload;

  const resetForm = () => {
    setInvoiceRequestState("idle");
    setInvoiceRequestError("");
    setEditingProductIndex(null);
    setProductForm({ ...initialProductForm });
    setFormData({ ...initialFormData });
    setEditingInvoice(null);
    localStorage.removeItem("invoiceDraft");
    setShowModal(false);
  };

  const clearDraft = () => {
    setEditingProductIndex(null);
    setProductForm({ ...initialProductForm });
    setFormData({ ...initialFormData });
    setEditingInvoice(null);
    localStorage.removeItem("invoiceDraft");
  };

  const isDraftDirty = useMemo(() => {
    return Boolean(
      formData.invoice_no ||
      formData.customer_name ||
      formData.customer_phone ||
      formData.customer_email ||
      formData.customer_address ||
      formData.gst ||
      formData.po ||
      formData.gst_name ||
      formData.gst_no ||
      formData.products.length ||
      productForm.productName ||
      productForm.productPrice > 0,
    );
  }, [formData, productForm]);

  const handleSubmit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (invoiceRequestState === "loading") return;
    if (isForeignPhone(formData.customer_phone) && !isPhoneComplete(formData)) {
      const message =
        "The customer's phone number isn't complete for its country. Check the country code and the number.";
      setInvoiceRequestState("error");
      setInvoiceRequestError(message);
      showToast(message, "error");
      return;
    }
    setInvoiceRequestState("loading");
    setInvoiceRequestError("");
    const total = calculateTotal(formData.products);
    const payload = buildApiPayload(formData, total);

    try {
      if (editingInvoice) {
        const { data, error } = await invoicesService.update(
          editingInvoice.id,
          payload,
        );
        if (error) throw error;
        const updated = (data as any)?.data ?? data;
        if (editingInvoice.migrated) {
          showToast(
            updated?.migrationReviewed
              ? "Migrated invoice reviewed. Invoice and service automations are now enabled."
              : "Migrated invoice saved. Link every product to a current AquaKart product to enable automations.",
            "success",
          );
        } else {
          showToast("Invoice updated successfully", "success");
        }
      } else {
        const { data, error } = await invoicesService.create(payload);
        if (error) throw error;
        const created = (data as any)?.data ?? data;
        const id = resolvePersistedInvoiceId(created);
        if (!id)
          throw new Error("Created invoice did not return a persisted ID");
        const verifiedResponse = await invoicesService.fetchAdminView(id);
        if (verifiedResponse.error || !verifiedResponse.data) {
          throw new Error(
            verifiedResponse.error || "Created invoice could not be verified",
          );
        }
        const createdInvoice = mapInvoiceFromApi(verifiedResponse.data);
        setInvoices((current) => [
          createdInvoice,
          ...current.filter((invoice) => invoice.id !== id),
        ]);
        const whatsappDelivery = (created as any)?.whatsappDelivery;
        const delivered = whatsappDelivery?.sent || whatsappDelivery?.duplicate;
        const bySms = delivered && whatsappDelivery?.channel === "sms";
        if (bySms || (!delivered && whatsappDelivery?.attempted)) {
          setCustomerMessage({
            invoice: createdInvoice,
            failure: bySms
              ? SMS_INSTEAD
              : whatsappFailure(whatsappDelivery?.message),
          });
        } else {
          setViewingInvoice(createdInvoice);
          setShowViewModal(true);
        }

        if (delivered) {
          showToast(
            bySms
              ? `Invoice created. WhatsApp failed, so SMS was sent to ${createdInvoice.customer_phone}`
              : `Invoice created and sent on WhatsApp to ${createdInvoice.customer_phone}`,
            "success",
          );
        } else if (whatsappDelivery?.attempted) {
          showToast(
            whatsappDelivery.message
              ? `Invoice created. WhatsApp failed: ${whatsappDelivery.message}`
              : "Invoice created, but WhatsApp delivery failed",
            "error",
          );
        } else {
          showToast("Invoice created and ready to open", "success");
        }
      }
      if (editingInvoice) await fetchInvoices();
      setInvoiceRequestState("success");
      resetForm();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : String(error || "Failed to save invoice");
      setInvoiceRequestState("error");
      setInvoiceRequestError(message);
      showToast(message, "error");
    }
  };

  const openCustomerMessage = (invoice: Invoice, failure?: string) => {
    if (!resolvePersistedInvoiceId(invoice)) {
      showToast("Invoice ID is missing", "error");
      return;
    }
    // A send can fail while staff are already working in another dialog; the
    // toast still tells them, and the Message action opens this later.
    if (failure && document.querySelector('[aria-modal="true"]')) return;
    setCustomerMessage({ invoice, failure });
  };

  const handleWhatsAppSend = async (invoice: Invoice) => {
    const id = resolvePersistedInvoiceId(invoice);
    if (!id) {
      showToast("Invoice ID is missing", "error");
      return;
    }
    const deliveryKey = `${id}:whatsapp`;
    if (deliveryInFlight.current.has(deliveryKey)) return;
    deliveryInFlight.current.add(deliveryKey);
    try {
      const response = await invoicesService.sendWhatsApp(id);
      if (response.error) throw new Error(response.error);
      const bySms = (response.data as any)?.delivery?.channel === "sms";
      if (bySms) openCustomerMessage(invoice, SMS_INSTEAD);
      showToast(
        bySms
          ? `WhatsApp failed. Invoice sent by SMS to ${invoice.customer_phone}`
          : `Invoice sent on WhatsApp to ${invoice.customer_phone}`,
        "success",
      );
    } catch (error) {
      const reason = error instanceof Error ? error.message : "";
      openCustomerMessage(invoice, whatsappFailure(reason));
      showToast(reason || "Failed to send invoice on WhatsApp", "error");
    } finally {
      deliveryInFlight.current.delete(deliveryKey);
    }
  };

  const handleEmailSend = async (invoice: Invoice) => {
    const id = resolvePersistedInvoiceId(invoice);
    if (!id) {
      showToast("Invoice ID is missing", "error");
      return;
    }
    const deliveryKey = `${id}:email`;
    if (deliveryInFlight.current.has(deliveryKey)) return;
    deliveryInFlight.current.add(deliveryKey);
    try {
      if (!invoice.customer_email) throw new Error("Customer email is missing");
      const response = await invoicesService.sendEmail(id);
      if (response.error) throw new Error(response.error);
      showToast(`Invoice emailed to ${invoice.customer_email}`, "success");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Failed to email invoice",
        "error",
      );
    } finally {
      deliveryInFlight.current.delete(deliveryKey);
    }
  };

  const handleInvoiceDownload = async (invoice: Invoice) => {
    try {
      await downloadPublicInvoicePdf(invoice);
      showToast(
        `Invoice ${invoice.invoice_no || invoice.id} downloaded`,
        "success",
      );
    } catch (error) {
      console.error("Invoice PDF download failed", error);
      showToast("Failed to download invoice", "error");
    }
  };

  const openAdminView = (invoice: Invoice) => {
    const id = resolvePersistedInvoiceId(invoice);
    if (!id) {
      showToast("This invoice has no persisted database ID", "error");
      return;
    }
    window.open(getAdminInvoicePath(id), "_blank", "noopener,noreferrer");
  };

  const openCustomerView = async (invoice: Invoice) => {
    const id = resolvePersistedInvoiceId(invoice);
    if (!id) {
      showToast("This invoice has no persisted database ID", "error");
      return;
    }

    const customerTab = window.open("about:blank", "_blank");
    const { data, error } = await invoicesService.fetchCustomerView(id);
    const verifiedId = resolvePersistedInvoiceId(data);

    if (error || !data?.url || verifiedId !== id) {
      customerTab?.close();
      showToast(
        error || "Customer view could not verify this invoice ID",
        "error",
      );
      return;
    }

    if (!customerTab) {
      showToast("Allow pop-ups to open the customer invoice", "error");
      return;
    }
    customerTab.opener = null;
    customerTab.location.replace(data.url);
  };

  const handleEdit = (invoice: Invoice) => {
    setEditingInvoice(invoice);
    setFormData({
      invoice_no: invoice.invoice_no || "",
      date: invoice.date || new Date().toISOString().split("T")[0],
      customer_name: invoice.customer_name || "",
      ...toPhoneValue(invoice.customer_phone, invoice.customer_phone_country),
      customer_email: invoice.customer_email || "",
      customer_address: invoice.customer_address || "",
      gst: Boolean(invoice.gst),
      po: Boolean(invoice.po),
      quotation: Boolean(invoice.quotation),
      gst_name: invoice.gst_name || "",
      gst_no: invoice.gst_no || "",
      gst_phone: invoice.gst_phone || "",
      gst_email: invoice.gst_email || "",
      gst_address: invoice.gst_address || "",
      products: invoice.products || [],
      delivered_by: invoice.delivered_by || "",
      delivery_date: invoice.delivery_date || "",
      paid_status: invoice.paid_status || "unpaid",
      payment_type: invoice.payment_type || "cash",
      aquakart_online_user: Boolean(invoice.aquakart_online_user),
      aquakart_invoice: Boolean(invoice.aquakart_invoice),
    });
    setShowModal(true);
  };

  const handleClone = (invoice: Invoice) => {
    const today = new Date().toISOString().split("T")[0];
    const suffix = Math.random().toString(36).substring(2, 8).toUpperCase();
    setEditingInvoice(null);
    setFormData({
      ...initialFormData,
      invoice_no: `${invoice.invoice_no.split("|")[0]}|${suffix}`,
      date: today,
      customer_name: invoice.customer_name,
      ...toPhoneValue(invoice.customer_phone, invoice.customer_phone_country),
      customer_email: invoice.customer_email,
      customer_address: invoice.customer_address,
      gst: invoice.gst,
      po: invoice.po,
      quotation: invoice.quotation,
      gst_name: invoice.gst_name || "",
      gst_no: invoice.gst_no || "",
      gst_phone: invoice.gst_phone || "",
      gst_email: invoice.gst_email || "",
      gst_address: invoice.gst_address || "",
      products: invoice.products,
      payment_type: invoice.payment_type,
      aquakart_online_user: invoice.aquakart_online_user,
      aquakart_invoice: invoice.aquakart_invoice,
    });
    setShowModal(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget?.id) return;
    try {
      const { error } = await invoicesService.delete(deleteTarget.id);
      if (error) throw error;
      showToast("Invoice deleted successfully", "success");
      setDeleteTarget(null);
      fetchInvoices();
    } catch {
      showToast("Failed to delete invoice", "error");
    }
  };

  const handleProductSelect = (productName: string) => {
    const cleanedName = productName.trim();
    const selectedProduct = availableProducts.find(
      (product) => product.name?.toLowerCase() === cleanedName.toLowerCase(),
    );
    const selectedId = selectedProduct ? String(selectedProduct.id) : "";

    setProductForm((prev) => ({
      ...prev,
      productName: selectedProduct?.name || productName,
      productPrice: selectedProduct?.price ?? prev.productPrice,
      productId:
        selectedProduct && /^[a-f\d]{24}$/i.test(selectedId) ? selectedId : "",
      productSlug: selectedProduct?.slug || "",
      productLink: selectedProduct?.link || "",
    }));
  };

  const addProduct = () => {
    if (!productForm.productName || productForm.productPrice <= 0) return;
    if (editingProductIndex !== null) {
      const updated = [...formData.products];
      updated[editingProductIndex] = { ...productForm };
      setFormData({ ...formData, products: updated });
      setEditingProductIndex(null);
    } else {
      setFormData({
        ...formData,
        products: [...formData.products, { ...productForm }],
      });
    }
    setProductForm({ ...initialProductForm });
  };

  const editProduct = (index: number) => {
    const product = formData.products[index];
    setProductForm({
      productName: product.productName,
      productQuantity: product.productQuantity,
      productPrice: product.productPrice,
      productSerialNo: product.productSerialNo || "",
      productId: product.productId || "",
      productSlug: product.productSlug || "",
      productLink: product.productLink || "",
    });
    setEditingProductIndex(index);
  };

  const cancelEditProduct = () => {
    setProductForm({ ...initialProductForm });
    setEditingProductIndex(null);
  };

  const removeProduct = (index: number) => {
    setFormData({
      ...formData,
      products: formData.products.filter((_, i) => i !== index),
    });
    if (editingProductIndex === index) cancelEditProduct();
  };

  const exportToCsv = () => exportRows("invoices.csv", filteredInvoices, false);
  const exportToSalesCsv = () =>
    exportRows("sales_invoices.csv", filteredInvoices, true);

  const exportRows = (
    fileName: string,
    rowsSource: Invoice[],
    salesOnly: boolean,
  ) => {
    if (!rowsSource.length) {
      showToast("No invoices to export", "error");
      return;
    }
    const headers = salesOnly
      ? [
          "Invoice No",
          "Date",
          "Customer",
          "GST",
          "GST No",
          "GST Name",
          "Base Price",
          "GST (18%)",
          "Total Amount",
        ]
      : [
          "Invoice No",
          "Date",
          "Customer",
          "Phone",
          "Email",
          "Address",
          "GST",
          "PO",
          "Quotation",
          "Payment Type",
          "Delivery Date",
          "Delivered By",
          "Base Price",
          "GST (18%)",
          "Total Amount",
          "Status",
        ];

    const rows = rowsSource.map((invoice) => {
      const base = formatAmount(
        priceUtils.getBasePrice(Number(invoice.total_amount) || 0),
      );
      const gst = formatAmount(
        priceUtils.getGSTValue(Number(invoice.total_amount) || 0),
      );
      if (salesOnly) {
        return [
          invoice.invoice_no,
          formatDate(invoice.date),
          invoice.customer_name,
          invoice.gst ? "Yes" : "No",
          invoice.gst_no ?? "",
          invoice.gst_name ?? "",
          base,
          gst,
          formatAmount(Number(invoice.total_amount) || 0),
        ];
      }
      return [
        invoice.invoice_no,
        formatDate(invoice.date),
        invoice.customer_name,
        invoice.customer_phone,
        invoice.customer_email,
        invoice.customer_address,
        invoice.gst ? "Yes" : "No",
        invoice.po ? "Yes" : "No",
        invoice.quotation ? "Yes" : "No",
        invoice.payment_type,
        formatDate(invoice.delivery_date),
        invoice.delivered_by || "",
        base,
        gst,
        formatAmount(Number(invoice.total_amount) || 0),
        invoice.paid_status,
      ];
    });
    const escapeCsv = (value: string) =>
      `"${(value || "").replace(/"/g, '""')}"`;
    const csv = [
      headers.map(escapeCsv).join(","),
      ...rows.map((row) =>
        row.map((value) => escapeCsv(String(value ?? ""))).join(","),
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportToPdf = () => {
    if (!filteredInvoices.length) {
      showToast("No invoices to export", "error");
      return;
    }
    const win = window.open("", "_blank");
    if (!win) return;
    const rows = filteredInvoices
      .map(
        (invoice) =>
          `<tr><td>${invoice.invoice_no}</td><td>${formatDate(invoice.date)}</td><td>${invoice.customer_name}</td><td>${invoice.customer_phone}</td><td>${formatAmount(Number(invoice.total_amount) || 0)}</td><td>${invoice.paid_status}</td></tr>`,
      )
      .join("");
    win.document.write(
      `<html><head><title>Invoices</title><style>body{font-family:Arial;padding:24px;color:#0f172a}table{width:100%;border-collapse:collapse}th,td{border:1px solid #e2e8f0;padding:8px;font-size:12px}th{background:#f8fafc;text-align:left}</style></head><body><h2>Invoices Export</h2><table><thead><tr><th>Invoice No</th><th>Date</th><th>Customer</th><th>Phone</th><th>Amount</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></body></html>`,
    );
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
      win.close();
    }, 200);
  };

  const copySelectedLinks = async () => {
    if (!selectedInvoices.length) {
      showToast("Select at least one invoice", "error");
      return;
    }

    try {
      await navigator.clipboard.writeText(
        getInvoiceLinksText(selectedInvoices),
      );
      showToast(
        `${selectedInvoices.length} invoice link${selectedInvoices.length === 1 ? "" : "s"} copied`,
        "success",
      );
    } catch {
      showToast("Unable to copy invoice links", "error");
    }
  };

  const exportSelectedToExcel = async () => {
    if (!selectedInvoices.length) {
      showToast("Select at least one invoice", "error");
      return;
    }

    try {
      await downloadInvoicesExcel(selectedInvoices);
      showToast("Selected invoices exported to one Excel file", "success");
    } catch {
      showToast("Failed to create the Excel file", "error");
    }
  };

  const exportSelectedToPdf = () => {
    if (!selectedInvoices.length) {
      showToast("Select at least one invoice", "error");
      return;
    }

    try {
      downloadInvoicesPdf(selectedInvoices);
      showToast("Selected invoices combined into one PDF", "success");
    } catch {
      showToast("Failed to create the PDF file", "error");
    }
  };

  const importInvoicesFromAPI = async () => {
    setImporting(true);
    setImportStatus("Fetching invoices from API...");
    try {
      const response = await fetch(`${API_BASE_URL}/admin/all-invoices`);
      if (!response.ok) throw new Error("Failed to fetch invoices from API");
      const apiInvoices = await response.json();
      setImportStatus(`Found ${apiInvoices.length} invoices. Refreshing...`);
      await fetchInvoices();
      setImportStatus(
        `Import check complete. Found ${apiInvoices.length} invoices.`,
      );
      setTimeout(() => setImportStatus(""), 5000);
    } catch {
      setImportStatus("Error: Failed to import invoices");
    } finally {
      setImporting(false);
    }
  };

  return {
    showToast,
    navigate,
    invoices,
    setInvoices,
    deliveryInFlight,
    showModal,
    setShowModal,
    showViewModal,
    setShowViewModal,
    invoiceRequestState,
    setInvoiceRequestState,
    invoiceRequestError,
    setInvoiceRequestError,
    editingInvoice,
    setEditingInvoice,
    viewingInvoice,
    setViewingInvoice,
    customerMessage,
    setCustomerMessage,
    openCustomerMessage,
    deleteTarget,
    setDeleteTarget,
    loading,
    setLoading,
    importing,
    setImporting,
    importStatus,
    setImportStatus,
    availableProducts,
    setAvailableProducts,
    draftHydrated,
    setDraftHydrated,
    selectedMonth,
    setSelectedMonth,
    selectedYear,
    setSelectedYear,
    invoiceTypeFilter,
    setInvoiceTypeFilter,
    invoiceSourceFilter,
    setInvoiceSourceFilter,
    openedFilter,
    setOpenedFilter,
    enrichedFilter,
    setEnrichedFilter,
    paidFilter,
    setPaidFilter,
    deliveryFilter,
    setDeliveryFilter,
    selectMode,
    setSelectMode,
    invoiceSearch,
    setInvoiceSearch,
    invoiceView,
    setInvoiceViewState,
    calendarDay,
    setCalendarDay,
    formData,
    setFormData,
    productForm,
    setProductForm,
    editingProductIndex,
    setEditingProductIndex,
    selectedInvoiceIds,
    setSelectedInvoiceIds,
    fetchInvoices,
    fetchProducts,
    periodInvoices,
    filteredInvoices,
    statusSummary,
    enrichmentChipValue,
    setEnrichmentChip,
    statusFiltersActive,
    clearStatusFilters,
    searchedInvoices,
    today,
    calendarYear,
    calendarMonth,
    setInvoiceView,
    showCalendarMonth,
    listedInvoices,
    selectedInvoices,
    allFilteredInvoicesSelected,
    toggleAllFilteredInvoices,
    toggleInvoiceSelection,
    exitSelectMode,
    years,
    periodCounts,
    periodChoices,
    currentPeriod,
    totalValue,
    totalInvoices,
    openedInvoices,
    enrichedInvoices,
    migratedInvoices,
    migratedReviewedInvoices,
    currentInvoiceCount,
    averageSale,
    outstandingValue,
    profitOnSales,
    calculateTotal,
    buildApiPayload,
    resetForm,
    clearDraft,
    isDraftDirty,
    handleSubmit,
    handleWhatsAppSend,
    handleEmailSend,
    handleInvoiceDownload,
    openAdminView,
    openCustomerView,
    handleEdit,
    handleClone,
    handleDelete,
    handleProductSelect,
    addProduct,
    editProduct,
    cancelEditProduct,
    removeProduct,
    exportToCsv,
    exportToSalesCsv,
    exportRows,
    exportToPdf,
    copySelectedLinks,
    exportSelectedToExcel,
    exportSelectedToPdf,
    importInvoicesFromAPI,
  };
}

export type InvoicesScreen = ReturnType<typeof useInvoicesScreen>;
