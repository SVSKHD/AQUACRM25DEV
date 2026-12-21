import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Mail,
  MessageSquareText,
  Phone,
  Users,
} from "lucide-react";
import {
  activitiesService,
  customersService,
  dealsService,
  leadsService,
} from "../../services/apiService";
import { useToast } from "../Toast";
import { usePersistentFormDraft } from "../../hooks/usePersistentFormDraft";
import { extractArrayPayload } from "../../utils/apiPayload";

// Shared by the classic tab and the new UI screen.

export type ActivityType = "task" | "call" | "email" | "meeting" | "note";
export type ActivityStatus = "pending" | "completed";
export type RelatedType = "lead" | "customer" | "deal";

export interface Activity {
  id: string;
  _id?: string;
  related_to: RelatedType;
  related_id: string;
  type: ActivityType;
  title: string;
  description: string | null;
  status: ActivityStatus;
  due_date: string | null;
  completed_at: string | null;
  created_at?: string;
}

export type RelatedOption = {
  value: string;
  label: string;
  type: RelatedType;
};

export type FormState = {
  related_to: RelatedType;
  related_id: string;
  type: ActivityType;
  title: string;
  description: string;
  status: ActivityStatus;
  due_date: string;
};

export const emptyForm = (): FormState => ({
  related_to: "lead",
  related_id: "",
  type: "task",
  title: "",
  description: "",
  status: "pending",
  due_date: "",
});

export const unwrapList = (data: any): any[] => extractArrayPayload<any>(data);

export const activityTypeOptions = [
  { value: "task", label: "Task" },
  { value: "call", label: "Call" },
  { value: "email", label: "Email" },
  { value: "meeting", label: "Meeting" },
  { value: "note", label: "Note" },
];

export const relatedTypeOptions = [
  { value: "lead", label: "Lead" },
  { value: "customer", label: "Customer" },
  { value: "deal", label: "Deal" },
];

export const activityIcon = {
  call: Phone,
  email: Mail,
  meeting: Users,
  task: CheckCircle2,
  note: MessageSquareText,
};

export const formatDateTime = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      });
};

export function useActivitiesScreen() {
  const { showToast } = useToast();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [relatedOptions, setRelatedOptions] = useState<RelatedOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | ActivityStatus>(
    "all",
  );
  const [typeFilter, setTypeFilter] = useState<"all" | ActivityType>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [saving, setSaving] = useState(false);
  const activityDraft = usePersistentFormDraft({
    key: `activities:${editingActivity?.id || "create"}`,
    value: form,
    onRestore: setForm,
    enabled: formOpen,
  });

  const fetchRelatedOptions = async () => {
    const [leadResponse, dealResponse, customerResponse] = await Promise.all([
      leadsService.getAll({ sort: "score" }),
      dealsService.getAll(),
      customersService.getAll({ page: 1, limit: 100 }),
    ]);

    const options: RelatedOption[] = [];

    if (!leadResponse.error) {
      unwrapList(leadResponse.data).forEach((lead: any) => {
        options.push({
          type: "lead",
          value: lead.id || lead._id,
          label: `${lead.contact_name || "Lead"}${lead.phone ? ` · ${lead.phone}` : ""}`,
        });
      });
    }

    if (!dealResponse.error) {
      unwrapList(dealResponse.data).forEach((deal: any) => {
        options.push({
          type: "deal",
          value: deal.id || deal._id,
          label: `${deal.title || "Deal"} · ₹${Number(deal.amount || 0).toLocaleString("en-IN")}`,
        });
      });
    }

    if (!customerResponse.error) {
      const payload: any = customerResponse.data;
      const customers = extractArrayPayload<any>(payload);
      customers.forEach((customer: any) => {
        const id = customer.id || customer._id || customer.profileId;
        if (!id) return;
        options.push({
          type: "customer",
          value: String(id),
          label:
            customer.name ||
            [customer.firstName, customer.lastName].filter(Boolean).join(" ") ||
            customer.email ||
            customer.phone ||
            "Customer",
        });
      });
    }

    setRelatedOptions(options);
  };

  const fetchActivities = async () => {
    setLoading(true);
    const response = await activitiesService.getAll({
      status: statusFilter === "all" ? undefined : statusFilter,
      type: typeFilter === "all" ? undefined : typeFilter,
    });
    setLoading(false);

    if (response.error) {
      showToast(response.error, "error");
      return;
    }

    setActivities(
      unwrapList(response.data).map((item: any) => ({
        ...item,
        id: item.id || item._id,
        _id: item._id || item.id,
      })),
    );
  };

  useEffect(() => {
    fetchRelatedOptions();
    fetchActivities();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, typeFilter]);

  const relationOptions = useMemo(
    () => [
      { value: "", label: `Select ${form.related_to}` },
      ...relatedOptions
        .filter((option) => option.type === form.related_to)
        .map((option) => ({ value: option.value, label: option.label })),
    ],
    [form.related_to, relatedOptions],
  );

  const relatedLabel = (activity: Activity) =>
    relatedOptions.find(
      (option) =>
        option.type === activity.related_to &&
        option.value === String(activity.related_id),
    )?.label || activity.related_id;

  const openCreate = () => {
    setEditingActivity(null);
    setForm(emptyForm());
    setFormOpen(true);
  };

  const openEdit = (activity: Activity) => {
    setEditingActivity(activity);
    setForm({
      related_to: activity.related_to,
      related_id: activity.related_id,
      type: activity.type,
      title: activity.title,
      description: activity.description || "",
      status: activity.status,
      due_date: activity.due_date
        ? new Date(activity.due_date).toISOString().slice(0, 16)
        : "",
    });
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
  };

  const clearActivityDraft = async () => {
    await activityDraft.clearDraft();
    setForm(
      editingActivity
        ? {
            related_to: editingActivity.related_to,
            related_id: editingActivity.related_id,
            type: editingActivity.type,
            title: editingActivity.title,
            description: editingActivity.description || "",
            status: editingActivity.status,
            due_date: editingActivity.due_date
              ? new Date(editingActivity.due_date).toISOString().slice(0, 16)
              : "",
          }
        : emptyForm(),
    );
    showToast("Activity draft cleared", "success");
  };

  const saveActivity = async () => {
    if (!form.title.trim() || !form.related_id) {
      showToast("Title and related record are required", "error");
      return;
    }

    const payload = {
      related_to: form.related_to,
      related_id: form.related_id,
      type: form.type,
      title: form.title.trim(),
      description: form.description.trim(),
      status: form.status,
      due_date: form.due_date ? new Date(form.due_date).toISOString() : null,
    };

    setSaving(true);
    const response = editingActivity
      ? await activitiesService.update(editingActivity.id, payload)
      : await activitiesService.create(payload);
    setSaving(false);

    if (response.error) {
      showToast(response.error, "error");
      return;
    }

    showToast(
      editingActivity ? "Activity updated" : "Activity created",
      "success",
    );
    setFormOpen(false);
    await activityDraft.clearDraft();
    setEditingActivity(null);
    setForm(emptyForm());
    fetchActivities();
  };

  const toggleStatus = async (activity: Activity) => {
    const nextStatus: ActivityStatus =
      activity.status === "completed" ? "pending" : "completed";
    const response = await activitiesService.update(activity.id, {
      status: nextStatus,
    });
    if (response.error) {
      showToast(response.error, "error");
      return;
    }
    showToast(`Activity marked ${nextStatus}`, "success");
    fetchActivities();
  };

  const deleteActivity = async (activity: Activity) => {
    if (!window.confirm(`Delete activity ${activity.title}?`)) return;
    const response = await activitiesService.delete(activity.id);
    if (response.error) {
      showToast(response.error, "error");
      return;
    }
    showToast("Activity deleted", "success");
    fetchActivities();
  };

  const overdueCount = activities.filter(
    (activity) =>
      activity.status === "pending" &&
      activity.due_date &&
      new Date(activity.due_date).getTime() < Date.now(),
  ).length;

  return {
    activities,
    activityDraft,
    clearActivityDraft,
    closeForm,
    deleteActivity,
    editingActivity,
    fetchActivities,
    fetchRelatedOptions,
    form,
    formOpen,
    loading,
    openCreate,
    openEdit,
    overdueCount,
    relatedLabel,
    relatedOptions,
    relationOptions,
    saveActivity,
    saving,
    setActivities,
    setEditingActivity,
    setForm,
    setFormOpen,
    setLoading,
    setRelatedOptions,
    setSaving,
    setStatusFilter,
    setTypeFilter,
    showToast,
    statusFilter,
    toggleStatus,
    typeFilter,
  };
}

export type ActivitiesScreen = ReturnType<typeof useActivitiesScreen>;
