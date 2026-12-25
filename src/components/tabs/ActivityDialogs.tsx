import ResizableFloatingSidebar from "../ui/ResizableFloatingSidebar";
import {
  LiquidButton,
  LiquidDropdown,
  LiquidInput,
  LiquidPanel,
  LiquidTextarea,
} from "../ui/liquid";
import {
  type ActivityType,
  type ActivityStatus,
  type RelatedType,
  activityTypeOptions,
  relatedTypeOptions,
  type ActivitiesScreen,
} from "./useActivitiesScreen";

/** Drawers shared by the classic tab and the new UI. */
export function ActivityDialogs({ s }: { s: ActivitiesScreen }) {
  const {
    clearActivityDraft,
    closeForm,
    editingActivity,
    form,
    formOpen,
    relationOptions,
    saveActivity,
    saving,
    setForm,
  } = s;
  return (
    <>
      {formOpen && (
        <ResizableFloatingSidebar
          open
          onClose={closeForm}
          title={editingActivity ? "Edit activity" : "New activity"}
          subtitle="Link every sales action to a lead, customer or deal"
          widthStorageKey="aquacrm:activity-form-width"
          initialWidth={620}
          minWidth={480}
          maxWidth={860}
          footer={
            <div className="flex justify-end gap-2">
              <LiquidButton type="button" variant="ghost" onClick={closeForm}>
                Close
              </LiquidButton>
              <LiquidButton
                type="button"
                variant="danger"
                onClick={() => void clearActivityDraft()}
              >
                Clear draft
              </LiquidButton>
              <LiquidButton
                type="button"
                variant="primary"
                disabled={saving}
                onClick={saveActivity}
              >
                {saving
                  ? "Saving…"
                  : editingActivity
                    ? "Update activity"
                    : "Create activity"}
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
                  label="Title"
                  value={form.title}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                />
                <LiquidDropdown
                  label="Activity type"
                  value={form.type}
                  options={activityTypeOptions}
                  onChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      type: value as ActivityType,
                    }))
                  }
                />
                <LiquidDropdown
                  label="Status"
                  value={form.status}
                  options={[
                    { value: "pending", label: "Pending" },
                    { value: "completed", label: "Completed" },
                  ]}
                  onChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      status: value as ActivityStatus,
                    }))
                  }
                />
                <LiquidDropdown
                  label="Related to"
                  value={form.related_to}
                  options={relatedTypeOptions}
                  onChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      related_to: value as RelatedType,
                      related_id: "",
                    }))
                  }
                />
                <LiquidDropdown
                  label="Related record"
                  value={form.related_id}
                  options={relationOptions}
                  onChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      related_id: value,
                    }))
                  }
                />
                <LiquidInput
                  wrapperClassName="sm:col-span-2"
                  label="Due date & time"
                  type="datetime-local"
                  value={form.due_date}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      due_date: event.target.value,
                    }))
                  }
                />
              </div>
              <LiquidTextarea
                wrapperClassName="mt-3"
                label="Description"
                rows={4}
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
              />
            </LiquidPanel>
          </div>
        </ResizableFloatingSidebar>
      )}
    </>
  );
}
