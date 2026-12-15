import {
  Calendar,
  Edit2,
  Plus,
  RefreshCw,
  TrendingUp,
  Trash2,
} from "lucide-react";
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
import {
  type DealStage,
  stageOptions,
  lostReasonOptions,
  leadLabel,
  stageClass,
  useDealsScreen,
  type DealsScreen,
} from "./useDealsScreen";

export default function DealsTab() {
  const s = useDealsScreen();
  const {
    deals,
    deleteDeal,
    fetchDeals,
    filteredDeals,
    loading,
    openCreate,
    openEdit,
    search,
    setSearch,
    setStageFilter,
    stageFilter,
    totalPipeline,
    weightedPipeline,
  } = s;
  return (
    <div className="space-y-6">
      <TabInnerContent
        title="Deals"
        description="Lead-linked Aquakart opportunities, quotations and closing outcomes"
      >
        <div className="space-y-5 p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <LiquidPanel className="p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Open pipeline
              </p>
              <p className="mt-1 text-2xl font-black text-neutral-950 dark:text-white">
                ₹{totalPipeline.toLocaleString("en-IN")}
              </p>
            </LiquidPanel>
            <LiquidPanel className="p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Weighted value
              </p>
              <p className="mt-1 text-2xl font-black text-blue-600">
                ₹{Math.round(weightedPipeline).toLocaleString("en-IN")}
              </p>
            </LiquidPanel>
            <LiquidPanel className="p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Won
              </p>
              <p className="mt-1 text-2xl font-black text-emerald-600">
                {deals.filter((deal) => deal.stage === "closed_won").length}
              </p>
            </LiquidPanel>
          </div>

          <div className="grid gap-3 md:grid-cols-[1fr_.55fr_auto]">
            <LiquidInput
              aria-label="Search deals"
              placeholder="Search deal, lead, customer, quote..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <LiquidDropdown
              value={stageFilter}
              options={[{ value: "all", label: "All stages" }, ...stageOptions]}
              onChange={setStageFilter}
            />
            <div className="flex gap-2">
              <LiquidButton type="button" variant="soft" onClick={fetchDeals}>
                <RefreshCw className="h-4 w-4" />
              </LiquidButton>
              <LiquidButton
                type="button"
                variant="primary"
                onClick={openCreate}
              >
                <Plus className="h-4 w-4" /> Add deal
              </LiquidButton>
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Loading deals…
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {filteredDeals.map((deal) => (
                <LiquidPanel key={deal.id} className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="h-5 w-5 text-orange-500" />
                        <h3 className="truncate text-lg font-black text-neutral-950 dark:text-white">
                          {deal.title}
                        </h3>
                      </div>
                      <p className="mt-2 text-2xl font-black text-emerald-600">
                        ₹{deal.amount.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <LiquidBadge className={stageClass(deal.stage)}>
                      {stageOptions.find(
                        (option) => option.value === deal.stage,
                      )?.label || deal.stage}
                    </LiquidBadge>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Probability</span>
                      <span className="font-bold text-neutral-950 dark:text-white">
                        {deal.probability}%
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-500"
                        style={{ width: `${deal.probability}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 space-y-2 text-sm text-slate-600 dark:text-white/60">
                    <p>{leadLabel(deal.lead_id)}</p>
                    {deal.expected_close_date && (
                      <p className="flex items-center gap-2">
                        <Calendar className="h-4 w-4" />
                        {new Date(deal.expected_close_date).toLocaleDateString(
                          "en-IN",
                        )}
                      </p>
                    )}
                    {deal.quotation_id && (
                      <p className="truncate text-xs">
                        Quote:{" "}
                        {typeof deal.quotation_id === "string"
                          ? deal.quotation_id
                          : (deal.quotation_id as any)?.quotationNo || "Linked"}
                      </p>
                    )}
                  </div>

                  {deal.notes && (
                    <p className="mt-3 line-clamp-2 text-sm text-slate-500">
                      {deal.notes}
                    </p>
                  )}

                  {deal.stage === "closed_lost" && (
                    <div className="mt-3 rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                      Lost: {deal.lost_reason?.category || "—"}
                      {deal.lost_reason?.competitor
                        ? ` · ${deal.lost_reason.competitor}`
                        : ""}
                    </div>
                  )}

                  <div className="mt-4 flex gap-2">
                    <LiquidButton
                      type="button"
                      variant="soft"
                      className="flex-1"
                      onClick={() => openEdit(deal)}
                    >
                      <Edit2 className="h-4 w-4" /> Edit
                    </LiquidButton>
                    <LiquidButton
                      type="button"
                      variant="danger"
                      onClick={() => deleteDeal(deal)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </LiquidButton>
                  </div>
                </LiquidPanel>
              ))}
            </div>
          )}
        </div>
      </TabInnerContent>

      <DealDialogs s={s} />
    </div>
  );
}

/** Drawers shared by the classic tab and the new UI. */
export function DealDialogs({ s }: { s: DealsScreen }) {
  const {
    clearDealDraft,
    closeForm,
    editingDeal,
    form,
    formOpen,
    leadOptions,
    saveDeal,
    saving,
    setForm,
  } = s;
  return (
    <>
      {formOpen && (
        <ResizableFloatingSidebar
          open
          onClose={closeForm}
          title={editingDeal ? "Edit deal" : "New deal"}
          subtitle="Link the opportunity to a CRM lead and downstream sale records"
          widthStorageKey="aquacrm:deal-form-width"
          initialWidth={700}
          minWidth={520}
          maxWidth={920}
          footer={
            <div className="flex justify-end gap-2">
              <LiquidButton type="button" variant="ghost" onClick={closeForm}>
                Close
              </LiquidButton>
              <LiquidButton
                type="button"
                variant="danger"
                onClick={() => void clearDealDraft()}
              >
                Clear draft
              </LiquidButton>
              <LiquidButton
                type="button"
                variant="primary"
                disabled={saving}
                onClick={saveDeal}
              >
                {saving
                  ? "Saving…"
                  : editingDeal
                    ? "Update deal"
                    : "Create deal"}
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
                  wrapperClassName="sm:col-span-2"
                  label="Deal title"
                  value={form.title}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                />
                <LiquidInput
                  label="Amount"
                  type="number"
                  value={form.amount}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      amount: event.target.value,
                    }))
                  }
                />
                <LiquidInput
                  label="Probability %"
                  type="number"
                  min={0}
                  max={100}
                  value={form.probability}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      probability: event.target.value,
                    }))
                  }
                />
                <LiquidDropdown
                  label="Stage"
                  value={form.stage}
                  options={stageOptions}
                  onChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      stage: value as DealStage,
                    }))
                  }
                />
                <LiquidInput
                  label="Expected close"
                  type="date"
                  value={form.expected_close_date}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      expected_close_date: event.target.value,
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
              <h3 className="font-black text-neutral-950 dark:text-white">
                Relationships
              </h3>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <LiquidDropdown
                  wrapperClassName="sm:col-span-2"
                  label="Lead"
                  value={form.lead_id}
                  options={[
                    { value: "", label: "No linked lead" },
                    ...leadOptions.map((lead) => ({
                      value: lead.id,
                      label: `${lead.contact_name}${lead.phone ? ` · ${lead.phone}` : ""}`,
                    })),
                  ]}
                  onChange={(value) =>
                    setForm((current) => ({ ...current, lead_id: value }))
                  }
                />
                <LiquidInput
                  label="Customer ID"
                  value={form.customer_id}
                  placeholder="online ID or offline:..."
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      customer_id: event.target.value,
                    }))
                  }
                />
                <LiquidDropdown
                  label="Customer type"
                  value={form.customer_type}
                  options={[
                    { value: "", label: "Not specified" },
                    { value: "online", label: "Online" },
                    { value: "offline", label: "Offline" },
                  ]}
                  onChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      customer_type: value,
                    }))
                  }
                />
                <LiquidInput
                  label="Quotation ID"
                  value={form.quotation_id}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      quotation_id: event.target.value,
                    }))
                  }
                />
                <LiquidInput
                  label="Order ID"
                  value={form.order_id}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      order_id: event.target.value,
                    }))
                  }
                />
                <LiquidDropdown
                  label="Order type"
                  value={form.order_type}
                  options={[
                    { value: "", label: "Not specified" },
                    { value: "crm", label: "CRM order" },
                    { value: "ecommerce", label: "Ecommerce order" },
                  ]}
                  onChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      order_type: value,
                    }))
                  }
                />
              </div>
            </LiquidPanel>

            {form.stage === "closed_lost" && (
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
