import { useEffect, useState } from "react";
import {
  AtSign,
  Bot,
  CalendarClock,
  ExternalLink,
  RotateCcw,
  Send,
  SkipForward,
  UserCheck,
  XCircle,
} from "lucide-react";
import {
  LiquidBadge,
  LiquidButton,
  LiquidCheckbox,
  LiquidInput,
  LiquidPanel,
} from "../../ui/liquid";
import { useToast } from "../../Toast";
import JobConfirmDialog from "../jobs/JobConfirmDialog";
import { useThreadsCrossPost } from "../../../hooks/useThreadsCrossPost";
import {
  socialPostsService,
  type Result,
} from "../../../services/socialPostsService";
import {
  PUBLISH_STATE_LABELS,
  SOCIAL_ERRORS,
  type SocialPost,
} from "../../../utils/socialPosts";
import {
  REEL_ERRORS,
  SCHEDULE_LABELS,
  istInputToIso,
  isoToIstInput,
  istLabel,
  megabytes,
} from "../../../utils/socialReels";
import {
  CLEANUP_LABELS,
  STORY_LABELS,
  THREADS_ERRORS,
  THREADS_LABELS,
  THREADS_SKIP_REASONS,
  nextPublishTimes,
  storyRetryable,
  threadsFollowsSetting,
  threadsRetryable,
  threadsSkippable,
} from "../../../utils/socialV2";

// Publish now / Schedule for later / Reschedule / Cancel for an approved
// post. Times are typed and shown in Asia/Kolkata; the server stores UTC.
// The server publishes a schedule only because a person set it here; edits
// cancel it. Image posts keep their "Publish to Instagram" button; Reels
// publish through "Publish now" here (the server runs it in the background
// and waits for Instagram to finish processing the video). After the Reel
// (shared to the feed) the server posts the same video as a Story, tracked
// separately: a failed or uncertain Story is retried on its own here, never
// the Reel. Media cleanup status is shown once both are done.
// "Also post to the Story" (post.storyOnPublish) is set per post before
// publishing; null follows Blog Automation → Settings (on by default).
// Picture posts post their picture as the Story.
// Threads: "Also post it to Threads" (post.threadsOnPublish; null follows
// social.threads.crossPost, off by default). After publishing the same
// picture or video goes to Threads, tracked on its own: Try again / Skip
// Threads here never touch the Instagram post.

const STORY_CLASSES: Record<string, string> = {
  pending: "bg-sky-500/20 text-sky-200",
  publishing: "bg-sky-500/20 text-sky-200",
  verified: "bg-emerald-500/20 text-emerald-200",
  failed: "bg-rose-500/20 text-rose-200",
  uncertain: "bg-amber-500/20 text-amber-200",
  skipped: "bg-white/10 text-white/70",
};

const THREADS_CLASSES: Record<string, string> = {
  ...STORY_CLASSES,
  published: "bg-emerald-500/20 text-emerald-200",
};

// Threads links only (threads.net / threads.com).
const THREADS_LINK = /^https:\/\/(www\.)?threads\.(net|com)\//;

const STATE_CLASSES: Record<string, string> = {
  queued: "bg-sky-500/20 text-sky-200",
  processing: "bg-sky-500/20 text-sky-200",
  rendering: "bg-amber-500/20 text-amber-200",
  verified: "bg-emerald-500/20 text-emerald-200",
  uncertain: "bg-amber-500/20 text-amber-200",
  scheduled: "bg-sky-500/20 text-sky-200",
  publishing: "bg-sky-500/20 text-sky-200",
  published: "bg-emerald-500/20 text-emerald-200",
  failed: "bg-rose-500/20 text-rose-200",
  cancelled: "bg-white/10 text-white/70",
};

// What Instagram is doing while a post goes out (publishing.instagram.step).
const STEP_TEXT: Record<string, string> = {
  container: "Sending the media to Instagram",
  processing:
    "Instagram is processing the media (a Reel can take a few minutes)",
  publishing: "Publishing on Instagram",
  verifying: "Checking that it is live on Instagram",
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
  const [confirm, setConfirm] = useState<
    | "now"
    | "later"
    | "cancel"
    | "story"
    | "threads"
    | "threadsSkip"
    | "manual"
    | null
  >(null);
  const crossPost = useThreadsCrossPost();

  useEffect(() => {
    setAt(state === "scheduled" ? isoToIstInput(schedule?.at || null) : "");
    setMessage(null);
  }, [post.postId, state, schedule?.at]);

  const story = post.story;
  const cleanup = post.cleanup;
  const permalink =
    post.campaign?.reelPermalink || post.instagram?.permalink || null;
  const threads = post.threads;
  const hasAfterPublish = Boolean(story || cleanup || threads);
  if (post.status === "published" && state !== "published" && !hasAfterPublish)
    return null;
  const blockers = post.publishBlockers || [];
  const scheduled = state === "scheduled";
  const publishing = state === "publishing" || post.status === "publishing";
  const atIso = at ? istInputToIso(at) : null;
  const tooSoon = atIso
    ? new Date(atIso).getTime() < Date.now() + 60000
    : false;
  const blocked = blockers.length > 0;
  const showControls = canPublish && post.status !== "published" && !publishing;
  const storyOn = post.storyOnPublish !== false;
  const threadsOn = threadsFollowsSetting(
    post.threadsOnPublish,
    crossPost ?? undefined,
  );
  // The tick shows only when the server knows Threads (setting present) or
  // the post already has a choice.
  const threadsKnown = crossPost !== null || post.threadsOnPublish !== null;
  const storyNote = `${
    storyOn
      ? `The same ${isReel ? "video" : "picture"} then goes to the account's Story.`
      : "No Story is posted."
  }${threadsKnown && threadsOn ? " It is also posted to Threads with the same caption." : ""}`;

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

  // Automatic publishing (an MCP client with social:autopublish): no person
  // approved this post. A pending one can be handed back to people.
  const autoMode = post.publishMode.mode !== "manual";
  const autoPending = Boolean(schedule?.auto && scheduled);
  const autoClient = schedule?.client || post.publishMode.client;
  const log = [...post.log].reverse();

  // Nothing to show: not approved, never scheduled, no blockers to explain.
  if (!showControls && !state && !publishing && !hasAfterPublish && !autoMode)
    return null;
  const suggestions = nextPublishTimes(new Date());

  return (
    <LiquidPanel className="mt-4 space-y-3 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-bold text-white">
          <CalendarClock className="h-4 w-4" aria-hidden="true" />
          Publish
        </h3>
        {post.publishState ? (
          <LiquidBadge className={STATE_CLASSES[post.publishState] || ""}>
            {PUBLISH_STATE_LABELS[post.publishState]}
          </LiquidBadge>
        ) : (
          state && (
            <LiquidBadge className={STATE_CLASSES[state] || ""}>
              {SCHEDULE_LABELS[state] || state}
            </LiquidBadge>
          )
        )}
      </div>

      {(autoMode || schedule?.auto) && (
        <div className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-violet-400/30 bg-violet-500/10 px-3 py-2 text-sm">
          <p className="flex min-w-0 items-start gap-2 text-violet-100">
            <Bot className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Automatic publishing
              {post.publishMode.mode === "auto_now"
                ? " · publish now"
                : post.publishMode.mode === "auto_scheduled" &&
                    post.publishMode.at
                  ? ` · ${istLabel(post.publishMode.at)}`
                  : ""}
              {autoClient ? ` · ${autoClient}` : ""}.{" "}
              {autoPending
                ? "No person approved it; it is checked again right before it goes out."
                : post.publishMode.mode === "manual"
                  ? post.publishMode.note || "Back to manual approval."
                  : "Approved automatically, not by a person."}
            </span>
          </p>
          {autoPending && canPublish && (
            <LiquidButton
              type="button"
              variant="soft"
              disabled={busy !== null}
              requestState={busy === "manual" ? "loading" : "idle"}
              loadingLabel="Switching…"
              onClick={() => setConfirm("manual")}
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              Switch to manual approval
            </LiquidButton>
          )}
        </div>
      )}

      {schedule && (
        <div className="space-y-1 text-sm text-white/80">
          {state === "scheduled" && schedule.mode === "now" && (
            <p>Queued: posting starts within a minute. Nothing is live yet.</p>
          )}
          {state === "scheduled" && schedule.mode !== "now" && schedule.at && (
            <p>Goes live {istLabel(schedule.at)}.</p>
          )}
          {publishing && (
            <p>
              {(post.instagram?.step && STEP_TEXT[post.instagram.step]) ||
                `Posting to Instagram${
                  isReel
                    ? " (Instagram processes the video first; this can take a few minutes)"
                    : ""
                }`}
              . Nothing to do here; it updates by itself.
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

      {hasAfterPublish && (
        <div className="space-y-2 rounded-lg bg-white/5 p-2 text-sm text-white/80">
          {permalink &&
            /^https:\/\/(www\.)?instagram\.com\//.test(permalink) && (
              <a
                href={permalink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sky-300 underline"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                {isReel
                  ? "Open the Reel on Instagram"
                  : "Open the post on Instagram"}
              </a>
            )}
          {story && (
            <div className="flex flex-wrap items-center gap-2">
              <LiquidBadge className={STORY_CLASSES[story.state] || ""}>
                {STORY_LABELS[story.state] || story.state}
              </LiquidBadge>
              {story.state === "pending" && story.nextAttemptAt && (
                <span className="text-xs text-white/60">
                  next try {istLabel(story.nextAttemptAt)}
                  {story.attempts ? ` · attempt ${story.attempts + 1}` : ""}
                </span>
              )}
              {story.state === "verified" && story.verifiedAt && (
                <span className="text-xs text-white/60">
                  checked on Instagram {istLabel(story.verifiedAt)}
                </span>
              )}
              {story.lastError && story.state !== "verified" && (
                <span className="w-full text-xs text-rose-200">
                  {story.lastError.message || story.lastError.code}
                </span>
              )}
              {story.state === "uncertain" && (
                <span className="w-full text-xs text-amber-200">
                  Instagram may have posted the Story without confirming. Check
                  the account's Stories before retrying, or it may appear twice.
                </span>
              )}
              {canPublish && storyRetryable(story) && (
                <LiquidButton
                  type="button"
                  variant="soft"
                  disabled={busy !== null}
                  requestState={busy === "story" ? "loading" : "idle"}
                  loadingLabel="Queuing…"
                  onClick={() => setConfirm("story")}
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Retry the Story only
                </LiquidButton>
              )}
            </div>
          )}
          {(threads || threadsRetryable(post.status, null)) && (
            <div className="flex flex-wrap items-center gap-2">
              {threads ? (
                <LiquidBadge className={THREADS_CLASSES[threads.state] || ""}>
                  {THREADS_LABELS[threads.state] || threads.state}
                </LiquidBadge>
              ) : (
                <LiquidBadge className={THREADS_CLASSES.skipped}>
                  Not sent to Threads
                </LiquidBadge>
              )}
              {threads?.state === "pending" && threads.nextAttemptAt && (
                <span className="text-xs text-white/60">
                  next try {istLabel(threads.nextAttemptAt)}
                  {threads.attempts ? ` · attempt ${threads.attempts + 1}` : ""}
                </span>
              )}
              {threads?.state === "skipped" && threads.skippedReason && (
                <span className="text-xs text-white/60">
                  {THREADS_SKIP_REASONS[threads.skippedReason] ||
                    threads.skippedReason}
                </span>
              )}
              {threads?.permalink && THREADS_LINK.test(threads.permalink) && (
                <a
                  href={threads.permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sky-300 underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Open on Threads
                </a>
              )}
              {threads?.textShortened && threads.state === "published" && (
                <span className="w-full text-xs text-white/60">
                  The caption was shortened to fit Threads' 500 characters.
                </span>
              )}
              {threads?.lastError &&
                !["published", "skipped"].includes(threads.state) && (
                  <span className="w-full text-xs text-rose-200">
                    {THREADS_ERRORS[threads.lastError.code] ||
                      threads.lastError.message ||
                      threads.lastError.code}
                  </span>
                )}
              {canPublish && threadsRetryable(post.status, threads) && (
                <LiquidButton
                  type="button"
                  variant="soft"
                  disabled={busy !== null}
                  requestState={busy === "threads" ? "loading" : "idle"}
                  loadingLabel="Queuing…"
                  onClick={() => setConfirm("threads")}
                >
                  {threads && threads.state !== "skipped" ? (
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <AtSign className="h-4 w-4" aria-hidden="true" />
                  )}
                  {threads && threads.state !== "skipped"
                    ? "Try Threads again"
                    : "Post to Threads"}
                </LiquidButton>
              )}
              {canPublish && threadsSkippable(threads) && (
                <LiquidButton
                  type="button"
                  variant="ghost"
                  disabled={busy !== null}
                  requestState={busy === "threadsSkip" ? "loading" : "idle"}
                  loadingLabel="Skipping…"
                  onClick={() => setConfirm("threadsSkip")}
                >
                  <SkipForward className="h-4 w-4" aria-hidden="true" />
                  Skip Threads
                </LiquidButton>
              )}
            </div>
          )}
          {cleanup && (
            <p className="text-xs text-white/60">
              {CLEANUP_LABELS[cleanup.state] || cleanup.state}
              {cleanup.state === "completed"
                ? ` · ${cleanup.deleted} file${cleanup.deleted === 1 ? "" : "s"} removed from Cloudinary (${megabytes(cleanup.bytesRecovered) || "0 MB"})`
                : ""}
              {cleanup.kept.length
                ? ` · ${cleanup.kept.length} kept (still used elsewhere)`
                : ""}
              {cleanup.lastError ? ` · ${cleanup.lastError.message}` : ""}
            </p>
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
          <div>
            <LiquidCheckbox
              checked={storyOn}
              disabled={busy !== null}
              onChange={(e) => {
                const enabled = e.target.checked;
                void run(
                  "storyOption",
                  () => socialPostsService.setStoryOption(post.postId, enabled),
                  enabled
                    ? "It will also be posted to the Story."
                    : "No Story for this post.",
                );
              }}
              label={
                <span>
                  <strong>Also post it to the Story</strong> when it is
                  published ({isReel ? "the Reel's video" : "the picture"})
                </span>
              }
            />
            {post.storyOnPublish === null && (
              <p className="ml-7 text-xs text-white/50">
                Following Blog Automation → Settings → Social media (on unless
                switched off there).
              </p>
            )}
          </div>
          {threadsKnown && (
            <div>
              <LiquidCheckbox
                checked={threadsOn}
                disabled={busy !== null}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  void run(
                    "threadsOption",
                    () =>
                      socialPostsService.setThreadsOption(post.postId, enabled),
                    enabled
                      ? "It will also be posted to Threads."
                      : "Not posting this one to Threads.",
                  );
                }}
                label={
                  <span>
                    <strong>Also post it to Threads</strong> when it is
                    published ({isReel ? "the Reel's video" : "the picture"},
                    same caption)
                  </span>
                }
              />
              {post.threadsOnPublish === null && (
                <p className="ml-7 text-xs text-white/50">
                  Following the Threads connection's switch (
                  {crossPost ? "on" : "off"}).
                </p>
              )}
            </div>
          )}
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
          {!blocked && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-white/50">Suggested:</span>
              {suggestions.map((s) => (
                <LiquidButton
                  key={s.slot}
                  type="button"
                  variant={at === s.input ? "primary" : "ghost"}
                  aria-pressed={at === s.input}
                  disabled={busy !== null}
                  onClick={() => setAt(s.input)}
                >
                  {s.label}
                </LiquidButton>
              ))}
            </div>
          )}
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

      {log.length > 0 && (
        <details className="group text-xs text-white/70">
          <summary className="cursor-pointer select-none text-white/60 hover:text-white">
            Publishing log ({log.length})
          </summary>
          <ol className="mt-2 max-h-48 space-y-1 overflow-y-auto pr-1">
            {log.map((entry, index) => (
              <li
                key={`${entry.at || ""}-${index}`}
                className="grid grid-cols-[9rem_6rem_1fr] gap-2"
              >
                <span className="text-white/50">
                  {entry.at ? istLabel(entry.at) : "—"}
                </span>
                <span className="font-semibold capitalize">{entry.status}</span>
                <span className="break-words">{entry.note || ""}</span>
              </li>
            ))}
          </ol>
        </details>
      )}

      <JobConfirmDialog
        open={confirm === "manual"}
        title="Switch to manual approval?"
        message={`The automatic publish of "${post.title}" is cancelled and the post goes back to draft. Nothing is posted until someone approves and publishes it.`}
        confirmLabel="Switch to manual"
        tone="warning"
        onConfirm={() => {
          setConfirm(null);
          void run(
            "manual",
            () => socialPostsService.manualPublishing(post),
            "Back to manual approval. Nothing was posted.",
          );
        }}
        onCancel={() => setConfirm(null)}
      />
      <JobConfirmDialog
        open={confirm === "now"}
        title="Post this Reel to Instagram now?"
        message={`"${post.title}" is sent to @aquakart.co.in now with the caption shown${post.reel?.shareToFeed === false ? "" : ", and is also shown in the feed"}. ${storyNote} Instagram posts can't be edited after posting.`}
        confirmLabel="Publish now"
        tone="warning"
        onConfirm={() => {
          setConfirm(null);
          void run(
            "now",
            () => socialPostsService.schedule(post, null),
            "Queued to post. This page updates when Instagram confirms it.",
          );
        }}
        onCancel={() => setConfirm(null)}
      />
      <JobConfirmDialog
        open={confirm === "later"}
        title={scheduled ? "Change the publish time?" : "Schedule this post?"}
        message={`"${post.title}" goes live on @aquakart.co.in by itself at ${atIso ? istLabel(atIso) : ""}, with the caption shown. ${storyNote}`}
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
        open={confirm === "story"}
        title="Post the Story again?"
        message={
          story?.state === "uncertain"
            ? "Instagram didn't confirm the last Story. Retry only if it isn't on the account's Stories, or it will appear twice. The Reel is not posted again."
            : "Only the Story is retried; the Reel is not posted again."
        }
        confirmLabel="Retry the Story"
        tone="warning"
        onConfirm={() => {
          setConfirm(null);
          void run(
            "story",
            () => socialPostsService.retryStory(post.postId),
            "Story queued again.",
          );
        }}
        onCancel={() => setConfirm(null)}
      />
      <JobConfirmDialog
        open={confirm === "threads"}
        title={
          threads && threads.state !== "skipped"
            ? "Try Threads again?"
            : "Post this to Threads?"
        }
        message={
          threads?.state === "uncertain"
            ? "Threads didn't confirm the last try. Continue only if the post isn't on the Threads profile, or it will appear twice. Instagram is not posted again."
            : `The same ${isReel ? "video" : "picture"} and caption go to the connected Threads account within a minute. Instagram is not posted again.`
        }
        confirmLabel={
          threads && threads.state !== "skipped"
            ? "Try again"
            : "Post to Threads"
        }
        tone="warning"
        onConfirm={() => {
          setConfirm(null);
          void run(
            "threads",
            () => socialPostsService.retryThreads(post.postId),
            "Queued for Threads.",
          );
        }}
        onCancel={() => setConfirm(null)}
      />
      <JobConfirmDialog
        open={confirm === "threadsSkip"}
        title="Skip Threads for this post?"
        message="Nothing more is sent to Threads for this post, and its temporary picture or video can be cleaned up. You can still post it to Threads later while the media is stored."
        confirmLabel="Skip Threads"
        tone="warning"
        onConfirm={() => {
          setConfirm(null);
          void run(
            "threadsSkip",
            () => socialPostsService.skipThreads(post.postId),
            "Threads skipped for this post.",
          );
        }}
        onCancel={() => setConfirm(null)}
      />
      <JobConfirmDialog
        open={confirm === "cancel"}
        title="Cancel the scheduled publish?"
        message={
          schedule?.auto
            ? "The automatic publish is cancelled. The post stays approved and goes back to manual publishing: nothing is posted until someone publishes or schedules it."
            : "The post stays approved and is not published until someone publishes or schedules it again."
        }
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
