import { useState, useEffect } from "react";
import axios from "axios";
import { notificationsService } from "../../services/apiService";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../Toast";
import { usePersistentFormDraft } from "../../hooks/usePersistentFormDraft";
import NotifyOperations, { type WhatsAppTemplate } from "../../services/notify";
import { extractArrayPayload } from "../../utils/apiPayload";
import { API_BASE_URL } from "../../config/api";
import {
  EMPTY_SELECTION,
  fillVariables,
  renderTemplate,
  selectionError,
  type TemplateSelection,
} from "../modular/notifications/templateUtils";

export interface Customer {
  customer_email: string;
  customer_name: string;
  customer_phone: string;
  total_spent: number;
}

export interface InvoiceProduct {
  productName: string;
  productQuantity: number;
  productPrice: number;
  productSerialNo: string;
}

export interface Invoice {
  _id: string;
  invoiceNo: string;
  date: string;
  customerDetails: {
    name: string;
    phone: number | null;
    email: string;
    address: string;
  };
  products: InvoiceProduct[];
  paidStatus: string;
  paymentType: string;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  recipient_type: "selected" | "high_value" | "all";
  recipient_emails: string[];
  min_purchase_amount: number | null;
  sent_count: number;
  status: "draft" | "sent";
  sent_at: string | null;
  created_at: string;
}

export type RecipientType = "selected" | "high_value" | "all";

export interface NotificationForm {
  title: string;
  selection: TemplateSelection;
  recipient_type: RecipientType;
  recipient_emails: string[];
  min_purchase_amount: number;
}

export interface SendFailure {
  name: string;
  phone: string;
  error: string;
}

export const SEND_CONCURRENCY = 3;

export const RECIPIENT_TYPES = ["selected", "high_value", "all"] as const;

export const emptyNotificationForm = (): NotificationForm => ({
  title: "",
  selection: EMPTY_SELECTION,
  recipient_type: "selected",
  recipient_emails: [],
  min_purchase_amount: 50000,
});

/** Restores drafts saved before the template picker (which had free-text `message`). */
export const normalizeDraft = (
  draft: Partial<NotificationForm> | null | undefined,
): NotificationForm => {
  const base = emptyNotificationForm();
  if (!draft) return base;
  const selection = draft.selection;
  return {
    title: typeof draft.title === "string" ? draft.title : base.title,
    selection:
      selection && typeof selection.messageId === "string"
        ? {
            messageId: selection.messageId,
            variables: Array.isArray(selection.variables)
              ? selection.variables.map(String)
              : [],
          }
        : base.selection,
    recipient_type: RECIPIENT_TYPES.includes(
      draft.recipient_type as RecipientType,
    )
      ? (draft.recipient_type as RecipientType)
      : base.recipient_type,
    recipient_emails: Array.isArray(draft.recipient_emails)
      ? draft.recipient_emails
      : base.recipient_emails,
    min_purchase_amount:
      Number(draft.min_purchase_amount) || base.min_purchase_amount,
  };
};

/** Runs `worker` over `items` with at most `limit` in flight. */
export const runWithConcurrency = async <T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
) => {
  const results: R[] = new Array(items.length);
  let next = 0;
  const runners = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await worker(items[index]);
      }
    },
  );
  await Promise.all(runners);
  return results;
};

/**
 * Customers, message history, bulk and single WhatsApp sends for Broadcasts,
 * shared by the classic NotificationsTab and the new UI's BroadcastsScreen.
 */
export function useBroadcastsScreen() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [bulkFailures, setBulkFailures] = useState<SendFailure[]>([]);
  const { user } = useAuth();
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [showMessageDialog, setShowMessageDialog] = useState(false);
  const [selectedCustomerForMessage, setSelectedCustomerForMessage] =
    useState<Customer | null>(null);
  const [singleSelection, setSingleSelection] =
    useState<TemplateSelection>(EMPTY_SELECTION);
  const [singleTemplate, setSingleTemplate] = useState<
    WhatsAppTemplate | undefined
  >();
  const [sendingSingle, setSendingSingle] = useState(false);
  const customersPerPage = 10;

  const [formData, setFormData] = useState(emptyNotificationForm);
  const [bulkTemplate, setBulkTemplate] = useState<
    WhatsAppTemplate | undefined
  >();
  const notificationDraft = usePersistentFormDraft<NotificationForm>({
    key: "notifications:bulk-compose",
    value: formData,
    onRestore: (draft) => setFormData(normalizeDraft(draft)),
    enabled: showModal,
  });

  useEffect(() => {
    fetchNotifications();
    fetchCustomers();
  }, []);

  const fetchNotifications = async () => {
    const { data } = await notificationsService.getAll();

    setNotifications(extractArrayPayload<Notification>(data));
    setLoading(false);
  };

  const fetchCustomers = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/admin/all-invoices`, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("auth_token")}`,
        },
      });

      const invoices = response.data;

      if (invoices && Array.isArray(invoices)) {
        const customerMap = new Map<string, Customer>();

        (invoices as Invoice[]).forEach((invoice) => {
          const phone = invoice.customerDetails?.phone
            ? String(invoice.customerDetails.phone)
            : "";
          const name = invoice.customerDetails?.name || "";
          const email = invoice.customerDetails?.email || phone;
          const totalAmount =
            invoice.products?.reduce(
              // productPrice is the line value (PR #89); never multiply by quantity.
              (sum: number, p: InvoiceProduct) => sum + (p.productPrice || 0),
              0,
            ) || 0;

          const key = email || phone || name;
          if (!key) return;

          if (customerMap.has(key)) {
            const existing = customerMap.get(key)!;
            existing.total_spent += totalAmount;
            if (!existing.customer_phone && phone) {
              existing.customer_phone = phone;
            }
          } else {
            customerMap.set(key, {
              customer_email: email,
              customer_name: name,
              customer_phone: phone,
              total_spent: totalAmount,
            });
          }
        });

        setCustomers(
          Array.from(customerMap.values()).sort(
            (a, b) => b.total_spent - a.total_spent,
          ),
        );
      }
    } catch (error) {
      console.error("Failed to fetch customers:", error);
    }
  };

  const getRecipientEmails = () => {
    if (formData.recipient_type === "all") {
      return customers.map((c) => c.customer_email);
    } else if (formData.recipient_type === "high_value") {
      return customers
        .filter((c) => c.total_spent >= formData.min_purchase_amount)
        .map((c) => c.customer_email);
    } else {
      return formData.recipient_emails;
    }
  };

  const handleSend = async () => {
    const validation = selectionError(formData.selection, bulkTemplate);
    if (validation) {
      showToast(validation, "error");
      return;
    }

    const recipientEmails = getRecipientEmails();

    if (recipientEmails.length === 0) {
      showToast("No recipients selected", "error");
      return;
    }

    const emailSet = new Set(recipientEmails);
    const recipientCustomers = customers.filter((c) =>
      emailSet.has(c.customer_email),
    );
    const whatsappTargets = recipientCustomers.filter((c) => c.customer_phone);

    if (whatsappTargets.length === 0) {
      showToast(
        "None of the selected customers have a WhatsApp number",
        "error",
      );
      return;
    }

    if (
      !window.confirm(
        `Send this WhatsApp template to ${whatsappTargets.length} customer${
          whatsappTargets.length === 1 ? "" : "s"
        }? This sends real messages.`,
      )
    ) {
      return;
    }

    setSending(true);
    setBulkFailures([]);

    const { messageId, variables } = formData.selection;
    const results = await runWithConcurrency(
      whatsappTargets,
      SEND_CONCURRENCY,
      (customer) =>
        NotifyOperations.sendTemplate(
          customer.customer_phone,
          messageId.trim(),
          fillVariables(variables, {
            name: customer.customer_name,
            phone: customer.customer_phone,
          }),
        ),
    );

    const failures: SendFailure[] = [];
    results.forEach((result, index) => {
      if (!result.ok) {
        failures.push({
          name: whatsappTargets[index].customer_name || "Customer",
          phone: whatsappTargets[index].customer_phone,
          error: result.error,
        });
      }
    });
    const sentCount = results.length - failures.length;
    const noPhoneCount = recipientCustomers.length - whatsappTargets.length;

    // Save notification record for what was actually delivered to the provider.
    let recordError: string | null = null;
    if (sentCount > 0) {
      const templateLabel = bulkTemplate?.name || `Template ${messageId}`;
      const notificationData = {
        user_id: user?.id,
        title: formData.title.trim() || `WhatsApp: ${templateLabel}`,
        message:
          renderTemplate(
            bulkTemplate,
            fillVariables(variables, { name: "{name}" }),
          ) || `${templateLabel} (${variables.join(", ") || "no variables"})`,
        recipient_type: formData.recipient_type,
        recipient_emails: recipientEmails,
        min_purchase_amount:
          formData.recipient_type === "high_value"
            ? formData.min_purchase_amount
            : null,
        sent_count: sentCount,
        status: "sent",
        sent_at: new Date().toISOString(),
      };
      const { error } = await notificationsService.create(notificationData);
      recordError = error ? String(error) : null;
    }

    setSending(false);

    let msg = `WhatsApp sent to ${sentCount} of ${whatsappTargets.length} customers.`;
    if (failures.length > 0) msg += ` ${failures.length} failed.`;
    if (noPhoneCount > 0) msg += ` ${noPhoneCount} had no phone number.`;
    showToast(
      msg,
      sentCount > 0 && failures.length === 0 ? "success" : "error",
    );
    if (recordError) {
      showToast(`Error saving notification record: ${recordError}`, "error");
    }
    if (sentCount > 0) fetchNotifications();

    if (failures.length > 0) {
      // Keep the form open so the failures can be reviewed.
      setBulkFailures(failures);
      return;
    }

    await notificationDraft.clearDraft();
    setFormData(emptyNotificationForm());
    setShowModal(false);
  };

  const handleDelete = async (id: string) => {
    if (confirm("Are you sure you want to delete this notification?")) {
      const { error } = await notificationsService.delete(id);

      if (!error) {
        fetchNotifications();
      }
    }
  };

  const toggleCustomerSelection = (email: string) => {
    if (formData.recipient_emails.includes(email)) {
      setFormData({
        ...formData,
        recipient_emails: formData.recipient_emails.filter((e) => e !== email),
      });
    } else {
      setFormData({
        ...formData,
        recipient_emails: [...formData.recipient_emails, email],
      });
    }
  };

  const closeForm = () => {
    setShowModal(false);
    setBulkFailures([]);
  };

  const clearNotificationDraft = async () => {
    await notificationDraft.clearDraft();
    setFormData(emptyNotificationForm());
    setBulkFailures([]);
    showToast("Notification draft cleared", "success");
  };

  const getHighValueCustomers = () => {
    return customers.filter(
      (c) => c.total_spent >= formData.min_purchase_amount,
    );
  };

  const filteredCustomers = customers.filter(
    (c) =>
      c.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.customer_phone.includes(searchQuery) ||
      c.customer_email.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const totalPages = Math.ceil(filteredCustomers.length / customersPerPage);
  const paginatedCustomers = filteredCustomers.slice(
    (currentPage - 1) * customersPerPage,
    currentPage * customersPerPage,
  );

  const openMessageDialog = (customer: Customer) => {
    setSelectedCustomerForMessage(customer);
    setSingleSelection(EMPTY_SELECTION);
    setShowMessageDialog(true);
  };

  const closeMessageDialog = () => {
    setShowMessageDialog(false);
    setSelectedCustomerForMessage(null);
    setSingleSelection(EMPTY_SELECTION);
  };

  const handleSendSingleMessage = async () => {
    if (!selectedCustomerForMessage) return;
    if (!selectedCustomerForMessage.customer_phone) {
      showToast("This customer has no phone number for WhatsApp.", "error");
      return;
    }
    const validation = selectionError(singleSelection, singleTemplate);
    if (validation) {
      showToast(validation, "error");
      return;
    }

    setSendingSingle(true);
    const result = await NotifyOperations.sendTemplate(
      selectedCustomerForMessage.customer_phone,
      singleSelection.messageId.trim(),
      fillVariables(singleSelection.variables, {
        name: selectedCustomerForMessage.customer_name,
        phone: selectedCustomerForMessage.customer_phone,
      }),
    );
    setSendingSingle(false);

    if (!result.ok) {
      // Keep the dialog open so the template can be fixed and retried.
      showToast(`WhatsApp not sent: ${result.error}`, "error");
      return;
    }
    showToast(
      `WhatsApp message sent to ${
        selectedCustomerForMessage.customer_name ||
        selectedCustomerForMessage.customer_phone
      }`,
      "success",
    );
    closeMessageDialog();
  };

  return {
    notifications,
    setNotifications,
    customers,
    setCustomers,
    showModal,
    setShowModal,
    loading,
    setLoading,
    sending,
    setSending,
    bulkFailures,
    setBulkFailures,
    user,
    showToast,
    searchQuery,
    setSearchQuery,
    currentPage,
    setCurrentPage,
    showMessageDialog,
    setShowMessageDialog,
    selectedCustomerForMessage,
    setSelectedCustomerForMessage,
    singleSelection,
    setSingleSelection,
    singleTemplate,
    setSingleTemplate,
    sendingSingle,
    setSendingSingle,
    customersPerPage,
    formData,
    setFormData,
    bulkTemplate,
    setBulkTemplate,
    notificationDraft,
    fetchNotifications,
    fetchCustomers,
    getRecipientEmails,
    handleSend,
    handleDelete,
    toggleCustomerSelection,
    closeForm,
    clearNotificationDraft,
    getHighValueCustomers,
    filteredCustomers,
    totalPages,
    paginatedCustomers,
    openMessageDialog,
    closeMessageDialog,
    handleSendSingleMessage,
  };
}

export type BroadcastsScreenState = ReturnType<typeof useBroadcastsScreen>;
