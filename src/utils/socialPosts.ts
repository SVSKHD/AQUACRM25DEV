import {
  normalizeYoutube,
  normalizeYoutubeMeta,
  type YoutubeMeta,
  type YoutubePublish,
} from "./youtube";
import {
  metaDetails,
  normalizeBlockers,
  normalizeErrorView,
  normalizeReel,
  normalizeSchedule,
  type MetaErrorView,
  type PublishBlocker,
  type PublishSchedule,
  type SocialReel,
} from "./socialReels";
import {
  normalizeCampaign,
  normalizeCleanup,
  normalizeSeo,
  normalizeStory,
  normalizeThreads,
  type SocialCampaign,
  type SocialCleanup,
  type SocialSeo,
  type SocialStory,
  type SocialThreads,
} from "./socialV2";

// Social post drafts (/v1/crm/social-posts): types, a defensive normaliser
// and display helpers for the CRM review screen. Drafts come from the MCP
// tools and from Blog Automation (Instagram square posts); staff approve,
// reject or edit them here, then publish an approved one.

export type SocialStatus =
  "draft" | "approved" | "rejected" | "publishing" | "published";

export type SocialPublish = {
  status: string;
  permalink: string | null;
  publishedAt: string | null;
  /** While posting: container | processing | publishing | verifying. */
  step: string | null;
  stepAt: string | null;
  /** After a failure: not_sent (nothing reached Instagram), failed
   *  (Instagram refused it) or uncertain (it may be posted; being checked). */
  outcome: "not_sent" | "failed" | "uncertain" | null;
  /** Fresh tries after a confirmed failure (0 = the first). */
  attempt: number;
  lastError: MetaErrorView | null;
};

// One state for the whole publish (backend publishStateOf). null = none of
// these (draft, approved and idle, ...). Older servers: always null.
export type PublishState =
  | "queued"
  | "scheduled"
  | "rendering"
  | "processing"
  | "publishing"
  | "verified"
  | "uncertain"
  | "failed";
const PUBLISH_STATES: PublishState[] = [
  "queued",
  "scheduled",
  "rendering",
  "processing",
  "publishing",
  "verified",
  "uncertain",
  "failed",
];
export const PUBLISH_STATE_LABELS: Record<PublishState, string> = {
  queued: "Queued to post",
  scheduled: "Scheduled",
  rendering: "Making the video",
  processing: "Instagram is processing",
  publishing: "Posting…",
  verified: "Posted (verified)",
  uncertain: "Checking with Instagram",
  failed: "Not posted",
};
// While these last the drawer and list refresh by themselves.
export const ACTIVE_PUBLISH_STATES: PublishState[] = [
  "queued",
  "rendering",
  "processing",
  "publishing",
  "uncertain",
];

// Where the post came from (backend `origin`). kind: automation = Blog
// Automation's Instagram square; google_drive = poster from the Drive folder;
// connector = uploaded through the Aquakart connector (client e.g. ChatGPT).
export type SocialOrigin = {
  kind: "automation" | "google_drive" | "connector" | "crm" | string;
  client: string | null;
  imageProvider: string | null;
  imageModel: string | null;
  captionModel: string | null;
  contentJob: string | null;
  blogId: string | null;
  /** Festival greeting posts: the festival. */
  festival: string | null;
};

export type PublishMode = "manual" | "auto_now" | "auto_scheduled";
export type PublishModeView = {
  mode: PublishMode;
  at: string | null;
  client: string | null;
  setAt: string | null;
  note: string | null;
};
export type PostLogEntry = {
  status: string;
  at: string | null;
  note: string | null;
};

const PUBLISH_MODES: PublishMode[] = ["manual", "auto_now", "auto_scheduled"];
export const normalizePublishMode = (raw: unknown): PublishModeView => {
  const value =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const text = (v: unknown) => (typeof v === "string" && v ? v : null);
  return {
    mode: PUBLISH_MODES.includes(value.mode as PublishMode)
      ? (value.mode as PublishMode)
      : "manual",
    at: text(value.at),
    client: text(value.client),
    setAt: text(value.setAt),
    note: text(value.note),
  };
};

export type SocialPost = {
  postId: string;
  origin: SocialOrigin | null;
  title: string;
  platforms: string[];
  status: SocialStatus | string;
  caption: string;
  altText: string;
  notes: string;
  scheduledFor: string | null;
  revision: string;
  image: {
    imageUrl: string | null;
    width: number | null;
    height: number | null;
  } | null;
  review: {
    decision: string;
    at: string | null;
    note: string;
    /** Approved by automatic publishing, not by a person. */
    auto: boolean;
  } | null;
  /** manual (CRM approval) | auto_now | auto_scheduled (an MCP client with
   *  social:autopublish, while automatic publishing is switched on). */
  publishMode: PublishModeView;
  /** The post's history, oldest first (at most 40 entries). */
  log: PostLogEntry[];
  instagram: SocialPublish | null;
  publishState: PublishState | null;
  publishedAt: string | null;
  createdAt: string | null;
  checks: { check: string; message: string }[];
  /** "reel" once Reel settings are saved; older servers: "image". */
  format: "image" | "reel";
  reel: SocialReel | null;
  publishSchedule: PublishSchedule | null;
  /** What still blocks publishing; null when the server doesn't say. */
  publishBlockers: PublishBlocker[] | null;
  /** V2 (null on older servers): the Reel's Story, SEO research, media
   *  cleanup and the campaign snapshot. */
  story: SocialStory | null;
  /** The post's own "also post to the Story" tick: true/false, or null to
   *  follow settings.social.reels.publishStory (on unless switched off). */
  storyOnPublish: boolean | null;
  /** Threads cross-post of the published post (null: never sent, or an
   *  older server). */
  threads: SocialThreads | null;
  /** The post's own "also post to Threads" tick: true/false, or null to
   *  follow settings.social.threads.crossPost (off unless switched on). */
  threadsOnPublish: boolean | null;
  /** YouTube Shorts: the upload's own state and link (null: never sent),
   *  the "also upload to YouTube" tick (null: the platforms list) and the
   *  metadata it is (or will be) uploaded with (Reels only). */
  youtube: YoutubePublish | null;
  youtubeOnPublish: boolean | null;
  youtubeMeta: YoutubeMeta | null;
  /** Picture post whose poster is 9:16 Reel artwork: needs a Reel or "Post
   *  as a picture" (the server makes a 4:5 version) before approval. */
  needsFeedPicture: boolean;
  /** The 9:16 original while the post uses its 4:5 version. */
  reelArtwork: {
    imageUrl: string;
    width: number | null;
    height: number | null;
  } | null;
  seo: SocialSeo | null;
  cleanup: SocialCleanup | null;
  campaign: SocialCampaign | null;
};

export type SocialPostList = {
  posts: SocialPost[];
  page: number;
  limit: number;
  total: number;
};

type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);
const str = (value: unknown) =>
  typeof value === "string" && value ? value : null;
const num = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const list = (value: unknown) => (Array.isArray(value) ? value : []);

const publishOf = (raw: unknown): SocialPublish | null => {
  if (!isObject(raw) || !str(raw.status)) return null;
  const outcome = str(raw.outcome);
  return {
    status: str(raw.status)!,
    permalink: str(raw.permalink),
    publishedAt: str(raw.publishedAt),
    step: str(raw.step),
    stepAt: str(raw.stepAt),
    outcome:
      outcome === "not_sent" || outcome === "failed" || outcome === "uncertain"
        ? outcome
        : null,
    attempt: num(raw.attempt) ?? 0,
    lastError: normalizeErrorView(raw.lastError),
  };
};

export const normalizeSocialPost = (raw: unknown): SocialPost | null => {
  if (!isObject(raw) || !str(raw.postId)) return null;
  const image = isObject(raw.image) ? raw.image : null;
  const review = isObject(raw.review) ? raw.review : null;
  const publishing = isObject(raw.publishing) ? raw.publishing : {};
  const origin = isObject(raw.origin) ? raw.origin : null;
  return {
    postId: str(raw.postId)!,
    origin:
      origin && str(origin.kind)
        ? {
            kind: str(origin.kind)!,
            client: str(origin.client),
            imageProvider: str(origin.imageProvider),
            imageModel: str(origin.imageModel),
            captionModel: str(origin.captionModel),
            contentJob: str(origin.contentJob),
            blogId: str(origin.blogId),
            festival: str(origin.festival),
          }
        : null,
    title: str(raw.title) || "(untitled)",
    platforms: list(raw.platforms).filter(
      (p): p is string => typeof p === "string",
    ),
    status: str(raw.status) || "draft",
    caption: typeof raw.caption === "string" ? raw.caption : "",
    altText: typeof raw.altText === "string" ? raw.altText : "",
    notes: typeof raw.notes === "string" ? raw.notes : "",
    scheduledFor: str(raw.scheduledFor),
    revision: str(raw.revision) || "0",
    image: image
      ? {
          imageUrl: str(image.imageUrl),
          width: num(image.width),
          height: num(image.height),
        }
      : null,
    review:
      review && str(review.decision)
        ? {
            decision: str(review.decision)!,
            at: str(review.at),
            note: typeof review.note === "string" ? review.note : "",
            auto: review.auto === true,
          }
        : null,
    publishMode: normalizePublishMode(raw.publishMode),
    log: list(raw.log)
      .filter(isObject)
      .map((entry) => ({
        status: str(entry.status) || "",
        at: str(entry.at),
        note: str(entry.note),
      }))
      .filter((entry) => entry.status),
    instagram: publishOf(publishing.instagram),
    publishState: PUBLISH_STATES.includes(raw.publishState as PublishState)
      ? (raw.publishState as PublishState)
      : null,
    publishedAt: str(raw.publishedAt),
    createdAt: str(raw.createdAt),
    checks: list(raw.checks)
      .filter(isObject)
      .map((c) => ({
        check: str(c.check) || "",
        message: str(c.message) || "",
      }))
      .filter((c) => c.message),
    format: raw.format === "reel" ? "reel" : "image",
    reel: raw.format === "reel" ? normalizeReel(raw.reel) : null,
    publishSchedule: normalizeSchedule(raw.publishSchedule),
    publishBlockers: normalizeBlockers(raw.publishBlockers),
    story: normalizeStory(raw.story),
    storyOnPublish:
      typeof raw.storyOnPublish === "boolean" ? raw.storyOnPublish : null,
    threads: normalizeThreads(raw.threads),
    threadsOnPublish:
      typeof raw.threadsOnPublish === "boolean" ? raw.threadsOnPublish : null,
    youtube: normalizeYoutube(raw.youtube),
    youtubeOnPublish:
      typeof raw.youtubeOnPublish === "boolean" ? raw.youtubeOnPublish : null,
    youtubeMeta: normalizeYoutubeMeta(raw.youtubeMeta),
    needsFeedPicture: raw.needsFeedPicture === true,
    reelArtwork:
      raw.reelArtwork &&
      typeof raw.reelArtwork === "object" &&
      typeof (raw.reelArtwork as Raw).imageUrl === "string"
        ? {
            imageUrl: (raw.reelArtwork as Raw).imageUrl as string,
            width: Number((raw.reelArtwork as Raw).width) || null,
            height: Number((raw.reelArtwork as Raw).height) || null,
          }
        : null,
    seo: normalizeSeo(raw.seo),
    cleanup: normalizeCleanup(raw.cleanup),
    campaign: normalizeCampaign(raw.campaign),
  };
};

export const normalizeSocialPostList = (raw: unknown): SocialPostList => {
  const value = isObject(raw) ? raw : {};
  return {
    posts: list(value.posts)
      .map(normalizeSocialPost)
      .filter((p): p is SocialPost => p !== null),
    page: num(value.page) ?? 1,
    limit: num(value.limit) ?? 20,
    total: num(value.total) ?? 0,
  };
};

const IMAGE_PROVIDERS: Record<string, string> = {
  svg: "Claude (drawn as SVG)",
  cloudflare: "Cloudflare Flux",
  gemini: "Gemini (Nano Banana)",
  openai: "OpenAI GPT Image 2.6",
};

// Short text for the card ("source") and the image line for the drawer.
// Older servers send no origin: null, and nothing is shown.
export const originSummary = (origin: SocialOrigin | null) => {
  if (!origin) return null;
  const image = origin.imageProvider
    ? IMAGE_PROVIDERS[origin.imageProvider] || origin.imageProvider
    : null;
  switch (origin.kind) {
    case "automation":
      return {
        source: origin.festival
          ? `Festival greeting · ${origin.festival}`
          : "Blog Automation",
        image: image ? `Image by ${image}` : "Image provider not recorded",
      };
    case "google_drive":
      return {
        source: "Google Drive folder",
        image: "Poster file from Drive",
      };
    case "crm":
      return { source: "Made in the CRM", image: "Uploaded in the CRM" };
    default:
      return {
        source: origin.client
          ? `Uploaded via ${origin.client}`
          : "Uploaded via the Aquakart connector",
        image: "Poster uploaded as is (not made by Aquakart)",
      };
  }
};

export const SOCIAL_STATUS_LABELS: Record<string, string> = {
  draft: "Waiting for approval",
  approved: "Approved, not posted",
  rejected: "Rejected",
  publishing: "Posting…",
  published: "Posted",
};

export const socialStatusLabel = (status: string) =>
  SOCIAL_STATUS_LABELS[status] || status;

export const SOCIAL_ERRORS: Record<string, string> = {
  REVISION_CONFLICT:
    "Someone changed this post meanwhile. It has been reloaded; try again.",
  SOCIAL_POST_NOT_DELETABLE:
    "Only rejected posts can be deleted. Reject it with a reason first.",
  INVALID_CAPTION: "The caption breaks Instagram's rules.",
  SOCIAL_POST_NOT_EDITABLE: "This post can't be edited any more.",
  SOCIAL_POST_NOT_APPROVED: "Approve the post before publishing it.",
  SOCIAL_POST_NOT_READY: "The post isn't ready to publish.",
  INVALID_STATUS: "That isn't possible in the post's current state.",
  PUBLISH_IN_PROGRESS: "It's already being posted.",
  PUBLISH_UNCERTAIN:
    "Instagram may already have it. It is being checked; don't post again.",
  ALREADY_POSTED: "This post is already on Instagram.",
  INSTAGRAM_NOT_CONFIGURED:
    "Instagram isn't connected on the server (access token / account id).",
  REEL_NOT_READY: "The Reel's video isn't rendered and checked yet.",
  // Instagram (Meta) answers while posting. Nothing went live.
  META_UNAVAILABLE:
    "Instagram had a temporary problem and nothing was posted. Wait a minute, then try again.",
  META_RATE_LIMITED:
    "Instagram is limiting requests right now and nothing was posted. Try again in a few minutes.",
  META_REQUEST_REJECTED:
    "Instagram refused the post and nothing was posted. Check the picture and caption, then try again.",
  META_NOT_FOUND:
    "Instagram couldn't find the uploaded picture and nothing was posted. Try again.",
  INSTAGRAM_TOKEN_INVALID:
    "The Instagram login has expired. Reconnect Instagram at the top of this page, then try again.",
  CONTAINER_FAILED:
    "Instagram couldn't process the media and nothing was posted. See the details below.",
  CONTAINER_PROCESSING:
    "Instagram was still processing the media and nothing was posted yet. Try again in a few minutes.",
  META_TIMEOUT:
    "Instagram didn't answer in time and nothing was confirmed as posted. It is checked before any retry.",
  PUBLISH_INTERRUPTED:
    "The server restarted before anything reached Instagram. Nothing was posted; try again.",
  PUBLISH_UNVERIFIED:
    "Instagram may have posted this; it is being checked. Don't post it again.",
  STORY_UNVERIFIED:
    "The Story may have been posted; it is being checked. Don't post it again.",
  SILENT_REELS_OFF:
    "Silent Reels are switched off in Blog Automation → Settings. Choose a track or use Automatic.",
  ASSET_CLEANED:
    "The uploaded media was cleaned up. Generate the video again, then publish.",
  TIMEOUT:
    "The server took too long to answer. Refresh the post to see whether it was posted before trying again.",
  NETWORK_ERROR:
    "Couldn't reach the server (internet or server down). Refresh the post before trying again.",
};

// The message staff see for a failed call: our explanation, plus what
// Instagram itself said when the code came from Instagram (its text alone,
// like "An unknown error has occurred.", says nothing useful).
export const socialErrorText = (
  result: { code?: string; error?: string },
  fallback = "That didn't work.",
) => {
  const known = result.code ? SOCIAL_ERRORS[result.code] : undefined;
  const said = (result.error || "").trim();
  if (!known) return said || fallback;
  return result.code?.startsWith("META_") && said && said !== known
    ? `${known} (Instagram said: "${said}")`
    : known;
};

// An approved post whose last publish attempt failed (picture or Reel, now
// or scheduled), or whose outcome is uncertain: what to show on the card and
// at the top of the drawer. null when there is nothing to show.
export type PublishFailure = {
  code: string;
  message: string;
  instagramSaid: string | null;
  at: string | null;
  /** Instagram may have posted it: don't offer a repost. */
  uncertain: boolean;
  /** "Reel" or "picture", for the wording. */
  kind: "Reel" | "picture";
  /** Sanitized technical lines (step, HTTP, Meta code, trace id). */
  details: string[];
  attempt: number;
};

const failureMessage = (
  error: MetaErrorView,
  uncertain: boolean,
  kind: "Reel" | "picture",
) => {
  if (uncertain)
    return "Instagram may already have posted this. It is being checked; don't post it again.";
  if (error.code === "CONTAINER_FAILED")
    return `Instagram couldn't process the ${kind === "Reel" ? "video" : "picture"} and nothing was posted.`;
  return (
    SOCIAL_ERRORS[error.code] ||
    "Publishing failed and nothing was posted. Try again."
  );
};

/** The server starts a draft's notes with "NEEDS REVIEW:" when a slide Reel
 *  couldn't be made properly (no own second photo, a failed check); the
 *  reason that follows is shown as a warning, not a footnote. */
export const needsReviewReason = (notes: string | null | undefined) => {
  const match = /^\s*NEEDS REVIEW:?\s*/i.exec(notes || "");
  if (!match) return null;
  return (
    (notes || "").slice(match[0].length).trim() ||
    "Check this post before approving it."
  );
};

export const publishFailure = (
  post: Pick<SocialPost, "status" | "instagram"> &
    Partial<Pick<SocialPost, "format" | "publishSchedule" | "publishState">>,
): PublishFailure | null => {
  if (post.status !== "approved") return null;
  const kind = post.format === "reel" ? "Reel" : "picture";
  const ig = post.instagram;
  const schedule = post.publishSchedule;
  const fromInstagram = ig?.status === "failed" ? ig.lastError : null;
  const fromSchedule = schedule?.state === "failed" ? schedule.lastError : null;
  const error = fromInstagram || fromSchedule;
  if (!error) return null;
  const uncertain =
    post.publishState === "uncertain" ||
    (ig?.status === "failed" && ig.outcome === "uncertain");
  // Instagram's own words: the user-facing text Meta sent, else its message
  // for Meta and container errors.
  const fromMeta =
    error.code.startsWith("META_") ||
    error.code.startsWith("CONTAINER_") ||
    error.graphCode !== null;
  const said = error.userMessage || (fromMeta ? error.message : "") || null;
  return {
    code: error.code,
    message: failureMessage(error, uncertain, kind),
    instagramSaid: said,
    at: error.at,
    uncertain,
    kind,
    details: metaDetails(error),
    attempt: ig?.attempt ?? 0,
  };
};

// The toast after "Publish to Instagram", from the post the server returned:
// only a verified post says "Posted".
export const publishOutcomeToast = (
  post: Pick<SocialPost, "status" | "publishState" | "instagram">,
): [string, "success" | "info"] => {
  if (post.status === "published" || post.publishState === "verified")
    return ["Posted to Instagram.", "success"];
  if (post.publishState === "uncertain")
    return [
      "Instagram may have posted it; it is being checked. Don't post again.",
      "info",
    ];
  if (post.publishState === "processing")
    return ["Instagram is processing it. This updates by itself.", "info"];
  if (post.publishState === "queued")
    return ["Queued to post. This updates by itself.", "info"];
  return ["Sent to Instagram; waiting for confirmation.", "info"];
};

// Which actions fit the post's current state; the server checks again.
export const socialActions = (post: Pick<SocialPost, "status">) => ({
  edit:
    post.status === "draft" ||
    post.status === "rejected" ||
    post.status === "approved",
  approve: post.status === "draft",
  reject: post.status === "draft" || post.status === "approved",
  publish: post.status === "approved",
  // Only rejected posts can be deleted (after a reason was given).
  remove: post.status === "rejected",
});
