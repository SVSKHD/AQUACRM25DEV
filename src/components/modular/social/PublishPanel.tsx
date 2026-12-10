import { useEffect, useState } from "react";
import { CalendarClock, Send, XCircle } from "lucide-react";
import {
  LiquidBadge,
  LiquidButton,
  LiquidInput,
  LiquidPanel,
} from "../../ui/liquid";
import { useToast } from "../../Toast";
import JobConfirmDialog from "../jobs/JobConfirmDialog";
import {
  socialPostsService,
  type Result,
} from "../../../services/socialPostsService";
import { SOCIAL_ERRORS, type SocialPost } from "../../../utils/socialPosts";
import {
  REEL_ERRORS,
  SCHEDULE_LABELS,
  istInputToIso,
  isoToIstInput,
  istLabel,
} from "../../../utils/socialReels";

// Publish now / Schedule for later / Reschedule / Cancel for an approved
// post. Times are typed and shown in Asia/Kolkata; the server stores UTC.
// The server publishes a schedule only because a person set it here; edits
// cancel it. Image posts keep their "Publish to Instagram" button; Reels
// publish through "Publish now" here (the server runs it in the background
// and waits for Instagram to finish processing the video).

const STATE_CLASSES: Record<string, string> = {
  scheduled: "bg-sky-500/20 text-sky-200",
  publishing: "bg-sky-500/20 text-sky-200",
  published: "bg-emerald-500/20 text-emerald-200",
  failed: "bg-rose-500/20 text-rose-200",
  cancelled: "bg-white/10 text-white/70",
};

const errorText = (result: { error?: string; code?: string }) =>
  (result.code && (REEL_ERRORS[result.code] || SOCIAL_ERRORS[result.code])) ||
  result.error ||
  "That didn't work.";

// Earliest time the server accepts (a minute ahead), rounded up to the next
// minute, as an IST datetime-local value.
const earliestInput = () => isoToIstInput(new Date(Date.now() + 2 * 60000));

export default function PublishPanel({
  post,
  canPublish,
  onChanged,
}: {
  post: SocialPost;
  /** social.review + instagram.publish */
  canPublish: boolean;
  onChanged: (post: SocialPost) => void;
}) {
  const { showToast } = useToast();
  const schedule = post.publishSchedule;
  const state = schedule?.state || null;
  const isReel = post.format === "reel";
  const [at, setAt] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"now" | "later" | "cancel" | null>(
    null,
  );

  useEffect(() => {
    setAt(state === "scheduled" ? isoToIstInput(schedule?.at || null) : "");
    setMessage(null);
  }, [post.postId, state, schedule?.at]);

  if (post.status === "published" && state !== "published") return null;
  const blockers = post.publishBlockers || [];
  const scheduled = state === "scheduled";
  const publishing = state === "publishing" || post.status === "publishing";
  const atIso = at ? istInputToIso(at) : null;
  const tooSoon = atIso
    ? new Date(atIso).getTime() < Date.now() + 60000
    : false;
  const blocked = blockers.length > 0;
  const showControls = canPublish && post.status !== "published" && !publishing;

  const run = async (
    name: string,
    call: () => Promise<Result<SocialPost>>,
    done: string,
  ) => {
    setBusy(name);
    setMessage(null);
    const result = await call();
    setBusy(null);
    if (result.error || !result.data) {
      setMessage(errorText(result));
      if (result.code === "REVISION_CONFLICT") {
        const fresh = await socialPostsService.get(post.postId);
        if (fresh.data) onChanged(fresh.data);
      }
      return;
    }
    showToast(done, "success");
    onChanged(result.data);
  };

  // Nothing to show: not approved, never scheduled, no blockers to explain.
  if (!showControls && !state && !publishing) return null;

  return (
    <LiquidPanel className="mt-4 space-y-3 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-bold text-white">
          <CalendarClock className="h-4 w-4" aria-hidden="true" />
          Publish
        </h3>
        {state && (
          <LiquidBadge className={STATE_CLASSES[state] || ""}>
            {SCHEDULE_LABELS[state] || state}
          </LiquidBadge>
        )}
      </div>

      {schedule && (
        <div className="space-y-1 text-sm text-white/80">
          {state === "scheduled" && schedule.at && (
            <p>Goes live {istLabel(schedule.at)}.</p>
          )}
          {state === "publishing" && (
            <p>
              Posting to Instagram now
              {isReel
                ? " (Instagram processes the video first; this can take a few minutes)"
                : ""}
              .
            </p>
          )}
          {state === "failed" && (
            <p className="text-rose-200">
              Publishing failed after {schedule.attempts} attempt
              {schedule.attempts === 1 ? "" : "s"}
              {schedule.lastError
                ? `: ${schedule.lastError.message || schedule.lastError.code}`
                : "."}
            </p>
          )}
          {state === "scheduled" && schedule.lastError && (
            <p className="text-amber-200">
              Attempt {schedule.attempts} failed (
              {schedule.lastError.message || schedule.lastError.code}); trying
              again{" "}
              {schedule.nextAttemptAt
                ? istLabel(schedule.nextAttemptAt)
                : "soon"}
              .
            </p>
          )}
          {state === "published" && schedule.finishedAt && (
            <p>Published {istLabel(schedule.finishedAt)}.</p>
          )}
          {schedule.note && (
            <p className="text-xs text-white/50">{schedule.note}</p>
          )}
        </div>
      )}

      {showControls && blocked && (
        <ul className="list-disc pl-5 text-sm text-amber-200">
          {blockers.map((b) => (
            <li key={b.code + b.message}>{b.message}</li>
          ))}
        </ul>
      )}

      {showControls && (
        <>
          <div className="flex flex-wrap items-end gap-2">
            {isReel && (
              <LiquidButton
                type="button"
                variant="primary"
                disabled={blocked || busy !== null}
                requestState={busy === "now" ? "loading" : "idle"}
                loadingLabel="Starting…"
                onClick={() => setConfirm("now")}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Publish now
              </LiquidButton>
            )}
            <LiquidInput
              label="Date and time (India time)"
              type="datetime-local"
              value={at}
              min={earliestInput()}
              disabled={blocked || busy !== null}
              onChange={(e) => setAt(e.target.value)}
              wrapperClassName="min-w-[14rem]"
            />
            <LiquidButton
              type="button"
              variant={isReel ? "soft" : "primary"}
              disabled={blocked || busy !== null || !atIso || tooSoon}
              requestState={busy === "later" ? "loading" : "idle"}
              loadingLabel="Scheduling…"
              onClick={() => setConfirm("later")}
            >
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
              {scheduled ? "Reschedule" : "Schedule"}
            </LiquidButton>
            {scheduled && (
              <LiquidButton
                type="button"
                variant="ghost"
                disabled={busy !== null}
                requestState={busy === "cancel" ? "loading" : "idle"}
                loadingLabel="Cancelling…"
                onClick={() => setConfirm("cancel")}
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                Cancel schedule
              </LiquidButton>
            )}
          </div>
          {tooSoon && (
            <p className="text-xs text-amber-200">
              Pick a time at least a minute from now, or use Publish now.
            </p>
          )}
          {!blocked && (
            <p className="text-xs text-white/50">
              Up to 60 days ahead. Editing the caption, the picture or the Reel
              cancels a schedule.
            </p>
          )}
        </>
      )}

      {message && <p className="text-sm text-rose-300">{message}</p>}

      <JobConfirmDialog
        open={confirm === "now"}
        title="Post this Reel to Instagram now?"
        message={`"${post.title}" is sent to @aquakart.co.in now with the caption shown, and is also shown in the feed. Instagram posts can't be edited after posting.`}
        confirmLabel="Publish now"
        tone="warning"
        onConfirm={() => {
          setConfirm(null);
          void run(
            "now",
            () => socialPostsService.schedule(post, null),
            "Publishing started. This page updates when it's live.",
          );
        }}
        onCancel={() => setConfirm(null)}
      />
      <JobConfirmDialog
        open={confirm === "later"}
        title={scheduled ? "Change the publish time?" : "Schedule this post?"}
        message={`"${post.title}" goes live on @aquakart.co.in by itself at ${atIso ? istLabel(atIso) : ""}, with the caption shown.`}
        confirmLabel={scheduled ? "Reschedule" : "Schedule"}
        tone="warning"
        onConfirm={() => {
          setConfirm(null);
          if (!atIso) return;
          void run(
            "later",
            () => socialPostsService.schedule(post, atIso),
            `Scheduled for ${istLabel(atIso)}.`,
          );
        }}
        onCancel={() => setConfirm(null)}
      />
      <JobConfirmDialog
        open={confirm === "cancel"}
        title="Cancel the scheduled publish?"
        message="The post stays approved and is not published until someone publishes or schedules it again."
        confirmLabel="Cancel schedule"
        tone="warning"
        onConfirm={() => {
          setConfirm(null);
          void run(
            "cancel",
            () => socialPostsService.cancelSchedule(post),
            "Schedule cancelled.",
          );
        }}
        onCancel={() => setConfirm(null)}
      />
    </LiquidPanel>
  );
}
