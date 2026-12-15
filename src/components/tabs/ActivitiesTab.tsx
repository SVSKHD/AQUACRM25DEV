import {
  Calendar,
  CheckCircle2,
  Edit2,
  Plus,
  RefreshCw,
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
  type ActivityType,
  type ActivityStatus,
  type RelatedType,
  activityTypeOptions,
  relatedTypeOptions,
  activityIcon,
  formatDateTime,
  useActivitiesScreen,
  type ActivitiesScreen,
} from "./useActivitiesScreen";

export default function ActivitiesTab() {
  const s = useActivitiesScreen();
  const {
    activities,
    deleteActivity,
    fetchActivities,
    loading,
    openCreate,
    openEdit,
    overdueCount,
    relatedLabel,
    setStatusFilter,
    setTypeFilter,
    statusFilter,
    toggleStatus,
    typeFilter,
  } = s;
  return (
    <div className="space-y-6">
      <TabInnerContent
        title="Sales Activities"
        description="Calls, emails, meetings, tasks and notes linked to CRM records"
      >
        <div className="space-y-5 p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <LiquidPanel className="p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Pending
              </p>
              <p className="mt-1 text-2xl font-black text-blue-600">
                {
                  activities.filter((activity) => activity.status === "pending")
                    .length
                }
              </p>
            </LiquidPanel>
            <LiquidPanel className="p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Overdue
              </p>
              <p className="mt-1 text-2xl font-black text-rose-600">
                {overdueCount}
              </p>
            </LiquidPanel>
            <LiquidPanel className="p-4">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Completed
              </p>
              <p className="mt-1 text-2xl font-black text-emerald-600">
                {
                  activities.filter(
                    (activity) => activity.status === "completed",
                  ).length
                }
              </p>
            </LiquidPanel>
          </div>

          <div className="grid gap-3 md:grid-cols-[.6fr_.6fr_auto]">
            <LiquidDropdown
              value={statusFilter}
              options={[
                { value: "all", label: "All statuses" },
                { value: "pending", label: "Pending" },
                { value: "completed", label: "Completed" },
              ]}
              onChange={(value) =>
                setStatusFilter(value as "all" | ActivityStatus)
              }
            />
            <LiquidDropdown
              value={typeFilter}
              options={[
                { value: "all", label: "All activity types" },
                ...activityTypeOptions,
              ]}
              onChange={(value) => setTypeFilter(value as "all" | ActivityType)}
            />
            <div className="flex gap-2">
              <LiquidButton
                type="button"
                variant="soft"
                onClick={fetchActivities}
              >
                <RefreshCw className="h-4 w-4" />
              </LiquidButton>
              <LiquidButton
                type="button"
                variant="primary"
                onClick={openCreate}
              >
                <Plus className="h-4 w-4" /> Add activity
              </LiquidButton>
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Loading activities…
            </div>
          ) : (
            <div className="space-y-3">
              {activities.map((activity) => {
                const Icon = activityIcon[activity.type] || CheckCircle2;
                const overdue =
                  activity.status === "pending" &&
                  Boolean(activity.due_date) &&
                  new Date(activity.due_date as string).getTime() < Date.now();

                return (
                  <LiquidPanel
                    key={activity.id}
                    className={`p-4 ${activity.status === "completed" ? "opacity-70" : ""}`}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                      <button
                        type="button"
                        onClick={() => toggleStatus(activity)}
                        className={`mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                          activity.status === "completed"
                            ? "border-emerald-500 bg-emerald-500 text-white"
                            : "border-slate-200 bg-white text-slate-500 dark:border-white/10 dark:bg-white/5"
                        }`}
                        aria-label={
                          activity.status === "completed"
                            ? "Reopen activity"
                            : "Complete activity"
                        }
                      >
                        <Icon className="h-4 w-4" />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3
                              className={`font-black text-neutral-950 dark:text-white ${
                                activity.status === "completed"
                                  ? "line-through"
                                  : ""
                              }`}
                            >
                              {activity.title}
                            </h3>
                            <p className="mt-1 text-xs text-slate-500">
                              {activity.type} · {activity.related_to} ·{" "}
                              {relatedLabel(activity)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {overdue && (
                              <LiquidBadge className="bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                                Overdue
                              </LiquidBadge>
                            )}
                            <LiquidBadge>{activity.status}</LiquidBadge>
                          </div>
                        </div>

                        {activity.description && (
                          <p className="mt-3 text-sm text-slate-600 dark:text-white/60">
                            {activity.description}
                          </p>
                        )}

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                          <p className="flex items-center gap-2 text-xs text-slate-500">
                            <Calendar className="h-4 w-4" />
                            Due {formatDateTime(activity.due_date)}
                          </p>
                          <div className="flex gap-2">
                            <LiquidButton
                              type="button"
                              variant="soft"
                              onClick={() => openEdit(activity)}
                            >
                              <Edit2 className="h-4 w-4" /> Edit
                            </LiquidButton>
                            <LiquidButton
                              type="button"
                              variant="danger"
                              onClick={() => deleteActivity(activity)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </LiquidButton>
                          </div>
                        </div>
                      </div>
                    </div>
                  </LiquidPanel>
                );
              })}
            </div>
          )}
        </div>
      </TabInnerContent>

      <ActivityDialogs s={s} />
    </div>
  );
}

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
