import JobFormDrawer from "../modular/jobs/JobFormDrawer";
import JobConfirmDialog from "../modular/jobs/JobConfirmDialog";

import { type JobsScreenState } from "./useJobsScreen";

/** The job form drawer and the run/delete confirm (shared with the new UI). */
export function JobsDialogs({ s }: { s: JobsScreenState }) {
  const {
    drawer,
    setDrawer,
    actions,
    handleSaved,
    confirm,
    setConfirm,
    actionLabel,
    handleConfirm,
  } = s;
  return (
    <>
      <JobFormDrawer
        open={drawer.open}
        job={drawer.job}
        actions={actions}
        onClose={() => setDrawer({ open: false, job: null })}
        onSaved={handleSaved}
      />
      <JobConfirmDialog
        open={Boolean(confirm)}
        tone={confirm?.kind === "delete" ? "danger" : "warning"}
        title={
          confirm?.kind === "delete"
            ? `Delete "${confirm.job.name}"?`
            : `Run "${confirm?.job.name}" now?`
        }
        message={
          confirm?.kind === "delete"
            ? "The job and its schedule will be removed. This can't be undone."
            : `This job (${confirm ? actionLabel(confirm.job.action) : ""}) sends real messages to its recipients right away.`
        }
        confirmLabel={
          confirm?.kind === "delete" ? "Yes, delete" : "Yes, run now"
        }
        onConfirm={handleConfirm}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}
