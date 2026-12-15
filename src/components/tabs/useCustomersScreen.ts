import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useToast } from "../Toast";
import { useKeyboardShortcut } from "../../hooks/useKeyboardShortcut";
import { usePersistentFormDraft } from "../../hooks/usePersistentFormDraft";
import { customerProfilesService } from "../../services/customerProfilesService";
import type { CustomerSource } from "../../services/customerProfilesService";

// Customers: online ecommerce users and offline invoice customers. State,
// loading, search, paging and every save/delete, shared by the classic
// CustomersTab and the new UI screen.

export type CustomerSourceTab = "online" | "offline";
export type SourceTab = CustomerSourceTab;
export type DialogTab =
  | "profile"
  | "addresses"
  | "orders"
  | "invoices"
  | "reviews";

export type CustomerProfile = {
  id: string;
  key: string;
  source: SourceTab;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  alternativeEmail: string;
  phone: string;
  address: string;
  dob: string;
  role: string;
  isEmailVerfied: boolean;
  ismobileLoginConfirmation: boolean;
  gstDetails: any;
  selectedAddress: any;
  createdAt: string;
  totalSpent: number;
  ordersCount: number;
  invoicesCount: number;
  reviewsCount: number;
  invoiceLoginLinked: boolean;
  invoiceProfileEnrichedAt: string;
  addresses: any[];
  orders: any[];
  invoices: any[];
  reviews: any[];
  raw: any;
};

export type UserCrudForm = {
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  alternativeEmail: string;
  phone: string;
  dob: string;
  role: string;
  isEmailVerfied: boolean;
  ismobileLoginConfirmation: boolean;
  address: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  gstNo: string;
  gstEmail: string;
  gstPhone: string;
  gstAddres: string;
};

export type AddressForm = {
  street: string;
  city: string;
  state: string;
  postalCode: string;
  makeSelected: boolean;
};

export type ReviewForm = {
  productId: string;
  invoiceId: string;
  rating: number;
  comment: string;
  name: string;
};

export const emptyUserForm: UserCrudForm = {
  name: "",
  firstName: "",
  lastName: "",
  email: "",
  alternativeEmail: "",
  phone: "",
  dob: "",
  role: "2",
  isEmailVerfied: false,
  ismobileLoginConfirmation: false,
  address: "",
  street: "",
  city: "",
  state: "",
  postalCode: "",
  gstNo: "",
  gstEmail: "",
  gstPhone: "",
  gstAddres: "",
};

export const emptyAddressForm: AddressForm = {
  street: "",
  city: "",
  state: "",
  postalCode: "",
  makeSelected: false,
};

export const emptyReviewForm: ReviewForm = {
  productId: "",
  invoiceId: "",
  rating: 5,
  comment: "",
  name: "",
};

export const ROLE_LABELS: Record<string, string> = {
  "1": "Admin",
  "2": "Customer",
  "3": "Staff",
};

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";

export const text = (...values: any[]) =>
  values
    .find(
      (value) =>
        value !== undefined && value !== null && String(value).trim() !== "",
    )
    ?.toString() || "";

export const money = (...values: any[]) =>
  Number(values.find((value) => Number(value) > 0) || 0);

export const safeDate = (value?: string) =>
  value ? String(value).split("T")[0] : "-";

export const formatINR = (value: number) =>
  Number(value || 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });

export const getArray = (raw: any, ...keys: string[]) => {
  for (const key of keys) {
    if (Array.isArray(raw?.[key])) return raw[key];
  }
  return [];
};

export const unwrapArray = (payload: any): any[] => {
  const body = payload?.data ?? payload ?? {};
  if (Array.isArray(body)) return body;
  if (Array.isArray(body.data)) return body.data;
  if (Array.isArray(body.customers)) return body.customers;
  if (Array.isArray(body.profiles)) return body.profiles;
  if (Array.isArray(body.items)) return body.items;
  return [];
};

export const unwrapObject = (payload: any): any => {
  const body = payload?.data ?? payload ?? {};
  return body.data || body.profile || body.customer || body.user || body;
};

/** Full one-line address: street (or line1/line2), city, state, PIN. */
export const addressText = (address: any) => {
  if (!address) return "";
  if (typeof address === "string") return address;
  const street = text(
    address.street,
    address.address,
    [address.line1, address.line2].filter(Boolean).join(", "),
  );
  return [
    street,
    address.city,
    address.state,
    text(address.postalCode, address.pincode),
  ]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(", ");
};

export const profileAddressText = (raw: any) => {
  const selected = raw?.selectedAddress || raw?.customer?.selectedAddress;
  const firstAddress = Array.isArray(raw?.addresses) ? raw.addresses[0] : null;
  return text(
    addressText(selected),
    addressText(firstAddress),
    raw?.address,
    raw?.customerDetails?.address,
  );
};

export const getOrderId = (order: any) =>
  text(
    order.order_no,
    order.orderNumber,
    order.orderId,
    order.invoice_no,
    order.id,
    order._id,
  );
export const getInvoiceId = (invoice: any) =>
  text(
    invoice.invoiceNo,
    invoice.invoice_no,
    invoice.invoiceNumber,
    invoice.id,
    invoice._id,
  );
export const getReviewId = (review: any) =>
  text(
    review.id,
    review._id,
    review.reviewId,
    review.invoiceId,
    review.invoice_id,
  );
export const getProductName = (item: any) =>
  text(
    item.productName,
    item.name,
    item.title,
    item.product?.title,
    item.productId?.title,
    "Product",
  );
export const getQuantity = (item: any) =>
  Number(item.productQuantity || item.quantity || item.qty || 1);
export const getPrice = (item: any) =>
  Number(item.productPrice || item.price || item.salePrice || 0);

export const normalizeProfile = (
  raw: any,
  fallbackSource: SourceTab,
): CustomerProfile => {
  const customer = raw.customer || raw;
  const source =
    (raw.source || raw.customerSource || fallbackSource) === "offline"
      ? "offline"
      : "online";
  const firstName = text(customer.firstName, raw.firstName);
  const lastName = text(customer.lastName, raw.lastName);
  const email = text(customer.email, raw.email, raw.customerDetails?.email);
  const phone = text(customer.phone, raw.phone, raw.customerDetails?.phone);
  const orders = getArray(raw, "orders", "aquaOrders", "ecomOrders");
  const invoices = getArray(raw, "invoices", "invoiceHistory", "aquaInvoices");
  const reviews = getArray(raw, "reviews", "productReviews");
  const addresses = getArray(raw, "addresses");
  const id = text(
    raw.id,
    raw._id,
    customer._id,
    raw.userId,
    raw.customerId,
    raw.key,
    phone,
    email,
  );
  const name = text(
    raw.name,
    [firstName, lastName].filter(Boolean).join(" "),
    raw.customerDetails?.name,
    email,
    phone,
  );

  return {
    id,
    key: text(raw.key, source === "offline" ? phone || email || id : id),
    source,
    name,
    firstName,
    lastName,
    email,
    alternativeEmail: text(customer.alternativeEmail, raw.alternativeEmail),
    phone,
    address: profileAddressText(raw),
    dob: text(customer.dob, raw.dob),
    role: text(customer.role, raw.role, "2"),
    isEmailVerfied: Boolean(customer.isEmailVerfied ?? raw.isEmailVerfied),
    ismobileLoginConfirmation: Boolean(
      customer.ismobileLoginConfirmation ?? raw.ismobileLoginConfirmation,
    ),
    gstDetails: customer.gstDetails || raw.gstDetails || {},
    selectedAddress: customer.selectedAddress || raw.selectedAddress || null,
    createdAt: text(
      customer.createdAt,
      raw.created_at,
      raw.createdAt,
      raw.date,
    ),
    totalSpent: money(
      raw.totalSpent,
      raw.total_revenue,
      raw.total_amount,
      raw.stats?.totalSpent,
    ),
    ordersCount: Number(
      raw.ordersCount ?? raw.stats?.ordersCount ?? orders.length ?? 0,
    ),
    invoicesCount: Number(
      raw.invoicesCount ?? raw.stats?.invoicesCount ?? invoices.length ?? 0,
    ),
    reviewsCount: Number(
      raw.reviewsCount ?? raw.stats?.reviewsCount ?? reviews.length ?? 0,
    ),
    invoiceLoginLinked: Boolean(
      customer.firebaseUid ||
      customer.isGoogleLogin ||
      customer.invoiceProfileEnrichedAt ||
      raw.invoiceLoginLinked,
    ),
    invoiceProfileEnrichedAt: text(
      customer.invoiceProfileEnrichedAt,
      raw.invoiceProfileEnrichedAt,
    ),
    addresses,
    orders,
    invoices,
    reviews,
    raw,
  };
};

export const normalizeDetail = (
  raw: any,
  current: CustomerProfile,
): CustomerProfile => {
  const base = normalizeProfile({ ...current.raw, ...raw }, current.source);
  return {
    ...current,
    ...base,
    id: current.id || base.id,
    key: current.key || base.key,
    source: current.source,
    addresses: getArray(raw, "addresses") || current.addresses,
    orders: getArray(raw, "orders", "aquaOrders", "ecomOrders"),
    invoices: getArray(raw, "invoices", "invoiceHistory", "aquaInvoices"),
    reviews: getArray(raw, "reviews", "productReviews"),
    raw: { ...current.raw, ...raw },
  };
};

/**
 * Everything the Customers screen does, for one customer source.
 */
export function useCustomersScreen(activeSource: CustomerSourceTab) {
  const { showToast } = useToast();
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] =
    useState<CustomerProfile | null>(null);
  const [dialogTab, setDialogTab] = useState<DialogTab>("profile");
  const [showUserForm, setShowUserForm] = useState(false);
  const [editingCustomer, setEditingCustomer] =
    useState<CustomerProfile | null>(null);
  const [userForm, setUserForm] = useState<UserCrudForm>(emptyUserForm);
  const [addressForm, setAddressForm] = useState<AddressForm>(emptyAddressForm);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [reviewForm, setReviewForm] = useState<ReviewForm>(emptyReviewForm);
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);

  const userDraft = usePersistentFormDraft({
    key: `customers:${activeSource}:${editingCustomer?.id || editingCustomer?.key || "create"}`,
    value: userForm,
    onRestore: setUserForm,
    enabled: showUserForm,
  });
  const addressDraft = usePersistentFormDraft({
    key: `customer-address:${selectedCustomer?.id || selectedCustomer?.key || "none"}:${editingAddressId || "create"}`,
    value: addressForm,
    onRestore: setAddressForm,
    enabled: Boolean(selectedCustomer && dialogTab === "addresses"),
  });
  const reviewDraft = usePersistentFormDraft({
    key: `customer-review:${selectedCustomer?.id || selectedCustomer?.key || "none"}:${editingReviewId || "create"}`,
    value: reviewForm,
    onRestore: setReviewForm,
    enabled: Boolean(selectedCustomer && dialogTab === "reviews"),
  });

  useKeyboardShortcut(
    "Escape",
    () => {
      setShowUserForm(false);
      setSelectedCustomer(null);
    },
    showUserForm || !!selectedCustomer,
  );

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => window.clearTimeout(id);
  }, [searchQuery]);

  const loadCustomers = async (source: SourceTab = activeSource) => {
    setLoading(true);
    const response: any = await customerProfilesService.list({
      source: source as CustomerSource,
      search: debouncedSearch,
    });
    if (response.error) {
      setCustomers([]);
      showToast(response.error || "Failed to load customers", "error");
      setLoading(false);
      return;
    }
    setCustomers(
      unwrapArray(response.data).map((item) => normalizeProfile(item, source)),
    );
    setLoading(false);
  };

  useEffect(() => {
    loadCustomers(activeSource);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSource, debouncedSearch]);

  const filteredCustomers = useMemo(() => {
    const query = debouncedSearch.toLowerCase();
    if (!query) return customers;
    return customers.filter((customer) =>
      [
        customer.name,
        customer.firstName,
        customer.lastName,
        customer.email,
        customer.phone,
        customer.address,
        customer.key,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [customers, debouncedSearch]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredCustomers.length / pageSize),
  );
  const paginatedCustomers = filteredCustomers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const firstResult = filteredCustomers.length
    ? (currentPage - 1) * pageSize + 1
    : 0;
  const lastResult = Math.min(currentPage * pageSize, filteredCustomers.length);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeSource, debouncedSearch, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const openDetails = async (
    customer: CustomerProfile,
    tab: DialogTab = "profile",
  ) => {
    setSelectedCustomer(customer);
    setDialogTab(tab);
    setDetailLoading(true);
    const response: any =
      customer.source === "online"
        ? await customerProfilesService.getOnline(customer.id)
        : await customerProfilesService.getOffline(customer.key);
    if (response.error) {
      showToast(response.error || "Failed to load profile", "error");
      setDetailLoading(false);
      return;
    }
    const detail = normalizeDetail(unwrapObject(response.data), customer);
    setSelectedCustomer(detail);
    setCustomers((prev) =>
      prev.map((item) => (item.id === customer.id ? detail : item)),
    );
    setDetailLoading(false);
  };

  const openCreate = () => {
    setEditingCustomer(null);
    setUserForm(emptyUserForm);
    setShowUserForm(true);
  };

  const openEdit = (customer: CustomerProfile) => {
    const selectedAddress = customer.selectedAddress || {};
    const gst = customer.gstDetails || {};
    setEditingCustomer(customer);
    setUserForm({
      name: customer.name,
      firstName: customer.firstName || customer.name.split(" ")[0] || "",
      lastName:
        customer.lastName || customer.name.split(" ").slice(1).join(" "),
      email: customer.email,
      alternativeEmail: customer.alternativeEmail,
      phone: customer.phone,
      dob: safeDate(customer.dob) === "-" ? "" : safeDate(customer.dob),
      role: customer.role || "2",
      isEmailVerfied: customer.isEmailVerfied,
      ismobileLoginConfirmation: customer.ismobileLoginConfirmation,
      address: customer.address,
      street: text(selectedAddress.street, customer.address),
      city: text(selectedAddress.city),
      state: text(selectedAddress.state),
      postalCode: text(selectedAddress.postalCode),
      gstNo: text(gst.gstNo),
      gstEmail: text(gst.gstEmail),
      gstPhone: text(gst.gstPhone),
      gstAddres: text(gst.gstAddres),
    });
    setShowUserForm(true);
  };

  const buildUserPayload = () => {
    if ((editingCustomer?.source || activeSource) === "offline") {
      return {
        name: userForm.name,
        email: userForm.email,
        phone: userForm.phone,
        address:
          userForm.address ||
          [userForm.street, userForm.city, userForm.state, userForm.postalCode]
            .filter(Boolean)
            .join(", "),
      };
    }

    return {
      firstName: userForm.firstName,
      lastName: userForm.lastName,
      email: userForm.email,
      phone: userForm.phone,
      alternativeEmail: userForm.alternativeEmail,
      dob: userForm.dob,
      role: userForm.role,
      isEmailVerfied: userForm.isEmailVerfied,
      ismobileLoginConfirmation: userForm.ismobileLoginConfirmation,
      selectedAddress: {
        street: userForm.street || userForm.address,
        city: userForm.city,
        state: userForm.state,
        postalCode: userForm.postalCode,
      },
      gstDetails: {
        gstNo: userForm.gstNo,
        gstEmail: userForm.gstEmail,
        gstPhone: userForm.gstPhone,
        gstAddres: userForm.gstAddres,
      },
    };
  };

  const saveUser = async (event?: FormEvent) => {
    event?.preventDefault();
    const payload = buildUserPayload();
    const response: any = editingCustomer
      ? editingCustomer.source === "online"
        ? await customerProfilesService.updateOnline(
            editingCustomer.id,
            payload,
          )
        : await customerProfilesService.updateOffline(
            editingCustomer.key,
            payload,
          )
      : activeSource === "online"
        ? await customerProfilesService.createOnline(payload)
        : await customerProfilesService.createOffline(payload);

    if (response.error) {
      showToast(response.error || "Failed to save customer", "error");
      return;
    }
    showToast(
      editingCustomer ? "Customer updated" : "Customer created",
      "success",
    );
    setShowUserForm(false);
    await userDraft.clearDraft();
    setEditingCustomer(null);
    setUserForm(emptyUserForm);
    await loadCustomers(activeSource);
  };

  const deleteProfile = async (customer: CustomerProfile) => {
    const message =
      customer.source === "offline"
        ? "Delete this offline customer and matching invoices?"
        : "Delete this online ecommerce user?";
    if (!confirm(message)) return;
    const response: any =
      customer.source === "online"
        ? await customerProfilesService.deleteOnline(customer.id)
        : await customerProfilesService.deleteOffline(customer.key);
    if (response.error) {
      showToast(response.error || "Failed to delete customer", "error");
      return;
    }
    showToast("Customer deleted", "success");
    setSelectedCustomer(null);
    await loadCustomers(activeSource);
  };

  const refreshSelected = async () => {
    if (selectedCustomer) await openDetails(selectedCustomer, dialogTab);
  };

  const saveAddress = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!selectedCustomer || selectedCustomer.source !== "online") return;
    const response: any = editingAddressId
      ? await customerProfilesService.updateOnlineAddress(
          selectedCustomer.id,
          editingAddressId,
          addressForm,
        )
      : await customerProfilesService.createOnlineAddress(
          selectedCustomer.id,
          addressForm,
        );
    if (response.error) {
      showToast(response.error || "Failed to save address", "error");
      return;
    }
    showToast(
      editingAddressId ? "Address updated" : "Address added",
      "success",
    );
    await addressDraft.clearDraft();
    setAddressForm(emptyAddressForm);
    setEditingAddressId(null);
    await refreshSelected();
  };

  const editAddress = (address: any) => {
    setEditingAddressId(text(address.id, address._id));
    setAddressForm({
      street: text(address.street, address.address, address.line1),
      city: text(address.city),
      state: text(address.state),
      postalCode: text(
        address.postalCode,
        address.pincode,
        address.pinCode,
        address.zip,
      ),
      makeSelected: false,
    });
  };

  const deleteAddress = async (address: any) => {
    if (!selectedCustomer || !confirm("Delete this address?")) return;
    const response: any = await customerProfilesService.deleteOnlineAddress(
      selectedCustomer.id,
      text(address.id, address._id),
    );
    if (response.error) {
      showToast(response.error || "Failed to delete address", "error");
      return;
    }
    showToast("Address deleted", "success");
    await refreshSelected();
  };

  const saveReview = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!selectedCustomer) return;
    const payload = { ...reviewForm, rating: Number(reviewForm.rating) };
    const response: any = editingReviewId
      ? selectedCustomer.source === "online"
        ? await customerProfilesService.updateOnlineReview(
            selectedCustomer.id,
            editingReviewId,
            payload,
          )
        : await customerProfilesService.updateOfflineReview(
            selectedCustomer.key,
            editingReviewId,
            payload,
          )
      : selectedCustomer.source === "online"
        ? await customerProfilesService.createOnlineReview(
            selectedCustomer.id,
            payload,
          )
        : await customerProfilesService.createOfflineReview(
            selectedCustomer.key,
            payload,
          );
    if (response.error) {
      showToast(response.error || "Failed to save review", "error");
      return;
    }
    showToast(editingReviewId ? "Review updated" : "Review added", "success");
    await reviewDraft.clearDraft();
    setReviewForm(emptyReviewForm);
    setEditingReviewId(null);
    await refreshSelected();
  };

  const editReview = (review: any) => {
    setEditingReviewId(getReviewId(review));
    setReviewForm({
      productId: text(review.productId, review.product_id, review.product?._id),
      invoiceId: text(
        review.invoiceId,
        review.invoice_id,
        review.id,
        review._id,
      ),
      rating: Number(review.rating || 5),
      comment: text(review.comment, review.text, review.review),
      name: text(review.name, selectedCustomer?.name),
    });
  };

  const deleteReview = async (review: any) => {
    if (!selectedCustomer || !confirm("Delete this review?")) return;
    const reviewId = getReviewId(review);
    const response: any =
      selectedCustomer.source === "online"
        ? await customerProfilesService.deleteOnlineReview(
            selectedCustomer.id,
            reviewId,
          )
        : await customerProfilesService.deleteOfflineReview(
            selectedCustomer.key,
            reviewId,
          );
    if (response.error) {
      showToast(response.error || "Failed to delete review", "error");
      return;
    }
    showToast("Review deleted", "success");
    await refreshSelected();
  };

  const clearUserDraft = async () => {
    await userDraft.clearDraft();
    setUserForm(emptyUserForm);
    showToast("Customer draft cleared", "success");
  };

  const clearAddressDraft = async () => {
    await addressDraft.clearDraft();
    setAddressForm(emptyAddressForm);
    setEditingAddressId(null);
    showToast("Address draft cleared", "success");
  };

  const clearReviewDraft = async () => {
    await reviewDraft.clearDraft();
    setReviewForm(emptyReviewForm);
    setEditingReviewId(null);
    showToast("Review draft cleared", "success");
  };

  const copy = (value: string) => {
    navigator.clipboard.writeText(value);
    showToast("Copied", "success");
  };

  const sendWhatsApp = (phone: string) => {
    window.open(`https://wa.me/${phone.replace(/[^0-9]/g, "")}`, "_blank");
  };

  return {
    activeSource,
    addressDraft,
    addressForm,
    buildUserPayload,
    clearAddressDraft,
    clearReviewDraft,
    clearUserDraft,
    copy,
    currentPage,
    customers,
    debouncedSearch,
    deleteAddress,
    deleteProfile,
    deleteReview,
    detailLoading,
    dialogTab,
    editAddress,
    editReview,
    editingAddressId,
    editingCustomer,
    editingReviewId,
    filteredCustomers,
    firstResult,
    lastResult,
    loadCustomers,
    loading,
    openCreate,
    openDetails,
    openEdit,
    pageSize,
    paginatedCustomers,
    refreshSelected,
    reviewDraft,
    reviewForm,
    saveAddress,
    saveReview,
    saveUser,
    searchQuery,
    selectedCustomer,
    sendWhatsApp,
    setAddressForm,
    setCurrentPage,
    setCustomers,
    setDebouncedSearch,
    setDetailLoading,
    setDialogTab,
    setEditingAddressId,
    setEditingCustomer,
    setEditingReviewId,
    setLoading,
    setPageSize,
    setReviewForm,
    setSearchQuery,
    setSelectedCustomer,
    setShowUserForm,
    setUserForm,
    showToast,
    showUserForm,
    totalPages,
    userDraft,
    userForm,
  };
}

export type CustomersScreen = ReturnType<typeof useCustomersScreen>;
