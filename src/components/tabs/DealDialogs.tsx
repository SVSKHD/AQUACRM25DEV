import ResizableFloatingSidebar from "../ui/ResizableFloatingSidebar";
import {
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
  type DealsScreen,
} from "./useDealsScreen";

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
