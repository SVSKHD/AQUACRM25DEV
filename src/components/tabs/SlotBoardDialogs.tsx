import ContentJobDrawer from "../modular/content/ContentJobDrawer";
import JobConfirmDialog from "../modular/jobs/JobConfirmDialog";
import BannerRequestDrawer from "../modular/content/BannerRequestDrawer";
import { type SlotBoardState } from "./useSlotBoardScreen";

/** Detail drawer, banner request drawer and the skip confirm (shared with the new UI). */
export function SlotBoardDialogs({ s }: { s: SlotBoardState }) {
  const {
    load,
    runAction,
    timeZone,
    bannersOpen,
    setBannersOpen,
    confirm,
    setConfirm,
    detailKey,
    setDetailKey,
  } = s;
  return (
    <>
      <ContentJobDrawer
        jobKey={detailKey}
        timeZone={timeZone}
        onClose={() => setDetailKey(null)}
      />
      <BannerRequestDrawer
        open={bannersOpen}
        onClose={() => setBannersOpen(false)}
        onQueued={() => {
          void load(true);
          window.setTimeout(() => void load(true), 5000);
        }}
      />
      <JobConfirmDialog
        open={confirm !== null}
        title={`Skip the ${confirm?.job.slot || ""} slot?`}
        message="No draft will be made for this slot today, and no spare post takes its place. You can bring it back with Resume while there's still time."
        confirmLabel="Skip slot"
        onConfirm={() => {
          const pending = confirm;
          setConfirm(null);
          if (pending) void runAction(pending.job, pending.action);
        }}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}
