import { useEffect, useMemo, useState } from "react";
import {
  ExternalLink,
  RotateCcw,
  Save,
  SkipForward,
  SquarePlay,
} from "lucide-react";
import {
  LiquidBadge,
  LiquidButton,
  LiquidCheckbox,
  LiquidInput,
  LiquidPanel,
  LiquidSelect,
  LiquidTextarea,
} from "../../ui/liquid";
import { useToast } from "../../Toast";
import JobConfirmDialog from "../jobs/JobConfirmDialog";
import { socialErrorText, type SocialPost } from "../../../utils/socialPosts";
import { socialPostsService } from "../../../services/socialPostsService";
import { istLabel } from "../../../utils/socialReels";
import {
  YOUTUBE_CATEGORIES,
  YOUTUBE_CLASSES,
  YOUTUBE_ERRORS,
  YOUTUBE_LABELS,
  YOUTUBE_LANGUAGES,
  YOUTUBE_PRIVACY,
  YOUTUBE_SKIP_REASONS,
  parseTags,
  youtubeEditable,
  youtubeRetryable,
  youtubeSkippable,
  youtubeTagsLength,
  type YoutubeMeta,
} from "../../../utils/youtube";

// YouTube Shorts in the review drawer (Reels only): the "also upload to
// YouTube" tick and the YouTube title, description, tags, category,
// language, privacy and disclosures (before the upload starts), then the
// upload's own status, link, Try again and Skip. The video is the one shown
// in the Reel panel above (the same MP4 Instagram and Threads publish).

type Form = {
  title: string;
  description: string;
  tags: string;
  categoryId: string;
  language: string;
  privacy: YoutubeMeta["privacy"];
  madeForKids: boolean;
  containsSyntheticMedia: boolean;
};

const formOf = (meta: YoutubeMeta | null): Form => ({
  title: meta?.title || "",
  description: meta?.description || "",
  tags: (meta?.tags || []).join(", "),
  categoryId: meta?.categoryId || "26",
  language: meta?.language || "te",
  privacy: meta?.privacy || "private",
  madeForKids: meta?.madeForKids === true,
  containsSyntheticMedia: meta?.containsSyntheticMedia === true,
});

const PRIVACY_LABELS: Record<YoutubeMeta["privacy"], string> = {
  private: "Private (only the channel)",
  unlisted: "Unlisted (anyone with the link)",
  public: "Public",
};

export default function YoutubePublishPanel({
  post,
  canEdit,
  canPublish,
  onChanged,
}: {
  post: SocialPost;
  /** social.manage */
  canEdit: boolean;
  /** social.review + instagram.publish */
  canPublish: boolean;
  onChanged: (post: SocialPost) => void;
}) {
  const { showToast } = useToast();
  const youtube = post.youtube;
  const meta = post.youtubeMeta;
  const [form, setForm] = useState<Form>(() => formOf(meta));
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"retry" | "skip" | null>(null);

  useEffect(() => {
    setForm(formOf(meta));
    setMessage(null);
  }, [post.postId, post.revision]); // eslint-disable-line react-hooks/exhaustive-deps

  const selected =
    typeof post.youtubeOnPublish === "boolean"
      ? post.youtubeOnPublish
      : post.platforms.includes("youtube");
  const editable =
    canEdit &&
    youtubeEditable(youtube) &&
    post.status !== "published" &&
    post.status !== "publishing";
  const tags = useMemo(() => parseTags(form.tags), [form.tags]);
  const tagsTooLong = youtubeTagsLength(tags) > 500;
  const titleBad = !form.title.trim() || form.title.length > 100;
  const dirty = JSON.stringify(form) !== JSON.stringify(formOf(meta));

  if (post.format !== "reel") return null;

  const run = async (
    name: string,
    call: () => ReturnType<typeof socialPostsService.retryYoutube>,
    done: string,
  ) => {
    setBusy(name);
    setMessage(null);
    const result = await call();
    setBusy(null);
    if (result.error || !result.data) {
      setMessage(socialErrorText(result));
      return;
    }
    showToast(done, "success");
    onChanged(result.data);
  };

  const save = () =>
    void run(
      "save",
      () =>
        socialPostsService.setYoutubeOptions(post, {
          youtube: {
            title: form.title.trim(),
            description: form.description,
            tags,
            categoryId: form.categoryId,
            language: form.language,
            audioLanguage: form.language,
            privacy: form.privacy,
            madeForKids: form.madeForKids,
            containsSyntheticMedia: form.containsSyntheticMedia,
          },
        }),
      "YouTube details saved.",
    );

  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  return (
    <LiquidPanel className="mt-4 space-y-3 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-bold text-white">
          <SquarePlay className="h-4 w-4" aria-hidden="true" />
          YouTube Shorts
        </h3>
        {youtube ? (
          <LiquidBadge className={YOUTUBE_CLASSES[youtube.state]}>
            {YOUTUBE_LABELS[youtube.state]}
          </LiquidBadge>
        ) : (
          <LiquidBadge className="bg-white/10 text-white/60">
            {selected ? "Uploads when published" : "Not selected"}
          </LiquidBadge>
        )}
      </div>

      {youtube && youtube.state !== "skipped" && (
        <div className="space-y-1 text-sm text-white/80">
          {youtube.state === "processing" && (
            <p>Uploaded; YouTube is processing it. It updates by itself.</p>
          )}
          {youtube.state === "pending" && youtube.nextAttemptAt && (
            <p className="text-xs text-white/60">
              next try {istLabel(youtube.nextAttemptAt)}
              {youtube.attempts ? ` · attempt ${youtube.attempts + 1}` : ""}
            </p>
          )}
          {youtube.url && (
            <a
              href={youtube.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sky-300 underline"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Open on YouTube
              {youtube.privacy ? ` (${youtube.privacy})` : ""}
            </a>
          )}
          {youtube.lastError && youtube.state !== "published" && (
            <p className="text-xs text-rose-200">
              {YOUTUBE_ERRORS[youtube.lastError.code] ||
                youtube.lastError.message ||
                youtube.lastError.code}{" "}
              Instagram and Threads are not affected.
            </p>
          )}
        </div>
      )}
      {youtube?.state === "skipped" && youtube.skippedReason && (
        <p className="text-xs text-white/60">
          {YOUTUBE_SKIP_REASONS[youtube.skippedReason] || youtube.skippedReason}
        </p>
      )}

      {canPublish &&
        (youtubeRetryable(youtube) || youtubeSkippable(youtube)) && (
          <div className="flex flex-wrap gap-2">
            {youtubeRetryable(youtube) && post.status === "published" && (
              <LiquidButton
                type="button"
                variant="soft"
                disabled={busy !== null}
                requestState={busy === "retry" ? "loading" : "idle"}
                loadingLabel="Queuing…"
                onClick={() => setConfirm("retry")}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {youtube?.state === "skipped"
                  ? "Upload to YouTube"
                  : "Try YouTube again"}
              </LiquidButton>
            )}
            {youtubeSkippable(youtube) && (
              <LiquidButton
                type="button"
                variant="ghost"
                disabled={busy !== null}
                requestState={busy === "skip" ? "loading" : "idle"}
                loadingLabel="Skipping…"
                onClick={() => setConfirm("skip")}
              >
                <SkipForward className="h-4 w-4" aria-hidden="true" />
                Skip YouTube
              </LiquidButton>
            )}
          </div>
        )}

      {youtubeEditable(youtube) && post.status !== "published" && (
        <>
          <LiquidCheckbox
            checked={selected}
            disabled={!editable || busy !== null}
            onChange={(e) => {
              const enabled = e.target.checked;
              void run(
                "tick",
                () => socialPostsService.setYoutubeOptions(post, { enabled }),
                enabled
                  ? "It will also be uploaded to YouTube as a Short."
                  : "Not uploading this one to YouTube.",
              );
            }}
            label={
              <span>
                <strong>Also upload it to YouTube</strong> as a Short when it is
                published (the video above, unchanged)
              </span>
            }
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <LiquidInput
              label={`Title (${form.title.length}/100)`}
              value={form.title}
              maxLength={100}
              disabled={!editable}
              onChange={(e) => set("title", e.target.value)}
              wrapperClassName="sm:col-span-2"
            />
            <LiquidTextarea
              label={`Description (${form.description.length}/5000)`}
              value={form.description}
              maxLength={5000}
              rows={4}
              disabled={!editable}
              onChange={(e) => set("description", e.target.value)}
              wrapperClassName="sm:col-span-2"
            />
            <LiquidInput
              label={`Tags, comma separated (${youtubeTagsLength(tags)}/500)`}
              value={form.tags}
              disabled={!editable}
              onChange={(e) => set("tags", e.target.value)}
              wrapperClassName="sm:col-span-2"
            />
            <LiquidSelect
              label="Visibility"
              value={form.privacy}
              disabled={!editable}
              onChange={(e) =>
                set("privacy", e.target.value as YoutubeMeta["privacy"])
              }
            >
              {YOUTUBE_PRIVACY.map((p) => (
                <option key={p} value={p}>
                  {PRIVACY_LABELS[p]}
                </option>
              ))}
            </LiquidSelect>
            <LiquidSelect
              label="Video language"
              value={form.language}
              disabled={!editable}
              onChange={(e) => set("language", e.target.value)}
            >
              {YOUTUBE_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
              {!YOUTUBE_LANGUAGES.some((l) => l.id === form.language) && (
                <option value={form.language}>{form.language}</option>
              )}
            </LiquidSelect>
            <LiquidSelect
              label="Category"
              value={form.categoryId}
              disabled={!editable}
              onChange={(e) => set("categoryId", e.target.value)}
            >
              {YOUTUBE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
              {!YOUTUBE_CATEGORIES.some((c) => c.id === form.categoryId) && (
                <option value={form.categoryId}>{form.categoryId}</option>
              )}
            </LiquidSelect>
          </div>
          <LiquidCheckbox
            checked={form.madeForKids}
            disabled={!editable}
            onChange={(e) => set("madeForKids", e.target.checked)}
            label={<span>Made for kids (YouTube audience setting)</span>}
          />
          <LiquidCheckbox
            checked={form.containsSyntheticMedia}
            disabled={!editable}
            onChange={(e) => set("containsSyntheticMedia", e.target.checked)}
            label={
              <span>
                Contains realistic altered or synthetic content (AI voice,
                generated visuals): disclosed on YouTube
              </span>
            }
          />
          <div className="flex min-h-[2.25rem] flex-wrap items-center gap-2">
            {editable && (
              <LiquidButton
                type="button"
                variant="primary"
                disabled={!dirty || titleBad || tagsTooLong || busy !== null}
                requestState={busy === "save" ? "loading" : "idle"}
                loadingLabel="Saving…"
                onClick={save}
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                Save YouTube details
              </LiquidButton>
            )}
            {(titleBad || tagsTooLong) && (
              <span className="text-xs text-amber-200">
                {titleBad
                  ? "A title of 1–100 characters is needed."
                  : "Tags are at most 500 characters in total."}
              </span>
            )}
          </div>
        </>
      )}

      {message && <p className="text-sm text-rose-300">{message}</p>}

      <JobConfirmDialog
        open={confirm === "retry"}
        title="Upload to YouTube again?"
        message="Only YouTube is tried again; Instagram and Threads are not posted again. A video YouTube already has is only checked, never uploaded twice."
        confirmLabel="Try YouTube again"
        tone="warning"
        onConfirm={() => {
          setConfirm(null);
          void run(
            "retry",
            () => socialPostsService.retryYoutube(post.postId),
            "Queued for YouTube.",
          );
        }}
        onCancel={() => setConfirm(null)}
      />
      <JobConfirmDialog
        open={confirm === "skip"}
        title="Skip YouTube for this post?"
        message="Nothing more is sent to YouTube for this post, and its temporary video can be cleaned up."
        confirmLabel="Skip YouTube"
        tone="warning"
        onConfirm={() => {
          setConfirm(null);
          void run(
            "skip",
            () => socialPostsService.skipYoutube(post.postId),
            "YouTube skipped for this post.",
          );
        }}
        onCancel={() => setConfirm(null)}
      />
    </LiquidPanel>
  );
}
