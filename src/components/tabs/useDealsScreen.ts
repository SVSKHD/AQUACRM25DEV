import { useEffect, useMemo, useState } from "react";
import { dealsService, leadsService } from "../../services/apiService";
import { useToast } from "../Toast";
import { usePersistentFormDraft } from "../../hooks/usePersistentFormDraft";
import { extractArrayPayload } from "../../utils/apiPayload";

// Shared by the classic tab and the new UI screen.

export type DealStage =
  | "prospecting"
  | "qualification"
  | "proposal"
  | "negotiation"
  | "closed_won"
  | "closed_lost";

export type LeadOption = {
  id: string;
  contact_name: string;
  phone?: string;
  status?: string;
};

export interface Deal {
  id: string;
  _id?: string;
  title: string;
  amount: number;
  stage: DealStage;
  probability: number;
  expected_close_date: string | null;
  notes: string | null;
  created_at?: string;
  lead_id?: LeadOption | string | null;
  customer_id?: string;
  customer_type?: string;
  quotation_id?: string | null;
  order_id?: string;
  order_type?: string;
  lost_reason?: {
    category?: string;
    details?: string;
    competitor?: string;
    lost_at?: string | null;
  };
}

export type DealForm = {
  title: string;
  amount: string;
  stage: DealStage;
  probability: string;
  expected_close_date: string;
  notes: string;
  lead_id: string;
  customer_id: string;
  customer_type: string;
  quotation_id: string;
  order_id: string;
  order_type: string;
  lost_reason_category: string;
  lost_reason_details: string;
  lost_reason_competitor: string;
};

export const stageOptions = [
  { value: "prospecting", label: "Prospecting" },
  { value: "qualification", label: "Qualification" },
  { value: "proposal", label: "Proposal" },
  { value: "negotiation", label: "Negotiation" },
  { value: "closed_won", label: "Closed won" },
  { value: "closed_lost", label: "Closed lost" },
];

export const lostReasonOptions = [
  { value: "", label: "Select reason" },
  { value: "price", label: "Price" },
  { value: "competitor", label: "Competitor" },
  { value: "no_response", label: "No response" },
  { value: "postponed", label: "Postponed" },
  { value: "unsuitable", label: "Unsuitable" },
  { value: "location", label: "Location" },
  { value: "budget", label: "Budget" },
  { value: "duplicate", label: "Duplicate" },
  { value: "other", label: "Other" },
];

export const emptyForm = (): DealForm => ({
  title: "",
  amount: "",
  stage: "prospecting",
  probability: "0",
  expected_close_date: "",
  notes: "",
  lead_id: "",
  customer_id: "",
  customer_type: "",
  quotation_id: "",
  order_id: "",
  order_type: "",
  lost_reason_category: "",
  lost_reason_details: "",
  lost_reason_competitor: "",
});

export const unwrapList = (data: any): any[] => extractArrayPayload<any>(data);

export const normalizeDeal = (item: any): Deal => ({
  ...item,
  id: item.id || item._id,
  _id: item._id || item.id,
  amount: Number(item.amount) || 0,
  probability: Number(item.probability) || 0,
});

export const leadIdOf = (value: Deal["lead_id"]) =>
  typeof value === "string" ? value : value?.id || (value as any)?._id || "";

export const leadLabel = (value: Deal["lead_id"]) => {
  if (!value) return "No linked lead";
  if (typeof value === "string") return value;
  return `${value.contact_name || "Lead"}${value.phone ? ` · ${value.phone}` : ""}`;
};

export const stageClass = (stage: DealStage) => {
  if (stage === "closed_won")
    return "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300";
  if (stage === "closed_lost")
    return "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300";
  if (stage === "proposal" || stage === "negotiation")
    return "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300";
  return "bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300";
};

export const formFromDeal = (deal: Deal): DealForm => ({
  title: deal.title || "",
  amount: String(deal.amount || ""),
  stage: deal.stage || "prospecting",
  probability: String(deal.probability ?? 0),
  expected_close_date: deal.expected_close_date
    ? deal.expected_close_date.slice(0, 10)
    : "",
  notes: deal.notes || "",
  lead_id: leadIdOf(deal.lead_id),
  customer_id: deal.customer_id || "",
  customer_type: deal.customer_type || "",
  quotation_id:
    typeof deal.quotation_id === "string"
      ? deal.quotation_id
      : (deal.quotation_id as any)?._id || "",
  order_id: deal.order_id || "",
  order_type: deal.order_type || "",
  lost_reason_category: deal.lost_reason?.category || "",
  lost_reason_details: deal.lost_reason?.details || "",
  lost_reason_competitor: deal.lost_reason?.competitor || "",
});

export function useDealsScreen() {
  const { showToast } = useToast();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [leadOptions, setLeadOptions] = useState<LeadOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [stageFilter, setStageFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [form, setForm] = useState<DealForm>(emptyForm());
  const [saving, setSaving] = useState(false);
  const dealDraft = usePersistentFormDraft({
    key: `deals:${editingDeal?.id || "create"}`,
    value: form,
    onRestore: setForm,
    enabled: formOpen,
  });

  const fetchDeals = async () => {
    setLoading(true);
    const response = await dealsService.getAll({
      stage: stageFilter === "all" ? undefined : stageFilter,
      search: search || undefined,
    });
    setLoading(false);
    if (response.error) {
      showToast(response.error, "error");
      return;
    }
    setDeals(unwrapList(response.data).map(normalizeDeal));
  };

  const fetchLeads = async () => {
    const response = await leadsService.getAll({ sort: "score" });
    if (response.error) return;
    setLeadOptions(
      unwrapList(response.data).map((lead: any) => ({
        id: lead.id || lead._id,
        contact_name: lead.contact_name || "Lead",
        phone: lead.phone || "",
        status: lead.status || "",
      })),
    );
  };

  useEffect(() => {
    fetchLeads();
    fetchDeals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageFilter]);

  const filteredDeals = useMemo(() => {
    if (!search.trim()) return deals;
    const value = search.toLowerCase();
    return deals.filter((deal) =>
      [
        deal.title,
        deal.notes,
        leadLabel(deal.lead_id),
        deal.customer_id,
        deal.quotation_id,
        deal.order_id,
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(value)),
    );
  }, [deals, search]);

  const totalPipeline = deals
    .filter((deal) => !["closed_won", "closed_lost"].includes(deal.stage))
    .reduce((sum, deal) => sum + deal.amount, 0);
  const weightedPipeline = deals
    .filter((deal) => !["closed_won", "closed_lost"].includes(deal.stage))
    .reduce((sum, deal) => sum + deal.amount * (deal.probability / 100), 0);

  const openCreate = () => {
    setEditingDeal(null);
    setForm(emptyForm());
    setFormOpen(true);
  };

  const openEdit = (deal: Deal) => {
    setEditingDeal(deal);
    setForm(formFromDeal(deal));
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
  };

  const clearDealDraft = async () => {
    await dealDraft.clearDraft();
    setForm(editingDeal ? formFromDeal(editingDeal) : emptyForm());
    showToast("Deal draft cleared", "success");
  };

  const saveDeal = async () => {
    if (!form.title.trim()) {
      showToast("Deal title is required", "error");
      return;
    }
    if (form.stage === "closed_lost" && !form.lost_reason_category) {
      showToast("Lost reason is required", "error");
      return;
    }

    const payload = {
      title: form.title.trim(),
      amount: Number(form.amount) || 0,
      stage: form.stage,
      probability: Math.min(100, Math.max(0, Number(form.probability) || 0)),
      expected_close_date: form.expected_close_date || null,
      notes: form.notes.trim(),
      lead_id: form.lead_id || null,
      customer_id: form.customer_id.trim(),
      customer_type: form.customer_type,
      quotation_id: form.quotation_id || null,
      order_id: form.order_id.trim(),
      order_type: form.order_type,
      ...(form.stage === "closed_lost"
        ? {
            lost_reason: {
              category: form.lost_reason_category,
              details: form.lost_reason_details.trim(),
              competitor: form.lost_reason_competitor.trim(),
            },
          }
        : {}),
    };

    setSaving(true);
    const response = editingDeal
      ? await dealsService.update(editingDeal.id, payload)
      : await dealsService.create(payload);
    setSaving(false);

    if (response.error) {
      showToast(response.error, "error");
      return;
    }

    showToast(editingDeal ? "Deal updated" : "Deal created", "success");
    setFormOpen(false);
    await dealDraft.clearDraft();
    setEditingDeal(null);
    setForm(emptyForm());
    fetchDeals();
  };

  const deleteDeal = async (deal: Deal) => {
    if (!window.confirm(`Delete deal ${deal.title}?`)) return;
    const response = await dealsService.delete(deal.id);
    if (response.error) {
      showToast(response.error, "error");
      return;
    }
    showToast("Deal deleted", "success");
    fetchDeals();
  };

  return {
    clearDealDraft,
    closeForm,
    dealDraft,
    deals,
    deleteDeal,
    editingDeal,
    fetchDeals,
    fetchLeads,
    filteredDeals,
    form,
    formOpen,
    leadOptions,
    loading,
    openCreate,
    openEdit,
    saveDeal,
    saving,
    search,
    setDeals,
    setEditingDeal,
    setForm,
    setFormOpen,
    setLeadOptions,
    setLoading,
    setSaving,
    setSearch,
    setStageFilter,
    showToast,
    stageFilter,
    totalPipeline,
    weightedPipeline,
  };
}

export type DealsScreen = ReturnType<typeof useDealsScreen>;
