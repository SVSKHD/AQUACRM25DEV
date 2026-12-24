import { useEffect, useMemo, useState } from "react";
import { useToast } from "../Toast";
import { RequestState } from "../ui/liquid";
import { productsService } from "../../services/apiService";
import {
  QuotationPayload,
  quotationsService,
} from "../../services/quotationsService";
import { usePersistentFormDraft } from "../../hooks/usePersistentFormDraft";
import { extractArrayPayload } from "../../utils/apiPayload";
import { usePreInvoiceAccess } from "../../hooks/usePreInvoiceAccess";
import {
  convertToInvoiceErrorMessage,
  relatedPreInvoiceId,
} from "../../utils/quotationPreInvoice";

import { numberFormat } from "../../utils/intlCache";

export type QuotationStatus =
  | "Draft"
  | "Sent"
  | "Accepted"
  | "Rejected"
  | "Expired"
  | "Payment Pending"
  | "Paid"
  | "Converted"
  | "Sold";

export type DbProduct = {
  id: string | number;
  name: string;
  price: number;
  sku?: string | null;
};

export type QuotationProduct = {
  productId?: string;
  productName: string;
  productDescription?: string;
  productSerialNo?: string;
  productQuantity: number;
  productPrice: number;
  productDiscount?: number;
  productTax?: number;
  productTotal?: number;
};

export type Quotation = {
  id: string;
  _id: string;
  quotationNo: string;
  date?: string;
  validUntil?: string;
  customerDetails?: {
    name?: string;
    phone?: string | number;
    email?: string;
    address?: string;
  };
  gst?: boolean;
  gstDetails?: {
    gstName?: string;
    gstNo?: string;
    gstPhone?: string | number;
    gstEmail?: string;
    gstAddress?: string;
  };
  products?: QuotationProduct[];
  subTotal?: number;
  discount?: number;
  tax?: number;
  totalAmount?: number;
  status?: QuotationStatus;
  notes?: string;
  terms?: string;
  createdAt?: string;
  // Populated by the backend once the quotation was moved to an invoice.
  convertedToInvoice?:
    | string
    | { _id?: string; invoiceNo?: string; date?: string; po?: boolean }
    | null;
  // Set once the quotation was moved to a pre-invoice (id; number stored
  // alongside since backend 049c7c5).
  convertedToPreInvoice?:
    string | { _id?: string; preInvoiceNo?: string } | null;
  convertedToPreInvoiceNo?: string | null;
  payment?: { status?: string } | null;
  whatsapp?: {
    initialSentAt?: string | null;
    lastSentAt?: string | null;
    sendCount?: number;
    followUpEnabled?: boolean;
    nextFollowUpAt?: string | null;
    followUpCount?: number;
    maxFollowUps?: number;
    followUpIntervalHours?: number;
    lastFollowUpAt?: string | null;
    lastFollowUpError?: string;
    stoppedAt?: string | null;
  };
};

export type FormState = {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerAddress: string;
  validUntil: string;
  gst: boolean;
  gstName: string;
  gstNo: string;
  gstPhone: string;
  gstEmail: string;
  gstAddress: string;
  status: QuotationStatus;
  discount: number;
  tax: number;
  notes: string;
  terms: string;
  products: QuotationProduct[];
};

export const emptyProduct = (): QuotationProduct => ({
  productId: "",
  productName: "",
  productDescription: "",
  productSerialNo: "",
  productQuantity: 1,
  productPrice: 0,
  productDiscount: 0,
  productTax: 0,
});

export const initialForm: FormState = {
  customerName: "",
  customerPhone: "",
  customerEmail: "",
  customerAddress: "",
  validUntil: "",
  gst: false,
  gstName: "",
  gstNo: "",
  gstPhone: "",
  gstEmail: "",
  gstAddress: "",
  status: "Draft",
  discount: 0,
  tax: 0,
  notes: "",
  terms:
    "Validity, installation and delivery are subject to final confirmation.",
  products: [emptyProduct()],
};

export const suggestedProducts: DbProduct[] = [
  {
    name: "Pressure Booster Pump",
    price: 0,
    id: "custom-pressure-booster-pump",
    sku: "CUSTOM",
  },
  {
    name: "Kent Auto 40L",
    price: 95000,
    id: "custom-kent-auto-40l",
    sku: "CUSTOM",
  },
  {
    name: "Kent Automatic Sandfilter",
    price: 15000,
    id: "custom-kent-auto-sandfilter",
    sku: "CUSTOM",
  },
  {
    name: "Crompton 1 HP Pump",
    price: 12000,
    id: "custom-crompton-1hp",
    sku: "CUSTOM",
  },
  {
    name: "Crompton 0.5 HP Pump",
    price: 8000,
    id: "custom-crompton-05hp",
    sku: "CUSTOM",
  },
  {
    name: "Racold Heat Pump",
    price: 12000,
    id: "custom-racold-heat-pump",
    sku: "CUSTOM",
  },
  {
    name: "Plumbing Services",
    price: 1000,
    id: "custom-plumbing-services",
    sku: "CUSTOM",
  },
];

export const statusOptions = [
  { value: "all", label: "All Status" },
  { value: "Draft", label: "Draft" },
  { value: "Sent", label: "Sent" },
  { value: "Accepted", label: "Accepted" },
  { value: "Rejected", label: "Rejected" },
  { value: "Expired", label: "Expired" },
  { value: "Payment Pending", label: "Payment Pending" },
  { value: "Paid", label: "Paid" },
  { value: "Converted", label: "Converted" },
  { value: "Sold", label: "Sold" },
];

export const paidStatusOptions = [
  { label: "Unpaid", value: "unpaid" },
  { label: "Partial", value: "partial" },
  { label: "Paid", value: "paid" },
];

export const paymentTypeOptions = [
  { label: "Cash", value: "cash" },
  { label: "Card", value: "card" },
  { label: "UPI", value: "upi" },
  { label: "Bank Transfer", value: "bank_transfer" },
];

export type MoveTarget = { quotation: Quotation; po: boolean };

export const linkedInvoice = (quotation: Quotation) =>
  quotation.convertedToInvoice &&
  typeof quotation.convertedToInvoice === "object"
    ? quotation.convertedToInvoice
    : quotation.convertedToInvoice
      ? { _id: quotation.convertedToInvoice }
      : null;

export const quotationStatusOptions = statusOptions.filter(
  (option) => option.value !== "all",
);

export const normalizeNumber = (value: unknown) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

export const normalizePrice = (value: unknown) => {
  if (typeof value === "number") return value;
  if (value === undefined || value === null) return 0;
  const parsed = parseFloat(String(value).replace(/[^\d.]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
};

export const formatCurrency = (value?: number) =>
  numberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

export const formatDate = (value?: string) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN");
};

export const statusClass = (status?: string) => {
  if (["Accepted", "Paid", "Converted", "Sold"].includes(status || ""))
    return "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300";
  if (["Sent", "Payment Pending"].includes(status || ""))
    return "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300";
  if (["Rejected", "Expired"].includes(status || ""))
    return "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300";
  return "bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300";
};

export const isMongoObjectId = (value?: string) =>
  Boolean(value && /^[a-f\d]{24}$/i.test(value));

export const normalizeQuotation = (item: any): Quotation => ({
  ...item,
  id: item._id || item.id,
  _id: item._id || item.id,
  products: Array.isArray(item.products) ? item.products : [],
  totalAmount: normalizeNumber(item.totalAmount),
  subTotal: normalizeNumber(item.subTotal),
  discount: normalizeNumber(item.discount),
  tax: normalizeNumber(item.tax),
});

export const mapFormToPayload = (form: FormState): QuotationPayload => ({
  validUntil: form.validUntil || undefined,
  customerDetails: {
    name: form.customerName.trim(),
    phone: form.customerPhone.trim(),
    email: form.customerEmail.trim(),
    address: form.customerAddress.trim(),
  },
  gst: form.gst,
  gstDetails: form.gst
    ? {
        gstName: form.gstName.trim(),
        gstNo: form.gstNo.trim(),
        gstPhone: form.gstPhone.trim(),
        gstEmail: form.gstEmail.trim(),
        gstAddress: form.gstAddress.trim(),
      }
    : undefined,
  products: form.products.map((product) => ({
    productId: isMongoObjectId(product.productId)
      ? product.productId
      : undefined,
    productName: product.productName.trim(),
    productDescription: product.productDescription?.trim(),
    productSerialNo: product.productSerialNo?.trim(),
    productQuantity: normalizeNumber(product.productQuantity) || 1,
    productPrice: normalizeNumber(product.productPrice),
    productDiscount: normalizeNumber(product.productDiscount),
    productTax: normalizeNumber(product.productTax),
  })),
  discount: normalizeNumber(form.discount),
  tax: normalizeNumber(form.tax),
  notes: form.notes.trim(),
  terms: form.terms.trim(),
  status: form.status,
});

export const mapQuotationToForm = (quotation: Quotation): FormState => ({
  customerName: quotation.customerDetails?.name || "",
  customerPhone: String(quotation.customerDetails?.phone || ""),
  customerEmail: quotation.customerDetails?.email || "",
  customerAddress: quotation.customerDetails?.address || "",
  validUntil: quotation.validUntil ? quotation.validUntil.slice(0, 10) : "",
  gst: Boolean(quotation.gst),
  gstName: quotation.gstDetails?.gstName || "",
  gstNo: quotation.gstDetails?.gstNo || "",
  gstPhone: String(quotation.gstDetails?.gstPhone || ""),
  gstEmail: quotation.gstDetails?.gstEmail || "",
  gstAddress: quotation.gstDetails?.gstAddress || "",
  status: quotation.status || "Draft",
  discount: normalizeNumber(quotation.discount),
  tax: normalizeNumber(quotation.tax),
  notes: quotation.notes || "",
  terms: quotation.terms || "",
  products: quotation.products?.length
    ? quotation.products.map((product) => ({
        productId: product.productId || "",
        productName: product.productName || "",
        productDescription: product.productDescription || "",
        productSerialNo: product.productSerialNo || "",
        productQuantity: normalizeNumber(product.productQuantity) || 1,
        productPrice: normalizeNumber(product.productPrice),
        productDiscount: normalizeNumber(product.productDiscount),
        productTax: normalizeNumber(product.productTax),
      }))
    : [emptyProduct()],
});

/**
 * State, loaders and handlers of the Quotations screen, shared by the classic
 * QuotationsTab and the new UI (src/newui/billing), so both behave the same.
 */
export function useQuotationsScreen({
  openId,
  onOpenHandled,
  onOpenPreInvoice,
}: {
  /** Quotation to open on arrival (from ?quotation=...). */
  openId?: string | null;
  onOpenHandled?: () => void;
  onOpenPreInvoice?: (preInvoiceId: string) => void;
} = {}) {
  const { showToast } = useToast();
  const preInvoiceAccess = usePreInvoiceAccess();
  // "Move to pre-invoice" row action opens the view drawer with the confirm shown.
  const [startPreInvoiceMove, setStartPreInvoiceMove] = useState(false);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [availableProducts, setAvailableProducts] =
    useState<DbProduct[]>(suggestedProducts);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [form, setForm] = useState<FormState>(initialForm);
  const [editingQuotation, setEditingQuotation] = useState<Quotation | null>(
    null,
  );
  const [viewingQuotation, setViewingQuotation] = useState<Quotation | null>(
    null,
  );
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [moveTarget, setMoveTarget] = useState<MoveTarget | null>(null);
  const [movePaidStatus, setMovePaidStatus] = useState("unpaid");
  const [movePaymentType, setMovePaymentType] = useState("cash");
  const [moveState, setMoveState] = useState<RequestState>("idle");
  const [moveError, setMoveError] = useState<string | null>(null);
  const [movePreInvoiceId, setMovePreInvoiceId] = useState<string | null>(null);
  const quotationDraft = usePersistentFormDraft({
    key: `quotations:${editingQuotation?._id || editingQuotation?.id || "create"}`,
    value: form,
    onRestore: setForm,
    enabled: isFormOpen,
  });

  const totals = useMemo(
    () =>
      quotations.reduce(
        (acc, quotation) => {
          acc.count += 1;
          acc.value += normalizeNumber(quotation.totalAmount);
          if (quotation.status === "Draft") acc.drafts += 1;
          if (quotation.status === "Accepted") acc.accepted += 1;
          return acc;
        },
        { count: 0, value: 0, drafts: 0, accepted: 0 },
      ),
    [quotations],
  );

  const productsTotal = useMemo(
    () =>
      form.products.reduce((sum, product) => {
        const qty = normalizeNumber(product.productQuantity);
        const price = normalizeNumber(product.productPrice);
        const discount = normalizeNumber(product.productDiscount);
        const tax = normalizeNumber(product.productTax);
        return sum + Math.max(qty * price - discount, 0) + tax;
      }, 0),
    [form.products],
  );

  const grandTotal =
    Math.max(productsTotal - normalizeNumber(form.discount), 0) +
    normalizeNumber(form.tax);

  const fetchProducts = async () => {
    const { data, error } = await productsService.getAll();
    if (error || !data) {
      setAvailableProducts(suggestedProducts);
      return;
    }

    const payload = data as any;
    const candidates = [
      payload?.data?.products,
      payload?.data?.data,
      payload?.data,
      payload?.products,
      payload,
    ];
    const rawProducts = candidates.find((item) => Array.isArray(item)) || [];
    const normalized: DbProduct[] = rawProducts
      .map((product: any, index: number) => {
        const discountedPrice =
          product.discountPriceStatus || product.discount_price_status
            ? (product.discountPrice ?? product.discount_price)
            : undefined;
        return {
          id:
            product.id ??
            product._id ??
            product.product_id ??
            product.sku ??
            `product-${index}`,
          name:
            product.name ??
            product.title ??
            product.product_name ??
            product.productName ??
            "",
          price: normalizePrice(
            discountedPrice ??
              product.price ??
              product.selling_price ??
              product.salePrice ??
              product.mrp ??
              0,
          ),
          sku:
            product.sku ??
            product.sku_code ??
            product.skuCode ??
            product.code ??
            null,
        };
      })
      .filter((product: DbProduct) => product.name);

    const uniqueProducts = [...suggestedProducts, ...normalized].filter(
      (product, index, list) =>
        index ===
        list.findIndex(
          (item) => item.name.toLowerCase() === product.name.toLowerCase(),
        ),
    );
    setAvailableProducts(uniqueProducts);
  };

  const fetchQuotations = async () => {
    setLoading(true);
    const response = await quotationsService.getAll({
      page: 1,
      limit: 100,
      search,
      status: statusFilter === "all" ? undefined : statusFilter,
    });
    setLoading(false);

    if (response.error) {
      showToast(response.error, "error");
      return;
    }

    const list = extractArrayPayload<any>(response.data);
    setQuotations(list.map(normalizeQuotation));
  };

  useEffect(() => {
    fetchProducts();
    fetchQuotations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchQuotations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  // Opened from a pre-invoice (?quotation=<id>).
  useEffect(() => {
    if (!openId) return;
    let active = true;
    void quotationsService.getById(openId).then((response) => {
      if (!active) return;
      onOpenHandled?.();
      const body = response.data as { data?: unknown } | undefined;
      const raw =
        body && typeof body === "object" && "data" in body ? body.data : body;
      if (response.error || !raw) {
        showToast(response.error || "Quotation not found", "error");
        return;
      }
      setStartPreInvoiceMove(false);
      setViewingQuotation(normalizeQuotation(raw));
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId]);

  const handleMovedToPreInvoice = (preInvoiceId: string) => {
    setViewingQuotation(null);
    fetchQuotations();
    onOpenPreInvoice?.(preInvoiceId);
  };

  const openCreate = () => {
    setEditingQuotation(null);
    setForm({ ...initialForm, products: [emptyProduct()] });
    setIsFormOpen(true);
  };

  const openEdit = (quotation: Quotation) => {
    const invoice = linkedInvoice(quotation);
    if (invoice) {
      showToast(
        invoice.invoiceNo
          ? `This quotation was moved to invoice ${invoice.invoiceNo} and can't be edited`
          : "This quotation was moved to an invoice and can't be edited",
        "info",
      );
      return;
    }
    setEditingQuotation(quotation);
    setForm(mapQuotationToForm(quotation));
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
  };

  const clearQuotationDraft = async () => {
    await quotationDraft.clearDraft();
    setForm(
      editingQuotation
        ? mapQuotationToForm(editingQuotation)
        : { ...initialForm, products: [emptyProduct()] },
    );
    showToast("Quotation draft cleared", "success");
  };

  const openQuotationLink = (quotation: Quotation) => {
    const quotationId = quotation._id || quotation.id;
    if (!quotationId) {
      showToast("Quotation id missing", "error");
      return;
    }
    window.open(`/quotation/${quotationId}`, "_blank", "noopener,noreferrer");
  };

  const sendQuotation = async (quotation: Quotation) => {
    const quotationId = quotation._id || quotation.id;
    if (!quotationId) {
      showToast("Quotation id missing", "error");
      return;
    }

    setSendingId(quotationId);
    const sendResponse = await quotationsService.sendQuotationLink(quotation);

    if (sendResponse.error) {
      setSendingId(null);
      showToast(sendResponse.error, "error");
      return;
    }

    setSendingId(null);
    showToast(
      "Quotation sent on WhatsApp and follow-up automation scheduled",
      "success",
    );
    fetchQuotations();
  };

  const sendFollowUpNow = async (quotation: Quotation) => {
    const quotationId = quotation._id || quotation.id;
    if (!quotationId) {
      showToast("Quotation id missing", "error");
      return;
    }

    setSendingId(quotationId);
    const response = await quotationsService.sendFollowUpNow(quotationId);
    setSendingId(null);

    if (response.error) {
      showToast(response.error, "error");
      return;
    }

    showToast("Quotation follow-up sent on WhatsApp", "success");
    fetchQuotations();
  };

  const updateProduct = (
    index: number,
    key: keyof QuotationProduct,
    value: string | number,
  ) => {
    setForm((current) => ({
      ...current,
      products: current.products.map((product, productIndex) =>
        productIndex === index ? { ...product, [key]: value } : product,
      ),
    }));
  };

  const handleProductSelect = (index: number, productName: string) => {
    const cleanedName = productName.trim();
    const selectedProduct = availableProducts.find(
      (product) => product.name?.toLowerCase() === cleanedName.toLowerCase(),
    );

    setForm((current) => ({
      ...current,
      products: current.products.map((product, productIndex) =>
        productIndex === index
          ? {
              ...product,
              productId:
                selectedProduct && isMongoObjectId(String(selectedProduct.id))
                  ? String(selectedProduct.id)
                  : "",
              productName: selectedProduct?.name || cleanedName,
              productPrice: selectedProduct?.price || product.productPrice || 0,
              productSerialNo:
                selectedProduct?.sku && selectedProduct.sku !== "CUSTOM"
                  ? selectedProduct.sku
                  : product.productSerialNo || "",
            }
          : product,
      ),
    }));
  };

  const addProduct = () => {
    setForm((current) => ({
      ...current,
      products: [...current.products, emptyProduct()],
    }));
    showToast(
      "New product row added. You can select from list or type any product.",
      "success",
    );
  };

  const addSuggestedProduct = (suggestion: DbProduct) => {
    setForm((current) => ({
      ...current,
      products: [
        ...current.products,
        {
          ...emptyProduct(),
          productName: suggestion.name,
          productPrice: suggestion.price,
          productSerialNo:
            suggestion.sku && suggestion.sku !== "CUSTOM" ? suggestion.sku : "",
          productId: isMongoObjectId(String(suggestion.id))
            ? String(suggestion.id)
            : "",
        },
      ],
    }));
    showToast(`${suggestion.name} added`, "success");
  };

  const removeProduct = (index: number) => {
    setForm((current) => ({
      ...current,
      products:
        current.products.length === 1
          ? [emptyProduct()]
          : current.products.filter(
              (_, productIndex) => productIndex !== index,
            ),
    }));
  };

  const saveQuotation = async () => {
    if (!form.customerName.trim() || !form.customerPhone.trim()) {
      showToast("Customer name and phone are required", "error");
      return;
    }

    const incompleteIndex = form.products.findIndex(
      (product) => !product.productName.trim(),
    );
    if (incompleteIndex >= 0) {
      showToast(`Product ${incompleteIndex + 1} name is required`, "error");
      return;
    }

    setSaving(true);
    const payload = mapFormToPayload(form);
    const response = editingQuotation
      ? await quotationsService.update(editingQuotation._id, payload)
      : await quotationsService.create(payload);
    setSaving(false);

    if (response.error) {
      showToast(response.error, "error");
      return;
    }

    showToast(
      editingQuotation ? "Quotation updated" : "Quotation created",
      "success",
    );
    setIsFormOpen(false);
    await quotationDraft.clearDraft();
    setEditingQuotation(null);
    setForm({ ...initialForm, products: [emptyProduct()] });
    fetchQuotations();
  };

  const deleteQuotation = async (quotation: Quotation) => {
    if (!window.confirm(`Delete quotation ${quotation.quotationNo}?`)) return;
    const response = await quotationsService.delete(quotation._id);
    if (response.error) {
      showToast(response.error, "error");
      return;
    }
    showToast("Quotation deleted", "success");
    fetchQuotations();
  };

  const openMove = (quotation: Quotation, po: boolean) => {
    setMoveTarget({ quotation, po });
    setMovePaidStatus("unpaid");
    setMovePaymentType("cash");
    setMoveState("idle");
    setMoveError(null);
    setMovePreInvoiceId(null);
  };

  const closeMove = () => {
    if (moveState === "loading") return;
    setMoveTarget(null);
  };

  const moveToInvoice = async () => {
    if (!moveTarget) return;
    const { quotation, po } = moveTarget;
    setMoveState("loading");
    setMoveError(null);
    const response = await quotationsService.convertToInvoice(quotation._id, {
      po,
      paidStatus: movePaidStatus,
      paymentType: movePaymentType,
    });
    if (response.error) {
      const message = convertToInvoiceErrorMessage(response);
      setMoveState("error");
      setMoveError(message);
      setMovePreInvoiceId(
        response.code === "QUOTATION_MOVED_TO_PRE_INVOICE"
          ? relatedPreInvoiceId(response)
          : null,
      );
      showToast(message, "error");
      return;
    }

    const body = (response.data || {}) as {
      message?: string;
      alreadyCreated?: boolean;
      quotationUpdated?: boolean;
      data?: { quotation?: unknown; invoice?: { invoiceNo?: string } };
    };
    const invoiceNo = body.data?.invoice?.invoiceNo;
    if (body.data?.quotation) {
      const updated = normalizeQuotation(body.data.quotation);
      setQuotations((current) =>
        current.map((item) => (item._id === updated._id ? updated : item)),
      );
      setViewingQuotation((current) =>
        current && current._id === updated._id ? updated : current,
      );
    }
    setMoveState("success");
    setMoveTarget(null);
    if (body.quotationUpdated === false) {
      showToast(
        body.message || "Invoice created; quotation not marked as Sold",
        "info",
      );
    } else if (body.alreadyCreated) {
      showToast(
        `Already moved to invoice${invoiceNo ? ` ${invoiceNo}` : ""}`,
        "info",
      );
    } else {
      showToast(
        `${po ? "PO invoice" : "Invoice"}${invoiceNo ? ` ${invoiceNo}` : ""} created · quotation marked as Sold`,
        "success",
      );
    }
  };

  const changeStatus = async (quotation: Quotation, status: string) => {
    if (status === "Sent") {
      await sendQuotation(quotation);
      return;
    }

    const response = await quotationsService.updateStatus(
      quotation._id,
      status,
    );
    if (response.error) {
      showToast(response.error, "error");
      return;
    }
    showToast("Status updated", "success");
    fetchQuotations();
  };

  return {
    showToast,
    preInvoiceAccess,
    startPreInvoiceMove,
    setStartPreInvoiceMove,
    quotations,
    setQuotations,
    availableProducts,
    setAvailableProducts,
    loading,
    setLoading,
    saving,
    setSaving,
    sendingId,
    setSendingId,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    form,
    setForm,
    editingQuotation,
    setEditingQuotation,
    viewingQuotation,
    setViewingQuotation,
    isFormOpen,
    setIsFormOpen,
    moveTarget,
    setMoveTarget,
    movePaidStatus,
    setMovePaidStatus,
    movePaymentType,
    setMovePaymentType,
    moveState,
    setMoveState,
    moveError,
    setMoveError,
    movePreInvoiceId,
    setMovePreInvoiceId,
    quotationDraft,
    totals,
    productsTotal,
    grandTotal,
    fetchProducts,
    fetchQuotations,
    handleMovedToPreInvoice,
    openCreate,
    openEdit,
    closeForm,
    clearQuotationDraft,
    openQuotationLink,
    sendQuotation,
    sendFollowUpNow,
    updateProduct,
    handleProductSelect,
    addProduct,
    addSuggestedProduct,
    removeProduct,
    saveQuotation,
    deleteQuotation,
    openMove,
    closeMove,
    moveToInvoice,
    changeStatus,
    openId,
    onOpenHandled,
    onOpenPreInvoice,
  };
}

export type QuotationsScreen = ReturnType<typeof useQuotationsScreen>;
export type QuotationsScreenProps = Parameters<typeof useQuotationsScreen>[0];
