import { useCallback, useEffect, useState } from "react";
import { serviceRemindersService } from "../../services/apiService";
import { extractArrayPayload } from "../../utils/apiPayload";

export type Reminder = {
  _id: string;
  invoiceId: string;
  invoiceNo?: string;
  customerName?: string;
  customerPhone?: string;
  productName: string;
  reminderType: "regeneration" | "annual-service" | "warranty-expiry";
  dueDate: string;
  status: "pending" | "sent" | "failed" | "confirmed";
  confirmationStatus: string;
  confirmationNotes?: string;
  confirmedBy?: "customer" | "staff";
  confirmedAt?: string;
  lastSentAt?: string;
  attemptCount: number;
  errorCode?: string;
};

export const confirmationOptions = [
  ["unconfirmed", "Unconfirmed"],
  ["confirmed", "Confirmed"],
  ["service-required", "Service required"],
  ["completed", "Completed"],
  ["not-required", "Not required"],
  ["no-response", "No response"],
] as const;

export const reminderTypeOptions = [
  { value: "", label: "All types" },
  { value: "regeneration", label: "Regeneration" },
  { value: "annual-service", label: "Annual service" },
  { value: "warranty-expiry", label: "Warranty" },
];

export const deliveryStatusOptions = [
  { value: "", label: "All delivery" },
  { value: "pending", label: "Pending" },
  { value: "sent", label: "Sent" },
  { value: "failed", label: "Failed" },
  { value: "confirmed", label: "Confirmed" },
];

export const confirmationFilterOptions = [
  { value: "", label: "All confirmations" },
  ...confirmationOptions.map(([value, label]) => ({ value, label })),
];

export const confirmationDropdownOptions = confirmationOptions.map(
  ([value, label]) => ({ value, label }),
);

export const formatDate = (value?: string) =>
  value
    ? new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "—";

/**
 * State, loading and saves for Service reminders, shared by the classic
 * ServiceRemindersTab and the new UI's ServiceRemindersScreen.
 */
export function useServiceRemindersScreen() {
  const [items, setItems] = useState<Reminder[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [deliveryStatus, setDeliveryStatus] = useState("");
  const [confirmationStatus, setConfirmationStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await serviceRemindersService.getAll({
      page,
      limit: 10,
      search: query,
      type,
      deliveryStatus,
      confirmationStatus,
    });
    if (error) setMessage(error);
    else {
      const response = data as {
        data?: Reminder[] | { data?: Reminder[] };
        pagination?: { pages?: number; total?: number };
      };
      setItems(extractArrayPayload<Reminder>(response));
      setPages(response.pagination?.pages || 1);
      setTotal(response.pagination?.total || 0);
    }
    setLoading(false);
  }, [page, query, type, deliveryStatus, confirmationStatus]);

  useEffect(() => {
    void load();
  }, [load]);

  const applySearch = () => {
    setPage(1);
    setQuery(search.trim());
  };

  const updateStatus = async (id: string, status: string) => {
    setWorkingId(id);
    const notes = window.prompt("Optional confirmation notes") || "";
    const { error } = await serviceRemindersService.updateConfirmation(
      id,
      status,
      notes,
    );
    setMessage(error || "Confirmation updated.");
    setWorkingId("");
    if (!error) await load();
  };

  const resend = async (id: string) => {
    setWorkingId(id);
    const { error } = await serviceRemindersService.resend(id);
    setMessage(error || "WhatsApp reminder resent.");
    setWorkingId("");
    if (!error) await load();
  };

  return {
    items,
    page,
    setPage,
    pages,
    total,
    search,
    setSearch,
    query,
    type,
    setType,
    deliveryStatus,
    setDeliveryStatus,
    confirmationStatus,
    setConfirmationStatus,
    loading,
    workingId,
    message,
    setMessage,
    load,
    applySearch,
    updateStatus,
    resend,
  };
}

export type ServiceRemindersScreenState = ReturnType<
  typeof useServiceRemindersScreen
>;
