import { useEffect, useMemo, useState } from "react";
import { leadsService } from "../../services/apiService";
import { useToast } from "../Toast";
import { usePersistentFormDraft } from "../../hooks/usePersistentFormDraft";
import { extractArrayPayload } from "../../utils/apiPayload";

// Sales pipeline (leads): types, helpers, loading, filters and every save,
// shared by the classic LeadsTab and the new UI screen.

export type PaymentFilter = "all" | "pending" | "cod" | "paid";

export type LeadStatus =
  | "new"
  | "contacted"
  | "qualified"
  | "water_details"
  | "site_visit"
  | "recommended"
  | "quote_sent"
  | "follow_up"
  | "won"
  | "lost";

export type LeadQualification = {
  locality?: string;
  pincode?: string;
  water_source?: string;
  hardness_ppm?: number | null;
  hardness_level?: string;
  bathrooms?: number | null;
  residents?: number | null;
  residents_range?: string;
  coverage?: string;
  budget_min?: number | null;
  budget_max?: number | null;
  product_interest?: string;
  urgency?: string;
  water_problem?: string;
  recommended_capacity_liters?: number | null;
  recommended_product_id?: string;
  recommended_product_name?: string;
};

export type FollowUp = {
  _id?: string;
  id?: string;
  scheduled_for: string;
  status: "scheduled" | "completed" | "cancelled" | "missed";
  note?: string;
  reminder_at?: string | null;
  reminder_status?: "pending" | "sent" | "skipped";
  completed_at?: string | null;
};

export type IntakeEvent = {
  _id?: string;
  channel?: string;
  source?: string;
  page_url?: string;
  page_path?: string;
  message?: string;
  submitted_at?: string;
  product?: {
    product_id?: string;
    title?: string;
    slug?: string;
    url?: string;
    price?: number | null;
  };
  planner?: {
    residents?: string;
    coverage?: string;
    hardness?: string;
    required_capacity_liters?: number | null;
    recommendation_product_names?: string[];
  };
};

export type StageHistory = {
  _id?: string;
  from?: string;
  to: string;
  changed_at?: string;
  note?: string;
};

export interface Lead {
  id: string;
  _id?: string;
  company_name: string;
  contact_name: string;
  email: string;
  phone: string | null;
  status: LeadStatus;
  source: string | null;
  notes: string | null;
  payment_status: string;
  created_at: string;
  updated_at?: string;
  score?: number;
  score_band?: "cold" | "warm" | "hot";
  score_breakdown?: Record<string, number>;
  score_updated_at?: string | null;
  qualification?: LeadQualification;
  next_follow_up?: string | null;
  follow_ups?: FollowUp[];
  stage_history?: StageHistory[];
  intake_events?: IntakeEvent[];
  last_intake_channel?: string;
  last_intake_at?: string | null;
  lost_reason?: {
    category?: string;
    details?: string;
    competitor?: string;
    lost_at?: string | null;
  };
}

export type PipelineSummary = {
  by_status?: Record<string, number>;
  by_score_band?: Record<string, number>;
  lost_reasons?: Record<string, number>;
  follow_ups?: {
    overdue?: number;
    upcoming?: number;
  };
};

export type LeadFormState = {
  company_name: string;
  contact_name: string;
  email: string;
  phone: string;
  status: LeadStatus;
  source: string;
  notes: string;
  payment_status: string;
  stage_note: string;
  lost_reason_category: string;
  lost_reason_details: string;
  lost_reason_competitor: string;
  qualification: {
    locality: string;
    pincode: string;
    water_source: string;
    hardness_ppm: string;
    hardness_level: string;
    bathrooms: string;
    residents: string;
    budget_min: string;
    budget_max: string;
    product_interest: string;
    urgency: string;
    water_problem: string;
    recommended_capacity_liters: string;
    recommended_product_name: string;
  };
};

export const pipelineStatusOptions = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "water_details", label: "Water details" },
  { value: "site_visit", label: "Site visit" },
  { value: "recommended", label: "Product recommended" },
  { value: "quote_sent", label: "Quote sent" },
  { value: "follow_up", label: "Follow-up" },
  { value: "won", label: "Won" },
  { value: "lost", label: "Lost" },
];

export const leadStatusOptions = [
  ...pipelineStatusOptions,
  { value: "qualified", label: "Qualified (legacy)" },
];

export const scoreOptions = [
  { value: "all", label: "All scores" },
  { value: "hot", label: "Hot" },
  { value: "warm", label: "Warm" },
  { value: "cold", label: "Cold" },
];

export const followUpFilterOptions = [
  { value: "all", label: "All follow-ups" },
  { value: "overdue", label: "Overdue" },
  { value: "today", label: "Due today" },
  { value: "upcoming", label: "Upcoming" },
  { value: "none", label: "No follow-up" },
];

export const waterSourceOptions = [
  { value: "", label: "Not specified" },
  { value: "borewell", label: "Borewell" },
  { value: "municipal", label: "Municipal" },
  { value: "tanker", label: "Tanker" },
  { value: "mixed", label: "Mixed" },
  { value: "unknown", label: "Unknown" },
];

export const hardnessOptions = [
  { value: "", label: "Not specified" },
  { value: "mild", label: "Mild" },
  { value: "hard", label: "Hard" },
  { value: "very_hard", label: "Very hard" },
  { value: "unknown", label: "Unknown" },
];

export const interestOptions = [
  { value: "", label: "Not specified" },
  { value: "manual", label: "Manual softener" },
  { value: "automatic", label: "Automatic softener" },
  { value: "whole_house", label: "Whole house" },
  { value: "bathroom", label: "Bathroom" },
  { value: "unknown", label: "Unknown" },
];

export const urgencyOptions = [
  { value: "", label: "Not specified" },
  { value: "immediate", label: "Immediate" },
  { value: "7_days", label: "Within 7 days" },
  { value: "30_days", label: "Within 30 days" },
  { value: "researching", label: "Researching" },
  { value: "unknown", label: "Unknown" },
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

export const emptyForm = (): LeadFormState => ({
  company_name: "Individual",
  contact_name: "",
  email: "",
  phone: "",
  status: "new",
  source: "",
  notes: "",
  payment_status: "pending",
  stage_note: "",
  lost_reason_category: "",
  lost_reason_details: "",
  lost_reason_competitor: "",
  qualification: {
    locality: "",
    pincode: "",
    water_source: "",
    hardness_ppm: "",
    hardness_level: "",
    bathrooms: "",
    residents: "",
    budget_min: "",
    budget_max: "",
    product_interest: "",
    urgency: "",
    water_problem: "",
    recommended_capacity_liters: "",
    recommended_product_name: "",
  },
});

export const normalizeLead = (item: any): Lead => ({
  ...item,
  id: item.id || item._id,
  _id: item._id || item.id,
  company_name: item.company_name || "Individual",
  contact_name: item.contact_name || "Unknown",
  email: item.email || "",
  phone: item.phone || "",
  status: item.status || "new",
  source: item.source || "",
  payment_status: item.payment_status || "pending",
  qualification: item.qualification || {},
  follow_ups: Array.isArray(item.follow_ups) ? item.follow_ups : [],
  stage_history: Array.isArray(item.stage_history) ? item.stage_history : [],
  intake_events: Array.isArray(item.intake_events) ? item.intake_events : [],
});

export const unwrapList = (data: any): any[] => extractArrayPayload<any>(data);

export const statusLabel = (value?: string) =>
  leadStatusOptions.find((option) => option.value === value)?.label ||
  value ||
  "Unknown";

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

export const scoreBadgeClass = (band?: string) => {
  if (band === "hot")
    return "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300";
  if (band === "warm")
    return "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300";
  return "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300";
};

export const statusBadgeClass = (status?: string) => {
  if (status === "won")
    return "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300";
  if (status === "lost")
    return "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300";
  if (["quote_sent", "follow_up"].includes(status || ""))
    return "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300";
  return "bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300";
};

export const leadToForm = (lead: Lead): LeadFormState => ({
  company_name: lead.company_name || "Individual",
  contact_name: lead.contact_name || "",
  email: lead.email || "",
  phone: lead.phone || "",
  status: lead.status,
  source: lead.source || "",
  notes: lead.notes || "",
  payment_status: lead.payment_status || "pending",
  stage_note: "",
  lost_reason_category: lead.lost_reason?.category || "",
  lost_reason_details: lead.lost_reason?.details || "",
  lost_reason_competitor: lead.lost_reason?.competitor || "",
  qualification: {
    locality: lead.qualification?.locality || "",
    pincode: lead.qualification?.pincode || "",
    water_source: lead.qualification?.water_source || "",
    hardness_ppm: String(lead.qualification?.hardness_ppm ?? ""),
    hardness_level: lead.qualification?.hardness_level || "",
    bathrooms: String(lead.qualification?.bathrooms ?? ""),
    residents: String(lead.qualification?.residents ?? ""),
    budget_min: String(lead.qualification?.budget_min ?? ""),
    budget_max: String(lead.qualification?.budget_max ?? ""),
    product_interest: lead.qualification?.product_interest || "",
    urgency: lead.qualification?.urgency || "",
    water_problem: lead.qualification?.water_problem || "",
    recommended_capacity_liters: String(
      lead.qualification?.recommended_capacity_liters ?? "",
    ),
    recommended_product_name:
      lead.qualification?.recommended_product_name || "",
  },
});

export const numberOrNull = (value: string) => {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/** Everything the Leads screen does, for one payment view. */
export function useLeadsScreen(paymentFilter: PaymentFilter) {
  const { showToast } = useToast();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [summary, setSummary] = useState<PipelineSummary>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [scoreFilter, setScoreFilter] = useState("all");
  const [followUpFilter, setFollowUpFilter] = useState("all");
  const [sort, setSort] = useState<"score" | "follow_up">("score");
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formLead, setFormLead] = useState<Lead | null>(null);
  const [form, setForm] = useState<LeadFormState>(emptyForm());
  const [saving, setSaving] = useState(false);
  const leadDraft = usePersistentFormDraft({
    key: `leads:${formLead?.id || "create"}`,
    value: form,
    onRestore: setForm,
    enabled: formOpen,
  });
  const [followUpForm, setFollowUpForm] = useState({
    scheduled_for: "",
    reminder_at: "",
    note: "",
  });

  const fetchSummary = async () => {
    const response = await leadsService.getPipelineSummary();
    if (!response.error) {
      setSummary((response.data as any)?.data || response.data || {});
    }
  };

  const fetchLeads = async () => {
    setLoading(true);
    const response = await leadsService.getAll({
      search: search || undefined,
      status: stageFilter === "all" ? undefined : stageFilter,
      score_band: scoreFilter === "all" ? undefined : scoreFilter,
      follow_up:
        followUpFilter === "all"
          ? undefined
          : (followUpFilter as "overdue" | "upcoming" | "today" | "none"),
      payment_status: paymentFilter === "all" ? undefined : paymentFilter,
      sort,
    });
    setLoading(false);

    if (response.error) {
      showToast(response.error, "error");
      return;
    }

    setLeads(unwrapList(response.data).map(normalizeLead));
  };

  useEffect(() => {
    fetchSummary();
    fetchLeads();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageFilter, scoreFilter, followUpFilter, paymentFilter, sort]);

  const filteredLeads = useMemo(() => {
    if (!search.trim()) return leads;
    const value = search.toLowerCase();
    return leads.filter((lead) =>
      [
        lead.contact_name,
        lead.company_name,
        lead.phone,
        lead.email,
        lead.source,
        lead.qualification?.locality,
        lead.qualification?.pincode,
        lead.qualification?.water_problem,
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(value)),
    );
  }, [leads, search]);

  const openCreate = () => {
    setFormLead(null);
    setForm(emptyForm());
    setFormOpen(true);
  };

  const openEdit = (lead: Lead) => {
    setFormLead(lead);
    setForm(leadToForm(lead));
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
  };

  const clearLeadDraft = async () => {
    await leadDraft.clearDraft();
    setForm(formLead ? leadToForm(formLead) : emptyForm());
    showToast("Lead draft cleared", "success");
  };

  const submitForm = async () => {
    if (!form.contact_name.trim()) {
      showToast("Contact name is required", "error");
      return;
    }
    if (!form.phone.trim() && !form.email.trim()) {
      showToast("Phone or email is required", "error");
      return;
    }
    if (form.status === "lost" && !form.lost_reason_category) {
      showToast("Select a lost reason", "error");
      return;
    }

    const payload = {
      company_name: form.company_name.trim() || "Individual",
      contact_name: form.contact_name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      status: form.status,
      source: form.source.trim(),
      notes: form.notes.trim(),
      payment_status: form.payment_status,
      stage_note: form.stage_note.trim(),
      qualification: {
        locality: form.qualification.locality.trim(),
        pincode: form.qualification.pincode.trim(),
        water_source: form.qualification.water_source,
        hardness_ppm: numberOrNull(form.qualification.hardness_ppm),
        hardness_level: form.qualification.hardness_level,
        bathrooms: numberOrNull(form.qualification.bathrooms),
        residents: numberOrNull(form.qualification.residents),
        budget_min: numberOrNull(form.qualification.budget_min),
        budget_max: numberOrNull(form.qualification.budget_max),
        product_interest: form.qualification.product_interest,
        urgency: form.qualification.urgency,
        water_problem: form.qualification.water_problem.trim(),
        recommended_capacity_liters: numberOrNull(
          form.qualification.recommended_capacity_liters,
        ),
        recommended_product_name:
          form.qualification.recommended_product_name.trim(),
      },
      ...(form.status === "lost"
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
    const response = formLead
      ? await leadsService.update(formLead.id, payload)
      : await leadsService.create(payload);
    setSaving(false);

    if (response.error) {
      showToast(response.error, "error");
      return;
    }

    showToast(formLead ? "Lead updated" : "Lead created", "success");
    setFormOpen(false);
    await leadDraft.clearDraft();
    setFormLead(null);
    setForm(emptyForm());
    await Promise.all([fetchLeads(), fetchSummary()]);
  };

  const deleteLead = async (lead: Lead) => {
    if (!window.confirm(`Delete lead ${lead.contact_name}?`)) return;
    const response = await leadsService.delete(lead.id);
    if (response.error) {
      showToast(response.error, "error");
      return;
    }
    if (selectedLead?.id === lead.id) setSelectedLead(null);
    showToast("Lead deleted", "success");
    await Promise.all([fetchLeads(), fetchSummary()]);
  };

  const refreshLead = async (lead: Lead) => {
    const response = await leadsService.getById(lead.id);
    if (response.error) {
      showToast(response.error, "error");
      return;
    }
    const next = normalizeLead((response.data as any)?.data || response.data);
    setSelectedLead(next);
    setLeads((current) =>
      current.map((item) => (item.id === next.id ? next : item)),
    );
  };

  const recalculateScore = async (lead: Lead) => {
    const response = await leadsService.recalculateScore(lead.id);
    if (response.error) {
      showToast(response.error, "error");
      return;
    }
    showToast("Lead score recalculated", "success");
    await Promise.all([refreshLead(lead), fetchSummary()]);
  };

  const scheduleFollowUp = async () => {
    if (!selectedLead || !followUpForm.scheduled_for) {
      showToast("Choose a follow-up date and time", "error");
      return;
    }

    const response = await leadsService.scheduleFollowUp(selectedLead.id, {
      scheduled_for: new Date(followUpForm.scheduled_for).toISOString(),
      reminder_at: followUpForm.reminder_at
        ? new Date(followUpForm.reminder_at).toISOString()
        : null,
      note: followUpForm.note.trim(),
    });

    if (response.error) {
      showToast(response.error, "error");
      return;
    }

    setFollowUpForm({ scheduled_for: "", reminder_at: "", note: "" });
    showToast("Follow-up scheduled", "success");
    await Promise.all([
      refreshLead(selectedLead),
      fetchSummary(),
      fetchLeads(),
    ]);
  };

  const updateFollowUpStatus = async (
    lead: Lead,
    followUp: FollowUp,
    status: "completed" | "cancelled" | "missed" | "scheduled",
  ) => {
    const followUpId = followUp._id || followUp.id;
    if (!followUpId) return;

    const response = await leadsService.updateFollowUp(lead.id, followUpId, {
      status,
    });

    if (response.error) {
      showToast(response.error, "error");
      return;
    }

    showToast(`Follow-up marked ${status}`, "success");
    await Promise.all([refreshLead(lead), fetchSummary(), fetchLeads()]);
  };

  const statusCounts = summary.by_status || {};
  const scoreCounts = summary.by_score_band || {};

  return {
    paymentFilter,
    clearLeadDraft,
    closeForm,
    deleteLead,
    fetchLeads,
    fetchSummary,
    filteredLeads,
    followUpFilter,
    followUpForm,
    form,
    formLead,
    formOpen,
    leadDraft,
    leads,
    loading,
    openCreate,
    openEdit,
    recalculateScore,
    refreshLead,
    saving,
    scheduleFollowUp,
    scoreCounts,
    scoreFilter,
    search,
    selectedLead,
    setFollowUpFilter,
    setFollowUpForm,
    setForm,
    setFormLead,
    setFormOpen,
    setLeads,
    setLoading,
    setSaving,
    setScoreFilter,
    setSearch,
    setSelectedLead,
    setSort,
    setStageFilter,
    setSummary,
    showToast,
    sort,
    stageFilter,
    statusCounts,
    submitForm,
    summary,
    updateFollowUpStatus,
  };
}

export type LeadsScreen = ReturnType<typeof useLeadsScreen>;
