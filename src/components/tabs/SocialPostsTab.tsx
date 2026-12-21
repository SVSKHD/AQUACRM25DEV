import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Camera,
  RefreshCw,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import TabInnerContent from "../Layout/tabInnerlayout";
import SidebarDialog from "../ui/SidebarDialog";
import {
  LiquidBadge,
  LiquidButton,
  LiquidPanel,
  LiquidTextarea,
  SidebarRequestBanner,
} from "../ui/liquid";
import { useToast } from "../Toast";
import { useAuth } from "../../contexts/AuthContext";
import { resolveStaffPermission } from "../../utils/permissions";
import { socialPostsService } from "../../services/socialPostsService";
import {
  ACTIVE_PUBLISH_STATES,
  PUBLISH_STATE_LABELS,
  originSummary,
  needsReviewReason,
  publishFailure,
  publishOutcomeToast,
  socialActions,
  socialErrorText,
  socialStatusLabel,
  type SocialOrigin,
  type SocialPost,
} from "../../utils/socialPosts";
import JobConfirmDialog from "../modular/jobs/JobConfirmDialog";
import InstagramConnectionPanel from "../modular/social/InstagramConnectionPanel";
import ThreadsConnectionPanel from "../modular/social/ThreadsConnectionPanel";
import ReelEditor from "../modular/social/ReelEditor";
import PublishPanel from "../modular/social/PublishPanel";
import SeoPanel from "../modular/social/SeoPanel";
import {
  SLOT_LABELS,
  STORY_LABELS,
  THREADS_LABELS,
  threadsFollowsSetting,
} from "../../utils/socialV2";
import { useThreadsCrossPost } from "../../hooks/useThreadsCrossPost";
import {
  RENDER_LABELS,
  SCHEDULE_LABELS,
  istLabel,
} from "../../utils/socialReels";

// Social Posts: review Instagram drafts (from Blog Automation's square
// banners and the MCP tools). Approve or reject them, fix the caption, turn
// one into a Reel (picture + audio → MP4 rendered on the server), and
// publish an approved one now or at a time staff pick. Nothing is posted
// without a staff click here.

// Something is happening on the server: refresh until it settles.
export const isWorking = (post: SocialPost) =>
  (post.publishState !== null &&
    ACTIVE_PUBLISH_STATES.includes(post.publishState)) ||
  post.reel?.render.status === "queued" ||
  post.reel?.render.status === "rendering" ||
  post.publishSchedule?.state === "publishing" ||
  post.status === "publishing" ||
  post.story?.state === "publishing" ||
  post.threads?.state === "publishing";
const POLL_OPEN_MS = 4000;
const POLL_LIST_MS = 10000;

const FILTERS = [
  { id: "draft", label: "Waiting for approval" },
  { id: "approved", label: "Approved" },
  { id: "published", label: "Posted" },
  { id: "rejected", label: "Rejected" },
  { id: "", label: "All" },
] as const;

const STATUS_CLASSES: Record<string, string> = {
  draft: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200",
  approved: "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200",
  published:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200",
  rejected: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200",
  publishing: "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200",
};

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

// Card: where the post came from and who made the image.
function OriginLine({ origin }: { origin: SocialOrigin | null }) {
  const summary = originSummary(origin);
  if (!summary) return null;
  return (
    <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-neutral-600 dark:text-white/60">
      <LiquidBadge className="bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-200">
        {summary.source}
      </LiquidBadge>
      <span>{summary.image}</span>
    </p>
  );
}

// Review drawer: the same plus the models and the blog slot.
function OriginDetails({ origin }: { origin: SocialOrigin | null }) {
  const summary = originSummary(origin);
  if (!origin || !summary) return null;
  const rows: [string, string | null][] = [
    ["Source", summary.source],
    ["Image", summary.image],
    ["Image model", origin.imageModel],
    ["Caption written by", origin.captionModel],
    [origin.festival ? "Festival job" : "Blog slot", origin.contentJob],
  ];
  return (
    <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
      {rows
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-neutral-500 dark:text-white/50">{label}</dt>
            <dd className="break-words text-neutral-800 dark:text-white/80">
              {value}
            </dd>
          </div>
        ))}
    </dl>
  );
}

// null = permissions not known from the login (role not expanded): show the
// action and let the server decide.
const usePermission = (permission: string) => {
  const { user } = useAuth();
  return resolveStaffPermission(user, permission) !== false;
};

export function ReviewDrawer({
  post,
  onClose,
  onChanged,
  onDeleted,
}: {
  post: SocialPost | null;
  onClose: () => void;
  onChanged: (post: SocialPost) => void;
  /** After a rejected post is deleted; defaults to onClose. */
  onDeleted?: (postId: string) => void;
}) {
  const { showToast } = useToast();
  const canEdit = usePermission("social.manage");
  const canReview = usePermission("social.review");
  const canPostToInstagram = usePermission("instagram.publish");
  const canPublish = canReview && canPostToInstagram;
  const [caption, setCaption] = useState("");
  const [altText, setAltText] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const threadsCrossPost = useThreadsCrossPost();
  // Rejecting asks for a reason first (the server requires one).
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reelBusy, setReelBusy] = useState(false);

  // A new post resets the form; a refresh of the same post (render
  // progress, another reviewer) only replaces text that wasn't edited.
  const shownRef = useRef({ postId: "", caption: "", altText: "" });
  useEffect(() => {
    const shown = shownRef.current;
    const next = {
      postId: post?.postId || "",
      caption: post?.caption || "",
      altText: post?.altText || "",
    };
    shownRef.current = next;
    if (shown.postId !== next.postId) {
      setCaption(next.caption);
      setAltText(next.altText);
      setNote("");
      setReason("");
      setRejecting(false);
      setError(null);
      return;
    }
    setCaption((current) =>
      current === shown.caption ? next.caption : current,
    );
    setAltText((current) =>
      current === shown.altText ? next.altText : current,
    );
  }, [post?.postId, post?.caption, post?.altText]);

  if (!post) return null;
  const can = socialActions(post);
  const dirty = caption !== post.caption || altText !== post.altText;
  const isReel = post.format === "reel";
  const reelNotReady = isReel && !post.reel?.ready;
  const failure = publishFailure(post);

  const act = async (
    name: string,
    call: () => ReturnType<typeof socialPostsService.edit>,
    done: string | ((post: SocialPost) => [string, "success" | "info"]),
  ) => {
    setBusy(name);
    setError(null);
    const result = await call();
    setBusy(null);
    if (result.error || !result.data) {
      // Always reload: a failed attempt (above all a failed publish)
      // changes the post on the server, and keeping the old revision would
      // turn the next press into a "changed meanwhile" error.
      const fresh = await socialPostsService.get(post.postId);
      if (fresh.data) onChanged(fresh.data);
      // A failed publish shows in the "Not posted to Instagram" panel.
      if (name === "publish" && fresh.data && publishFailure(fresh.data)) {
        showToast(
          "Not posted to Instagram. See the reason at the top.",
          "error",
        );
        return;
      }
      setError(socialErrorText(result));
      return;
    }
    const [text, tone] =
      typeof done === "string" ? [done, "success" as const] : done(result.data);
    showToast(text, tone);
    onChanged(result.data);
  };

  const reject = async () => {
    const text = reason.trim();
    if (!text) return;
    await act(
      "reject",
      () => socialPostsService.review(post, "reject", text),
      "Rejected. You can delete it now if it isn't needed.",
    );
    setRejecting(false);
    setReason("");
  };

  const remove = async () => {
    setBusy("delete");
    setError(null);
    const result = await socialPostsService.remove(post);
    setBusy(null);
    if (result.error) {
      setError(socialErrorText(result));
      const fresh = await socialPostsService.get(post.postId);
      if (fresh.data) onChanged(fresh.data);
      return;
    }
    showToast("Post deleted.", "success");
    if (onDeleted) onDeleted(post.postId);
    else onClose();
  };

  const save = () =>
    act(
      "save",
      () => socialPostsService.edit(post, { caption, altText }),
      post.status === "approved"
        ? "Saved. Edited posts need approval again."
        : "Saved.",
    );

  return (
    <SidebarDialog
      open
      onClose={onClose}
      busy={busy !== null || reelBusy}
      title={post.title}
      description={`${isReel ? "Reel · " : ""}${socialStatusLabel(post.status)}${
        post.publishSchedule?.state === "scheduled" && post.publishSchedule.at
          ? ` · publishes ${istLabel(post.publishSchedule.at)}`
          : post.scheduledFor
            ? ` · planned for ${when(post.scheduledFor)}`
            : ""
      }`}
      size="lg"
      widthStorageKey="aquacrm:social-post-width"
      footer={
        <>
          {canEdit && can.edit && (
            <LiquidButton
              type="button"
              disabled={!dirty || busy !== null}
              requestState={busy === "save" ? "loading" : "idle"}
              loadingLabel="Saving…"
              onClick={() => void save()}
            >
              Save caption
            </LiquidButton>
          )}
          {canReview && can.reject && (
            <LiquidButton
              type="button"
              variant="ghost"
              disabled={busy !== null || dirty}
              requestState={busy === "reject" ? "loading" : "idle"}
              loadingLabel="Rejecting…"
              aria-expanded={rejecting}
              onClick={() => setRejecting(true)}
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              Reject
            </LiquidButton>
          )}
          {canReview && can.remove && (
            <LiquidButton
              type="button"
              variant="danger"
              disabled={busy !== null}
              requestState={busy === "delete" ? "loading" : "idle"}
              loadingLabel="Deleting…"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete post
            </LiquidButton>
          )}
          {canReview && can.approve && (
            <LiquidButton
              type="button"
              variant="primary"
              disabled={busy !== null || dirty || reelNotReady}
              title={
                reelNotReady
                  ? "Approve once the video is rendered and checked"
                  : undefined
              }
              requestState={busy === "approve" ? "loading" : "idle"}
              loadingLabel="Approving…"
              onClick={() =>
                void act(
                  "approve",
                  () => socialPostsService.review(post, "approve", note),
                  "Approved. Publish it when you're ready.",
                )
              }
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Approve
            </LiquidButton>
          )}
          {canPublish && can.publish && !isReel && (
            <LiquidButton
              type="button"
              variant="primary"
              disabled={busy !== null || dirty}
              requestState={busy === "publish" ? "loading" : "idle"}
              loadingLabel="Posting…"
              onClick={() => setConfirmPublish(true)}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Publish to Instagram
            </LiquidButton>
          )}
        </>
      }
    >
      <SidebarRequestBanner
        state={error ? "error" : "idle"}
        message={error}
        title="Not done"
        onDismiss={() => setError(null)}
      />
      {failure && (
        <LiquidPanel
          className={`mb-3 space-y-1 border p-3 text-sm ${
            failure.uncertain
              ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100"
              : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-100"
          }`}
        >
          <p role="alert" className="flex items-center gap-2 font-bold">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            {failure.uncertain
              ? "Instagram may have posted this"
              : `${failure.kind === "Reel" ? "Reel" : "Picture"} not posted to Instagram`}
          </p>
          <p>{failure.message}</p>
          {failure.instagramSaid && (
            <p className="text-xs opacity-80">
              Instagram said: "{failure.instagramSaid}"
            </p>
          )}
          <p className="text-xs opacity-80">
            {failure.at ? `Last try ${when(failure.at)} · ` : ""}code{" "}
            {failure.code}
            {failure.attempt ? ` · fresh try ${failure.attempt}` : ""}.
            {failure.uncertain
              ? " The server checks Instagram by itself; this updates when it knows."
              : " The post is still approved; nothing went live."}
          </p>
          {failure.details.length > 0 && (
            <details className="text-xs opacity-80">
              <summary className="cursor-pointer">Technical details</summary>
              <ul className="mt-1 list-disc pl-5">
                {failure.details.map((line) => (
                  <li key={line} className="break-words">
                    {line}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {!failure.uncertain && canPublish && can.publish && !isReel && (
            <LiquidButton
              type="button"
              variant="primary"
              className="mt-1"
              disabled={busy !== null || dirty}
              requestState={busy === "publish" ? "loading" : "idle"}
              loadingLabel="Posting…"
              onClick={() => setConfirmPublish(true)}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </LiquidButton>
          )}
          {!failure.uncertain && isReel && (
            <p className="text-xs">Use "Publish now" below to try again.</p>
          )}
        </LiquidPanel>
      )}
      {rejecting && canReview && can.reject && (
        <LiquidPanel className="mb-3 space-y-2 p-3">
          <LiquidTextarea
            label="Why are you rejecting this post? (required)"
            value={reason}
            rows={2}
            maxLength={1000}
            autoFocus
            onChange={(event) => setReason(event.target.value)}
          />
          <p className="text-xs text-neutral-600 dark:text-white/60">
            The reason is kept with the post. Rejected posts can then be
            deleted.
          </p>
          <div className="flex flex-wrap gap-2">
            <LiquidButton
              type="button"
              variant="danger"
              disabled={!reason.trim() || busy !== null}
              requestState={busy === "reject" ? "loading" : "idle"}
              loadingLabel="Rejecting…"
              onClick={() => void reject()}
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              Reject post
            </LiquidButton>
            <LiquidButton
              type="button"
              variant="ghost"
              disabled={busy !== null}
              onClick={() => {
                setRejecting(false);
                setReason("");
              }}
            >
              Cancel
            </LiquidButton>
          </div>
        </LiquidPanel>
      )}
      {dirty && (can.approve || can.publish) && (
        <p className="mb-3 text-sm text-amber-700 dark:text-amber-200">
          Save the caption first; approving or posting uses the saved text.
        </p>
      )}
      {reelNotReady && can.approve && (
        <p className="mb-3 text-sm text-amber-700 dark:text-amber-200">
          This is a Reel: approve it once its video is rendered and you have
          watched it.
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {post.image?.imageUrl ? (
            <a href={post.image.imageUrl} target="_blank" rel="noreferrer">
              <img
                src={post.image.imageUrl}
                alt={post.altText || post.title}
                style={
                  post.image.width && post.image.height
                    ? {
                        aspectRatio: `${post.image.width} / ${post.image.height}`,
                      }
                    : undefined
                }
                className={`w-full rounded-2xl border border-slate-200 object-contain dark:border-white/10 ${
                  post.image.width && post.image.height
                    ? "max-h-[70vh]"
                    : "aspect-square"
                }`}
              />
            </a>
          ) : (
            <LiquidPanel className="p-4 text-sm">No image.</LiquidPanel>
          )}
          {post.image?.width && (
            <p className="mt-1 text-xs text-neutral-500 dark:text-white/50">
              {post.image.width}×{post.image.height}
            </p>
          )}
          <OriginDetails origin={post.origin} />
          {post.instagram?.permalink && (
            <a
              href={post.instagram.permalink}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-sky-700 dark:text-sky-300"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              Open on Instagram
            </a>
          )}
        </div>
        <div className="min-w-0 space-y-3">
          <LiquidTextarea
            label={`Caption (${[...caption].length} / 2,200)`}
            value={caption}
            rows={12}
            readOnly={!canEdit || !can.edit}
            onChange={(event) => setCaption(event.target.value)}
          />
          <LiquidTextarea
            label="Alt text (for screen readers)"
            value={altText}
            rows={2}
            readOnly={!canEdit || !can.edit}
            onChange={(event) => setAltText(event.target.value)}
          />
          <SeoPanel
            post={post}
            canEdit={canEdit && can.edit}
            caption={caption}
            onCaption={setCaption}
            onChanged={onChanged}
          />
          {canReview && can.approve && (
            <LiquidTextarea
              label="Approval note (optional)"
              value={note}
              rows={2}
              onChange={(event) => setNote(event.target.value)}
            />
          )}
          {post.notes &&
            (needsReviewReason(post.notes) ? (
              <LiquidPanel className="space-y-1 border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
                <p role="alert" className="flex items-center gap-2 font-bold">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  Needs review: the slide Reel wasn't made
                </p>
                <p>{needsReviewReason(post.notes)}</p>
                <p className="text-xs">
                  Nothing was posted. It is a picture post for now: make a Reel
                  with the Reel editor, or approve it as a picture.
                </p>
              </LiquidPanel>
            ) : (
              <p className="text-xs text-neutral-600 dark:text-white/60">
                {post.notes}
              </p>
            ))}
          {post.checks.length > 0 && (
            <ul className="list-disc pl-5 text-xs text-amber-700 dark:text-amber-200">
              {post.checks.map((c) => (
                <li key={c.check + c.message}>{c.message}</li>
              ))}
            </ul>
          )}
          {post.review && (
            <p className="text-xs text-neutral-600 dark:text-white/60">
              {post.review.decision === "approved" ? "Approved" : "Rejected"}{" "}
              {when(post.review.at)}
              {post.review.note ? `: ${post.review.note}` : ""}
            </p>
          )}
        </div>
      </div>

      <ReelEditor
        key={post.postId}
        post={post}
        canEdit={canEdit && can.edit}
        onChanged={onChanged}
        onBusyChange={setReelBusy}
      />
      <PublishPanel post={post} canPublish={canPublish} onChanged={onChanged} />

      <JobConfirmDialog
        open={confirmPublish}
        title="Post this to Instagram now?"
        message={`"${post.title}" goes live on @aquakart.co.in straight away with the caption shown.${post.storyOnPublish === false ? "" : " The picture then also goes to the account's Story."}${threadsFollowsSetting(post.threadsOnPublish, threadsCrossPost ?? undefined) ? " It is also posted to Threads with the same caption." : ""} Instagram posts can't be edited after posting.`}
        confirmLabel="Publish to Instagram"
        tone="warning"
        onConfirm={() => {
          setConfirmPublish(false);
          void act(
            "publish",
            () => socialPostsService.publish(post),
            publishOutcomeToast,
          );
        }}
        onCancel={() => setConfirmPublish(false)}
      />
      <JobConfirmDialog
        open={confirmDelete}
        title="Delete this rejected post?"
        message={`"${post.title}" is removed from Social Posts for good${post.review?.note ? ` (rejected: ${post.review.note})` : ""}. Nothing is posted or removed on Instagram. Its generated files are cleared by the weekly media cleanup.`}
        confirmLabel="Delete post"
        tone="danger"
        onConfirm={() => {
          setConfirmDelete(false);
          void remove();
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </SidebarDialog>
  );
}

export default function SocialPostsTab() {
  const [filter, setFilter] = useState<string>("draft");
  const [page, setPage] = useState(1);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<SocialPost | null>(null);
  const requestId = useRef(0);
  const LIMIT = 20;

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    const result = await socialPostsService.list({
      status: filter || undefined,
      page,
      limit: LIMIT,
    });
    if (id !== requestId.current) return;
    setLoading(false);
    if (result.error || !result.data) {
      setError(
        result.status === 403
          ? "You need the social.read permission to see social posts."
          : result.error || "Couldn't load the posts.",
      );
      return;
    }
    setError(null);
    setPosts(result.data.posts);
    setTotal(result.data.total);
  }, [filter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  // While a video renders or a post publishes: refresh the open post (or
  // the list) until it settles. Paused while the browser tab is hidden.
  const openWorking = open ? isWorking(open) : false;
  const listWorking = posts.some(isWorking);
  const openId = open?.postId || null;
  useEffect(() => {
    if (!openId || !openWorking) return undefined;
    const timer = window.setInterval(async () => {
      if (document.hidden) return;
      const fresh = await socialPostsService.get(openId);
      if (fresh.data) changedRef.current(fresh.data);
    }, POLL_OPEN_MS);
    return () => window.clearInterval(timer);
  }, [openId, openWorking]);
  useEffect(() => {
    if (openId || !listWorking) return undefined;
    const timer = window.setInterval(() => {
      if (!document.hidden) void load();
    }, POLL_LIST_MS);
    return () => window.clearInterval(timer);
  }, [openId, listWorking, load]);

  const changed = (post: SocialPost) => {
    // Ignore a late refresh for a drawer that was closed or switched.
    setOpen((current) =>
      current && current.postId === post.postId ? post : current,
    );
    setPosts((current) =>
      current.map((p) => (p.postId === post.postId ? post : p)),
    );
  };
  const changedRef = useRef(changed);
  changedRef.current = changed;

  const pages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <TabInnerContent
      title="Social Posts"
      description="Instagram drafts waiting for review: the square banners from Blog Automation and posts made through Claude. Turn one into a Reel with audio, approve, then publish now or schedule it. Nothing is posted without a click here."
    >
      <div className="mx-auto max-w-5xl min-w-0">
        <InstagramConnectionPanel />
        <ThreadsConnectionPanel />
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {FILTERS.map((item) => (
            <LiquidButton
              key={item.id || "all"}
              type="button"
              variant={filter === item.id ? "primary" : "soft"}
              aria-pressed={filter === item.id}
              onClick={() => {
                setFilter(item.id);
                setPage(1);
              }}
            >
              {item.label}
            </LiquidButton>
          ))}
          <LiquidButton
            type="button"
            variant="ghost"
            onClick={() => void load()}
            requestState={loading ? "loading" : "idle"}
            loadingLabel="Loading…"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </LiquidButton>
        </div>

        <SidebarRequestBanner
          state={error ? "error" : "idle"}
          message={error}
          title="Couldn't load the posts"
        />

        {!loading && !error && posts.length === 0 && (
          <LiquidPanel className="p-4 text-sm text-neutral-600 dark:text-white/60">
            No posts here.
          </LiquidPanel>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <LiquidPanel
              key={post.postId}
              className="flex min-w-0 flex-col p-3"
            >
              {post.image?.imageUrl ? (
                <img
                  src={post.image.imageUrl}
                  alt={post.altText || post.title}
                  className="aspect-square w-full rounded-xl bg-slate-100 object-contain dark:bg-white/5"
                  loading="lazy"
                />
              ) : (
                <div className="flex aspect-square w-full items-center justify-center rounded-xl bg-slate-100 dark:bg-white/5">
                  <Camera className="h-8 w-8" aria-hidden="true" />
                </div>
              )}
              <div className="mt-2 flex items-start justify-between gap-2">
                <h3 className="min-w-0 break-words text-sm font-bold text-neutral-950 dark:text-white">
                  {post.title}
                </h3>
                <LiquidBadge
                  className={`shrink-0 ${STATUS_CLASSES[post.status] || ""}`}
                >
                  {socialStatusLabel(post.status)}
                </LiquidBadge>
              </div>
              <OriginLine origin={post.origin} />
              {(post.format === "reel" ||
                post.publishState ||
                post.publishSchedule ||
                post.campaign?.slot ||
                post.story ||
                (post.threads && post.threads.state !== "skipped") ||
                publishFailure(post)) && (
                <p className="mt-1 flex flex-wrap items-center gap-1 text-xs">
                  {publishFailure(post) &&
                    (publishFailure(post)!.uncertain ? (
                      <LiquidBadge className="bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                        Checking with Instagram · don't repost
                      </LiquidBadge>
                    ) : (
                      <LiquidBadge className="bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200">
                        Posting failed · open to retry
                      </LiquidBadge>
                    ))}
                  {post.publishState &&
                    ["queued", "processing", "publishing"].includes(
                      post.publishState,
                    ) && (
                      <LiquidBadge className="bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
                        {PUBLISH_STATE_LABELS[post.publishState]}
                      </LiquidBadge>
                    )}
                  {post.campaign?.slot && (
                    <LiquidBadge className="bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-white/70">
                      {SLOT_LABELS[post.campaign.slot] || post.campaign.slot}
                    </LiquidBadge>
                  )}
                  {post.format === "reel" && (
                    <LiquidBadge className="bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-500/20 dark:text-fuchsia-200">
                      Reel
                      {post.reel?.render.status
                        ? ` · ${RENDER_LABELS[post.reel.render.status]}`
                        : ""}
                    </LiquidBadge>
                  )}
                  {post.publishSchedule &&
                    post.publishSchedule.state !== "cancelled" && (
                      <LiquidBadge className="bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
                        {SCHEDULE_LABELS[post.publishSchedule.state] ||
                          post.publishSchedule.state}
                        {post.publishSchedule.state === "scheduled" &&
                        post.publishSchedule.at
                          ? ` · ${istLabel(post.publishSchedule.at)}`
                          : ""}
                      </LiquidBadge>
                    )}
                  {post.story && post.story.state !== "skipped" && (
                    <LiquidBadge
                      className={
                        post.story.state === "verified"
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200"
                          : post.story.state === "failed" ||
                              post.story.state === "uncertain"
                            ? "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200"
                            : "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200"
                      }
                    >
                      {STORY_LABELS[post.story.state] || post.story.state}
                    </LiquidBadge>
                  )}
                  {post.threads && post.threads.state !== "skipped" && (
                    <LiquidBadge
                      className={
                        post.threads.state === "published"
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200"
                          : post.threads.state === "failed" ||
                              post.threads.state === "uncertain"
                            ? "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200"
                            : "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200"
                      }
                    >
                      {THREADS_LABELS[post.threads.state] || post.threads.state}
                    </LiquidBadge>
                  )}
                </p>
              )}
              <p className="mt-1 line-clamp-3 whitespace-pre-line text-xs text-neutral-600 dark:text-white/60">
                {post.caption}
              </p>
              {post.scheduledFor && (
                <p className="mt-1 text-xs text-neutral-500 dark:text-white/50">
                  Planned for {when(post.scheduledFor)}
                </p>
              )}
              <div className="mt-auto pt-3">
                <LiquidButton type="button" onClick={() => setOpen(post)}>
                  Review
                </LiquidButton>
              </div>
            </LiquidPanel>
          ))}
        </div>

        {pages > 1 && (
          <div className="mt-4 flex items-center gap-2 text-sm">
            <LiquidButton
              type="button"
              variant="ghost"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </LiquidButton>
            <span className="text-neutral-600 dark:text-white/60">
              Page {page} of {pages}
            </span>
            <LiquidButton
              type="button"
              variant="ghost"
              disabled={page >= pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </LiquidButton>
          </div>
        )}
      </div>

      <ReviewDrawer
        post={open}
        onClose={() => {
          setOpen(null);
          void load();
        }}
        onChanged={changed}
      />
    </TabInnerContent>
  );
}
