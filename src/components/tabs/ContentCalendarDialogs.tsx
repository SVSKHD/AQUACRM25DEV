import ContentJobDrawer from "../modular/content/ContentJobDrawer";
import JobConfirmDialog from "../modular/jobs/JobConfirmDialog";
import CalendarItemDrawer, {
  describeChange,
} from "../modular/calendar/CalendarItemDrawer";
import { ReviewDrawer } from "./SocialReviewDrawer";
import type { ContentCalendarScreenState } from "./useContentCalendarScreen";

// The Content Calendar's drawers and confirmations: one item, its job, its
// social post, a move by drag and drop, and pause / resume.
export function ContentCalendarDialogs({
  s,
}: {
  s: ContentCalendarScreenState;
}) {
  const { pending, toggle, busy, timeZone } = s;
  const text = pending ? describeChange(pending, timeZone) : null;
  return (
    <>
      <CalendarItemDrawer
        item={s.openItem}
        timeZone={timeZone}
        canManage={s.manage}
        onClose={() => s.setOpenItem(null)}
        onChanged={() => void s.load(true)}
        onOpenPost={(postId) => void s.openPostById(postId)}
        onOpenJob={(key) => s.setOpenJob(key)}
        onOpenSettings={s.openSettings}
      />
      <ContentJobDrawer
        jobKey={s.openJob}
        timeZone={timeZone}
        onClose={() => s.setOpenJob(null)}
      />
      <ReviewDrawer
        post={s.openPost}
        onClose={() => {
          s.setOpenPost(null);
          void s.load(true);
        }}
        onChanged={(post) => s.setOpenPost(post)}
      />
      <JobConfirmDialog
        open={Boolean(pending)}
        title={text?.title || ""}
        message={text?.message || ""}
        confirmLabel={busy ? "Working…" : text?.confirm || "Confirm"}
        onConfirm={() => void s.confirmPending()}
        onCancel={() => !busy && s.setPending(null)}
      />
      <JobConfirmDialog
        open={Boolean(toggle)}
        title={toggle?.enable ? "Resume automation?" : "Pause automation?"}
        message={toggle?.text || ""}
        confirmLabel={busy ? "Working…" : toggle?.enable ? "Resume" : "Pause"}
        tone={toggle?.enable ? "warning" : "danger"}
        onConfirm={() => void s.confirmToggle()}
        onCancel={() => !busy && s.setToggle(null)}
      />
    </>
  );
}
