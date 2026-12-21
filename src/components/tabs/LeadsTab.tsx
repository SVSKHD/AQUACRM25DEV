import {
  AlarmClock,
  CalendarClock,
  Droplets,
  Edit2,
  ExternalLink,
  Gauge,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  type LeadStatus,
  leadStatusOptions,
  scoreOptions,
  followUpFilterOptions,
  waterSourceOptions,
  hardnessOptions,
  interestOptions,
  urgencyOptions,
  lostReasonOptions,
  statusLabel,
  formatDateTime,
  scoreBadgeClass,
  statusBadgeClass,
  type PaymentFilter,
  useLeadsScreen,
  type LeadsScreen,
} from "./useLeadsScreen";

export type { PaymentFilter } from "./useLeadsScreen";

import TabInnerContent from "../Layout/tabInnerlayout";
import ResizableFloatingSidebar from "../ui/ResizableFloatingSidebar";
import {
  LiquidBadge,
  LiquidButton,
  LiquidDropdown,
  LiquidInput,
  LiquidPanel,
  LiquidTextarea,
} from "../ui/liquid";

type LeadsTabProps = {
  paymentFilter: PaymentFilter;
};

export default function LeadsTab({ paymentFilter }: LeadsTabProps) {
  const s = useLeadsScreen(paymentFilter);
  const {
    deleteLead,
    fetchLeads,
    fetchSummary,
    filteredLeads,
    followUpFilter,
    loading,
    openCreate,
    openEdit,
    scoreCounts,
    scoreFilter,
    search,
    setFollowUpFilter,
    setScoreFilter,
    setSearch,
    setSelectedLead,
    setSort,
    setStageFilter,
    sort,
    stageFilter,
    statusCounts,
    summary,
  } = s;
  return (
    <div className="space-y-6">
      <TabInnerContent
        title="Sales Pipeline"
        description="Aquakart leads from website, planner, WhatsApp and manual sales"
      >
        <div className="space-y-5 p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <LiquidPanel className="p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Active
              </p>
              <p className="mt-1 text-2xl font-black text-neutral-950 dark:text-white">
                {Object.entries(statusCounts)
                  .filter(([status]) => !["won", "lost"].includes(status))
                  .reduce((sum, [, count]) => sum + Number(count || 0), 0)}
              </p>
            </LiquidPanel>
            <LiquidPanel className="p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Hot leads
              </p>
              <p className="mt-1 text-2xl font-black text-rose-600">
                {scoreCounts.hot || 0}
              </p>
            </LiquidPanel>
            <LiquidPanel className="p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Overdue follow-ups
              </p>
              <p className="mt-1 text-2xl font-black text-amber-600">
                {summary.follow_ups?.overdue || 0}
              </p>
            </LiquidPanel>
            <LiquidPanel className="p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Won
              </p>
              <p className="mt-1 text-2xl font-black text-emerald-600">
                {statusCounts.won || 0}
              </p>
            </LiquidPanel>
            <LiquidPanel className="p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Lost
              </p>
              <p className="mt-1 text-2xl font-black text-rose-600">
                {statusCounts.lost || 0}
              </p>
            </LiquidPanel>
          </div>

          <div className="grid gap-3 xl:grid-cols-[1.4fr_.8fr_.7fr_.8fr_.65fr_auto]">
            <LiquidInput
              aria-label="Search leads"
              placeholder="Search name, phone, locality, PIN..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <LiquidDropdown
              value={stageFilter}
              options={[
                { value: "all", label: "All stages" },
                ...leadStatusOptions,
              ]}
              onChange={setStageFilter}
            />
            <LiquidDropdown
              value={scoreFilter}
              options={scoreOptions}
              onChange={setScoreFilter}
            />
            <LiquidDropdown
              value={followUpFilter}
              options={followUpFilterOptions}
              onChange={setFollowUpFilter}
            />
            <LiquidDropdown
              value={sort}
              options={[
                { value: "score", label: "Score ↓" },
                { value: "follow_up", label: "Follow-up ↑" },
              ]}
              onChange={(value) => setSort(value as "score" | "follow_up")}
            />
            <div className="flex gap-2">
              <LiquidButton
                type="button"
                variant="soft"
                onClick={() => {
                  fetchLeads();
                  fetchSummary();
                }}
              >
                <RefreshCw className="h-4 w-4" />
              </LiquidButton>
              <LiquidButton
                type="button"
                variant="primary"
                onClick={openCreate}
              >
                <Plus className="h-4 w-4" /> Add lead
              </LiquidButton>
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Loading sales pipeline…
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {filteredLeads.map((lead) => {
                const overdue =
                  Boolean(lead.next_follow_up) &&
                  new Date(lead.next_follow_up as string).getTime() <
                    Date.now() &&
                  !["won", "lost"].includes(lead.status);

                return (
                  <LiquidPanel key={lead.id} className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        className="min-w-0 text-left"
                        onClick={() => setSelectedLead(lead)}
                      >
                        <h3 className="truncate text-lg font-black text-neutral-950 dark:text-white">
                          {lead.contact_name}
                        </h3>
                        <p className="mt-1 truncate text-xs text-slate-500 dark:text-white/50">
                          {lead.company_name || "Individual"} ·{" "}
                          {lead.source || "manual"}
                        </p>
                      </button>
                      <div className="flex flex-col items-end gap-1">
                        <LiquidBadge
                          className={scoreBadgeClass(lead.score_band)}
                        >
                          {lead.score ?? 0} · {lead.score_band || "cold"}
                        </LiquidBadge>
                        <LiquidBadge className={statusBadgeClass(lead.status)}>
                          {statusLabel(lead.status)}
                        </LiquidBadge>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                      <div className="flex items-center gap-2 text-slate-600 dark:text-white/60">
                        <Phone className="h-4 w-4" />
                        <span className="truncate">
                          {lead.phone || "No phone"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-600 dark:text-white/60">
                        <MapPin className="h-4 w-4" />
                        <span className="truncate">
                          {lead.qualification?.locality ||
                            lead.qualification?.pincode ||
                            "No location"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-600 dark:text-white/60">
                        <Droplets className="h-4 w-4" />
                        <span className="truncate">
                          {lead.qualification?.water_source || "Water source —"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-600 dark:text-white/60">
                        <Gauge className="h-4 w-4" />
                        <span className="truncate">
                          {lead.qualification?.hardness_ppm
                            ? `${lead.qualification.hardness_ppm} ppm`
                            : lead.qualification?.hardness_level ||
                              "Hardness —"}
                        </span>
                      </div>
                    </div>

                    <div
                      className={`mt-4 rounded-2xl border p-3 text-xs ${
                        overdue
                          ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300"
                          : "border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-white/60"
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold">
                        <CalendarClock className="h-4 w-4" />
                        {lead.next_follow_up
                          ? `${overdue ? "Overdue · " : ""}${formatDateTime(lead.next_follow_up)}`
                          : "No follow-up scheduled"}
                      </div>
                    </div>

                    <div className="mt-4 flex gap-2">
                      <LiquidButton
                        type="button"
                        variant="soft"
                        className="flex-1"
                        onClick={() => setSelectedLead(lead)}
                      >
                        View
                      </LiquidButton>
                      <LiquidButton
                        type="button"
                        variant="soft"
                        onClick={() => openEdit(lead)}
                      >
                        <Edit2 className="h-4 w-4" />
                      </LiquidButton>
                      <LiquidButton
                        type="button"
                        variant="danger"
                        onClick={() => deleteLead(lead)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </LiquidButton>
                    </div>
                  </LiquidPanel>
                );
              })}
            </div>
          )}

          {!loading && filteredLeads.length === 0 && (
            <div className="py-14 text-center text-sm text-slate-500">
              No leads match this view.
            </div>
          )}
        </div>
      </TabInnerContent>

      <LeadDialogs s={s} />
    </div>
  );
}

/** The lead detail and lead form drawers, shared by the classic tab and
 * the new UI. */
export function LeadDialogs({ s }: { s: LeadsScreen }) {
  const {
    clearLeadDraft,
    closeForm,
    followUpForm,
    form,
    formLead,
    formOpen,
    openEdit,
    recalculateScore,
    saving,
    scheduleFollowUp,
    selectedLead,
    setFollowUpForm,
    setForm,
    setSelectedLead,
    submitForm,
    updateFollowUpStatus,
  } = s;
  return (
    <>
      {selectedLead && (
        <ResizableFloatingSidebar
          open
          onClose={() => setSelectedLead(null)}
          title={selectedLead.contact_name}
          subtitle={`${statusLabel(selectedLead.status)} · ${selectedLead.phone || selectedLead.email || "No contact"}`}
          widthStorageKey="aquacrm:lead-detail-width"
          initialWidth={700}
          minWidth={520}
          maxWidth={980}
        >
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <LiquidPanel className="p-4">
                <p className="text-xs uppercase text-slate-500">Score</p>
                <p className="mt-1 text-2xl font-black text-neutral-950 dark:text-white">
                  {selectedLead.score ?? 0}
                </p>
                <LiquidBadge
                  className={scoreBadgeClass(selectedLead.score_band)}
                >
                  {selectedLead.score_band || "cold"}
                </LiquidBadge>
              </LiquidPanel>
              <LiquidPanel className="p-4">
                <p className="text-xs uppercase text-slate-500">Stage</p>
                <p className="mt-1 font-black text-neutral-950 dark:text-white">
                  {statusLabel(selectedLead.status)}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  {selectedLead.source || "Manual"}
                </p>
              </LiquidPanel>
              <LiquidPanel className="p-4">
                <p className="text-xs uppercase text-slate-500">
                  Next follow-up
                </p>
                <p className="mt-1 text-sm font-black text-neutral-950 dark:text-white">
                  {formatDateTime(selectedLead.next_follow_up)}
                </p>
              </LiquidPanel>
            </div>

            <div className="flex flex-wrap gap-2">
              <LiquidButton
                type="button"
                variant="primary"
                onClick={() => {
                  openEdit(selectedLead);
                  setSelectedLead(null);
                }}
              >
                <Edit2 className="h-4 w-4" /> Edit lead
              </LiquidButton>
              <LiquidButton
                type="button"
                variant="soft"
                onClick={() => recalculateScore(selectedLead)}
              >
                <RefreshCw className="h-4 w-4" /> Recalculate score
              </LiquidButton>
              {selectedLead.phone && (
                <a
                  href={`https://wa.me/91${String(selectedLead.phone).replace(/\D/g, "").slice(-10)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="liquid-button liquid-button-soft"
                >
                  <ExternalLink className="h-4 w-4" /> WhatsApp
                </a>
              )}
            </div>

            <LiquidPanel className="p-4">
              <h3 className="font-black text-neutral-950 dark:text-white">
                Softener qualification
              </h3>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {[
                  [
                    "Location",
                    [
                      selectedLead.qualification?.locality,
                      selectedLead.qualification?.pincode,
                    ]
                      .filter(Boolean)
                      .join(" · "),
                  ],
                  ["Water source", selectedLead.qualification?.water_source],
                  [
                    "Hardness",
                    selectedLead.qualification?.hardness_ppm
                      ? `${selectedLead.qualification.hardness_ppm} ppm`
                      : selectedLead.qualification?.hardness_level,
                  ],
                  [
                    "Household",
                    selectedLead.qualification?.residents
                      ? `${selectedLead.qualification.residents} residents`
                      : selectedLead.qualification?.residents_range,
                  ],
                  ["Bathrooms", selectedLead.qualification?.bathrooms],
                  ["Interest", selectedLead.qualification?.product_interest],
                  ["Urgency", selectedLead.qualification?.urgency],
                  [
                    "Budget",
                    selectedLead.qualification?.budget_max
                      ? `₹${Number(selectedLead.qualification.budget_max).toLocaleString("en-IN")}`
                      : "",
                  ],
                  [
                    "Recommended capacity",
                    selectedLead.qualification?.recommended_capacity_liters
                      ? `${selectedLead.qualification.recommended_capacity_liters} L`
                      : "",
                  ],
                  [
                    "Recommended product",
                    selectedLead.qualification?.recommended_product_name,
                  ],
                ].map(([label, value]) => (
                  <div
                    key={String(label)}
                    className="rounded-xl border border-slate-200 p-3 dark:border-white/10"
                  >
                    <p className="text-xs uppercase text-slate-500">{label}</p>
                    <p className="mt-1 text-sm font-semibold text-neutral-950 dark:text-white">
                      {value || "—"}
                    </p>
                  </div>
                ))}
              </div>
              {selectedLead.qualification?.water_problem && (
                <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700 dark:bg-white/5 dark:text-white/70">
                  {selectedLead.qualification.water_problem}
                </div>
              )}
            </LiquidPanel>

            <LiquidPanel className="p-4">
              <div className="flex items-center gap-2">
                <AlarmClock className="h-5 w-5 text-amber-500" />
                <h3 className="font-black text-neutral-950 dark:text-white">
                  Schedule follow-up
                </h3>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <LiquidInput
                  label="Follow-up date & time"
                  type="datetime-local"
                  value={followUpForm.scheduled_for}
                  onChange={(event) =>
                    setFollowUpForm((current) => ({
                      ...current,
                      scheduled_for: event.target.value,
                    }))
                  }
                />
                <LiquidInput
                  label="Reminder time"
                  type="datetime-local"
                  value={followUpForm.reminder_at}
                  onChange={(event) =>
                    setFollowUpForm((current) => ({
                      ...current,
                      reminder_at: event.target.value,
                    }))
                  }
                />
                <LiquidTextarea
                  wrapperClassName="sm:col-span-2"
                  label="Note"
                  rows={2}
                  value={followUpForm.note}
                  onChange={(event) =>
                    setFollowUpForm((current) => ({
                      ...current,
                      note: event.target.value,
                    }))
                  }
                />
              </div>
              <LiquidButton
                type="button"
                variant="primary"
                className="mt-3"
                onClick={scheduleFollowUp}
              >
                <CalendarClock className="h-4 w-4" /> Schedule
              </LiquidButton>
            </LiquidPanel>

            <LiquidPanel className="p-4">
              <h3 className="font-black text-neutral-950 dark:text-white">
                Follow-up history
              </h3>
              <div className="mt-3 space-y-2">
                {(selectedLead.follow_ups || [])
                  .slice()
                  .reverse()
                  .map((followUp) => (
                    <div
                      key={
                        followUp._id || followUp.id || followUp.scheduled_for
                      }
                      className="rounded-xl border border-slate-200 p-3 dark:border-white/10"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-neutral-950 dark:text-white">
                            {formatDateTime(followUp.scheduled_for)}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {followUp.note || "No note"}
                          </p>
                        </div>
                        <LiquidBadge>{followUp.status}</LiquidBadge>
                      </div>
                      {followUp.status === "scheduled" && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <LiquidButton
                            type="button"
                            variant="soft"
                            onClick={() =>
                              updateFollowUpStatus(
                                selectedLead,
                                followUp,
                                "completed",
                              )
                            }
                          >
                            Complete
                          </LiquidButton>
                          <LiquidButton
                            type="button"
                            variant="ghost"
                            onClick={() =>
                              updateFollowUpStatus(
                                selectedLead,
                                followUp,
                                "cancelled",
                              )
                            }
                          >
                            Cancel
                          </LiquidButton>
                          <LiquidButton
                            type="button"
                            variant="ghost"
                            onClick={() =>
                              updateFollowUpStatus(
                                selectedLead,
                                followUp,
                                "missed",
                              )
                            }
                          >
                            Missed
                          </LiquidButton>
                        </div>
                      )}
                    </div>
                  ))}
                {!selectedLead.follow_ups?.length && (
                  <p className="text-sm text-slate-500">No follow-ups yet.</p>
                )}
              </div>
            </LiquidPanel>

            <LiquidPanel className="p-4">
              <h3 className="font-black text-neutral-950 dark:text-white">
                Pipeline history
              </h3>
              <div className="mt-3 space-y-2">
                {(selectedLead.stage_history || [])
                  .slice()
                  .reverse()
                  .map((history) => (
                    <div
                      key={history._id || `${history.to}-${history.changed_at}`}
                      className="rounded-xl border border-slate-200 p-3 dark:border-white/10"
                    >
                      <p className="text-sm font-bold text-neutral-950 dark:text-white">
                        {history.from ? `${statusLabel(history.from)} → ` : ""}
                        {statusLabel(history.to)}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatDateTime(history.changed_at)}
                        {history.note ? ` · ${history.note}` : ""}
                      </p>
                    </div>
                  ))}
              </div>
            </LiquidPanel>

            <LiquidPanel className="p-4">
              <h3 className="font-black text-neutral-950 dark:text-white">
                Acquisition history
              </h3>
              <div className="mt-3 space-y-3">
                {(selectedLead.intake_events || [])
                  .slice()
                  .reverse()
                  .map((event) => (
                    <div
                      key={
                        event._id || `${event.channel}-${event.submitted_at}`
                      }
                      className="rounded-xl border border-slate-200 p-3 dark:border-white/10"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <LiquidBadge>{event.channel || "manual"}</LiquidBadge>
                        <span className="text-xs text-slate-500">
                          {formatDateTime(event.submitted_at)}
                        </span>
                      </div>
                      {event.product?.title && (
                        <p className="mt-2 text-sm font-bold text-neutral-950 dark:text-white">
                          {event.product.title}
                        </p>
                      )}
                      {event.planner?.required_capacity_liters && (
                        <p className="mt-1 text-xs text-slate-500">
                          Planner: {event.planner.residents} ·{" "}
                          {event.planner.coverage} · {event.planner.hardness} ·{" "}
                          {event.planner.required_capacity_liters} L
                        </p>
                      )}
                      {event.message && (
                        <p className="mt-2 text-sm text-slate-700 dark:text-white/70">
                          {event.message}
                        </p>
                      )}
                    </div>
                  ))}
                {!selectedLead.intake_events?.length && (
                  <p className="text-sm text-slate-500">No intake history.</p>
                )}
              </div>
            </LiquidPanel>

            {selectedLead.status === "lost" && (
              <LiquidPanel className="border-rose-200 p-4 dark:border-rose-500/20">
                <div className="flex items-center gap-2 text-rose-600">
                  <XCircle className="h-5 w-5" />
                  <h3 className="font-black">Lost reason</h3>
                </div>
                <p className="mt-3 text-sm text-slate-700 dark:text-white/70">
                  {selectedLead.lost_reason?.category || "—"}
                  {selectedLead.lost_reason?.competitor
                    ? ` · ${selectedLead.lost_reason.competitor}`
                    : ""}
                </p>
                {selectedLead.lost_reason?.details && (
                  <p className="mt-2 text-sm text-slate-500">
                    {selectedLead.lost_reason.details}
                  </p>
                )}
              </LiquidPanel>
            )}
          </div>
        </ResizableFloatingSidebar>
      )}

      {formOpen && (
        <ResizableFloatingSidebar
          open
          onClose={closeForm}
          title={formLead ? "Edit lead" : "New lead"}
          subtitle="Sales details, water qualification and pipeline stage"
          widthStorageKey="aquacrm:lead-form-width"
          initialWidth={760}
          minWidth={560}
          maxWidth={1000}
          footer={
            <div className="flex justify-end gap-2">
              <LiquidButton type="button" variant="ghost" onClick={closeForm}>
                Close
              </LiquidButton>
              <LiquidButton
                type="button"
                variant="danger"
                onClick={() => void clearLeadDraft()}
              >
                Clear draft
              </LiquidButton>
              <LiquidButton
                type="button"
                variant="primary"
                disabled={saving}
                onClick={submitForm}
              >
                {saving ? "Saving…" : formLead ? "Update lead" : "Create lead"}
              </LiquidButton>
            </div>
          }
        >
          <div className="space-y-5">
            <div className="rounded-2xl border border-emerald-400/15 bg-emerald-400/5 px-4 py-3 text-xs font-semibold text-emerald-100">
              Draft auto-saves locally. Closing keeps your work.
            </div>
            <LiquidPanel className="p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <LiquidInput
                  label="Contact name"
                  value={form.contact_name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      contact_name: event.target.value,
                    }))
                  }
                />
                <LiquidInput
                  label="Company / home"
                  value={form.company_name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      company_name: event.target.value,
                    }))
                  }
                />
                <LiquidInput
                  label="Phone"
                  value={form.phone}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      phone: event.target.value,
                    }))
                  }
                />
                <LiquidInput
                  label="Email"
                  type="email"
                  value={form.email}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      email: event.target.value,
                    }))
                  }
                />
                <LiquidInput
                  label="Source"
                  value={form.source}
                  placeholder="website, planner, whatsapp, referral..."
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      source: event.target.value,
                    }))
                  }
                />
                <LiquidDropdown
                  label="Payment status"
                  value={form.payment_status}
                  options={[
                    { value: "pending", label: "Pending" },
                    { value: "cod", label: "COD" },
                    { value: "paid", label: "Paid" },
                  ]}
                  onChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      payment_status: value,
                    }))
                  }
                />
                <LiquidDropdown
                  label="Pipeline stage"
                  value={form.status}
                  options={leadStatusOptions}
                  onChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      status: value as LeadStatus,
                    }))
                  }
                />
                <LiquidInput
                  label="Stage note"
                  value={form.stage_note}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      stage_note: event.target.value,
                    }))
                  }
                />
              </div>
              <LiquidTextarea
                wrapperClassName="mt-3"
                label="Notes"
                rows={3}
                value={form.notes}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
              />
            </LiquidPanel>

            <LiquidPanel className="p-4">
              <div className="flex items-center gap-2">
                <Droplets className="h-5 w-5 text-sky-500" />
                <h3 className="font-black text-neutral-950 dark:text-white">
                  Water & softener qualification
                </h3>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <LiquidInput
                  label="Locality"
                  value={form.qualification.locality}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      qualification: {
                        ...current.qualification,
                        locality: event.target.value,
                      },
                    }))
                  }
                />
                <LiquidInput
                  label="PIN code"
                  value={form.qualification.pincode}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      qualification: {
                        ...current.qualification,
                        pincode: event.target.value,
                      },
                    }))
                  }
                />
                <LiquidDropdown
                  label="Water source"
                  value={form.qualification.water_source}
                  options={waterSourceOptions}
                  onChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      qualification: {
                        ...current.qualification,
                        water_source: value,
                      },
                    }))
                  }
                />
                <LiquidDropdown
                  label="Hardness level"
                  value={form.qualification.hardness_level}
                  options={hardnessOptions}
                  onChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      qualification: {
                        ...current.qualification,
                        hardness_level: value,
                      },
                    }))
                  }
                />
                <LiquidInput
                  label="Hardness ppm"
                  type="number"
                  value={form.qualification.hardness_ppm}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      qualification: {
                        ...current.qualification,
                        hardness_ppm: event.target.value,
                      },
                    }))
                  }
                />
                <LiquidInput
                  label="Residents"
                  type="number"
                  value={form.qualification.residents}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      qualification: {
                        ...current.qualification,
                        residents: event.target.value,
                      },
                    }))
                  }
                />
                <LiquidInput
                  label="Bathrooms"
                  type="number"
                  value={form.qualification.bathrooms}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      qualification: {
                        ...current.qualification,
                        bathrooms: event.target.value,
                      },
                    }))
                  }
                />
                <LiquidDropdown
                  label="Product interest"
                  value={form.qualification.product_interest}
                  options={interestOptions}
                  onChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      qualification: {
                        ...current.qualification,
                        product_interest: value,
                      },
                    }))
                  }
                />
                <LiquidDropdown
                  label="Urgency"
                  value={form.qualification.urgency}
                  options={urgencyOptions}
                  onChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      qualification: {
                        ...current.qualification,
                        urgency: value,
                      },
                    }))
                  }
                />
                <LiquidInput
                  label="Budget min"
                  type="number"
                  value={form.qualification.budget_min}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      qualification: {
                        ...current.qualification,
                        budget_min: event.target.value,
                      },
                    }))
                  }
                />
                <LiquidInput
                  label="Budget max"
                  type="number"
                  value={form.qualification.budget_max}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      qualification: {
                        ...current.qualification,
                        budget_max: event.target.value,
                      },
                    }))
                  }
                />
                <LiquidInput
                  label="Recommended capacity (L)"
                  type="number"
                  value={form.qualification.recommended_capacity_liters}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      qualification: {
                        ...current.qualification,
                        recommended_capacity_liters: event.target.value,
                      },
                    }))
                  }
                />
                <LiquidInput
                  label="Recommended product"
                  value={form.qualification.recommended_product_name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      qualification: {
                        ...current.qualification,
                        recommended_product_name: event.target.value,
                      },
                    }))
                  }
                />
              </div>
              <LiquidTextarea
                wrapperClassName="mt-3"
                label="Water problem"
                rows={3}
                value={form.qualification.water_problem}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    qualification: {
                      ...current.qualification,
                      water_problem: event.target.value,
                    },
                  }))
                }
              />
            </LiquidPanel>

            {form.status === "lost" && (
              <LiquidPanel className="border-rose-200 p-4 dark:border-rose-500/20">
                <h3 className="font-black text-rose-600">Lost reason</h3>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <LiquidDropdown
                    label="Reason"
                    value={form.lost_reason_category}
                    options={lostReasonOptions}
                    onChange={(value) =>
                      setForm((current) => ({
                        ...current,
                        lost_reason_category: value,
                      }))
                    }
                  />
                  <LiquidInput
                    label="Competitor"
                    value={form.lost_reason_competitor}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        lost_reason_competitor: event.target.value,
                      }))
                    }
                  />
                </div>
                <LiquidTextarea
                  wrapperClassName="mt-3"
                  label="Details"
                  rows={2}
                  value={form.lost_reason_details}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      lost_reason_details: event.target.value,
                    }))
                  }
                />
              </LiquidPanel>
            )}
          </div>
        </ResizableFloatingSidebar>
      )}
    </>
  );
}
