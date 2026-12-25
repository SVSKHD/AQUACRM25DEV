// YouTube Shorts (AQUAKARTBACKEND docs/SOCIAL_YOUTUBE.md): a Reel's video
// uploaded to the connected channel, tracked on its own (post.youtube), its
// metadata (post.youtubeMeta) and the connection status. Read-only parsing
// of what the server sends; unknown values are dropped.

export type YoutubeState =
  | "pending"
  | "publishing"
  | "processing"
  | "published"
  | "failed"
  | "uncertain"
  | "skipped";

export type YoutubePrivacy = "public" | "unlisted" | "private";

export type YoutubePublish = {
  state: YoutubeState;
  skippedReason: string | null;
  attempts: number;
  nextAttemptAt: string | null;
  videoId: string | null;
  url: string | null;
  privacy: YoutubePrivacy | null;
  uploadStatus: string | null;
  processingStatus: string | null;
  publishedAt: string | null;
  lastError: { code: string; message: string | null } | null;
};

export type YoutubeMeta = {
  title: string;
  description: string;
  tags: string[];
  categoryId: string;
  language: string | null;
  audioLanguage: string | null;
  privacy: YoutubePrivacy;
  madeForKids: boolean;
  containsSyntheticMedia: boolean;
  notifySubscribers: boolean;
};

export type YoutubeHealth =
  | "connected"
  | "unchecked"
  | "needs_reconnect"
  | "error"
  | "not_connected"
  | "not_configured";

export type YoutubeStatus = {
  ready: boolean;
  missing: string[];
  problems: string[];
  tokenStored: boolean;
  health: YoutubeHealth;
  channel: {
    id: string | null;
    title: string | null;
    handle: string | null;
    pictureUrl: string | null;
    connectedAt: string | null;
    lastCheckedAt: string | null;
    lastError: string | null;
  } | null;
};

const STATES: YoutubeState[] = [
  "pending",
  "publishing",
  "processing",
  "published",
  "failed",
  "uncertain",
  "skipped",
];
export const YOUTUBE_PRIVACY: YoutubePrivacy[] = [
  "private",
  "unlisted",
  "public",
];
const HEALTH: YoutubeHealth[] = [
  "connected",
  "unchecked",
  "needs_reconnect",
  "error",
  "not_connected",
  "not_configured",
];

const isObject = (v: unknown): v is Record<string, unknown> =>
  Boolean(v) && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" && v ? v : null);
const strings = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
// Only YouTube links are opened from the CRM.
const YOUTUBE_LINK = /^https:\/\/(www\.)?youtube\.com\//;

export const normalizeYoutube = (raw: unknown): YoutubePublish | null => {
  if (!isObject(raw) || !STATES.includes(raw.state as YoutubeState))
    return null;
  const error = isObject(raw.lastError) ? raw.lastError : null;
  const url = str(raw.url);
  return {
    state: raw.state as YoutubeState,
    skippedReason: str(raw.skippedReason),
    attempts: typeof raw.attempts === "number" ? raw.attempts : 0,
    nextAttemptAt: str(raw.nextAttemptAt),
    videoId: str(raw.videoId),
    url: url && YOUTUBE_LINK.test(url) ? url : null,
    privacy: YOUTUBE_PRIVACY.includes(raw.privacy as YoutubePrivacy)
      ? (raw.privacy as YoutubePrivacy)
      : null,
    uploadStatus: str(raw.uploadStatus),
    processingStatus: str(raw.processingStatus),
    publishedAt: str(raw.publishedAt),
    lastError:
      error && str(error.code)
        ? { code: str(error.code)!, message: str(error.message) }
        : null,
  };
};

export const normalizeYoutubeMeta = (raw: unknown): YoutubeMeta | null => {
  if (!isObject(raw)) return null;
  return {
    title: str(raw.title) || "",
    description: typeof raw.description === "string" ? raw.description : "",
    tags: strings(raw.tags),
    categoryId: str(raw.categoryId) || "26",
    language: str(raw.language),
    audioLanguage: str(raw.audioLanguage),
    privacy: YOUTUBE_PRIVACY.includes(raw.privacy as YoutubePrivacy)
      ? (raw.privacy as YoutubePrivacy)
      : "private",
    madeForKids: raw.madeForKids === true,
    containsSyntheticMedia: raw.containsSyntheticMedia === true,
    notifySubscribers: raw.notifySubscribers !== false,
  };
};

export const normalizeYoutubeStatus = (raw: unknown): YoutubeStatus | null => {
  if (!isObject(raw)) return null;
  const c = isObject(raw.connection) ? raw.connection : null;
  return {
    ready: raw.ready === true,
    missing: strings(raw.missing),
    problems: strings(raw.problems),
    tokenStored: raw.tokenStored === true,
    health: HEALTH.includes(raw.health as YoutubeHealth)
      ? (raw.health as YoutubeHealth)
      : "not_configured",
    channel: c
      ? {
          id: str(c.channelId),
          title: str(c.title),
          handle: str(c.handle),
          pictureUrl: str(c.pictureUrl),
          connectedAt: str(c.connectedAt),
          lastCheckedAt: str(c.lastCheckedAt),
          lastError: str(c.lastError),
        }
      : null,
  };
};

export const YOUTUBE_LABELS: Record<YoutubeState, string> = {
  pending: "YouTube · waiting",
  publishing: "YouTube · uploading",
  processing: "YouTube · processing",
  published: "YouTube · published",
  failed: "YouTube · failed",
  uncertain: "YouTube · check YouTube",
  skipped: "YouTube · skipped",
};

export const YOUTUBE_CLASSES: Record<YoutubeState, string> = {
  pending: "bg-sky-500/20 text-sky-200",
  publishing: "bg-sky-500/20 text-sky-200",
  processing: "bg-sky-500/20 text-sky-200",
  published: "bg-emerald-500/20 text-emerald-200",
  failed: "bg-rose-500/20 text-rose-200",
  uncertain: "bg-amber-500/20 text-amber-200",
  skipped: "bg-white/10 text-white/60",
};

export const YOUTUBE_HEALTH_LABELS: Record<YoutubeHealth, string> = {
  connected: "Connected",
  unchecked: "Connected · not checked yet",
  needs_reconnect: "Needs reconnecting",
  error: "Check failed",
  not_connected: "Not connected",
  not_configured: "Not configured",
};

export const YOUTUBE_SKIP_REASONS: Record<string, string> = {
  not_selected: "YouTube wasn't selected for this post.",
  post_tick_off: "Switched off for this post.",
  not_a_video: "Only Reels go to YouTube.",
  skipped_by_staff: "Skipped by staff.",
};

export const YOUTUBE_ERRORS: Record<string, string> = {
  YOUTUBE_NOT_CONNECTED:
    "YouTube isn't connected. Connect it under Social Posts, then try again.",
  YOUTUBE_RECONNECT_REQUIRED:
    "YouTube access was revoked or expired. Reconnect YouTube, then try again.",
  YOUTUBE_QUOTA_EXCEEDED:
    "YouTube's daily upload quota is used up; it is tried again later.",
  YOUTUBE_REJECTED: "YouTube rejected the video.",
};

export const YOUTUBE_CATEGORIES: { id: string; label: string }[] = [
  { id: "26", label: "Howto & Style" },
  { id: "28", label: "Science & Technology" },
  { id: "27", label: "Education" },
  { id: "22", label: "People & Blogs" },
];

export const YOUTUBE_LANGUAGES: { id: string; label: string }[] = [
  { id: "te", label: "Telugu" },
  { id: "en", label: "English" },
  { id: "hi", label: "Hindi" },
];

// Before the upload starts, the tick and the metadata can change.
export const youtubeEditable = (youtube: YoutubePublish | null) =>
  !youtube || youtube.state === "skipped";

export const youtubeRetryable = (youtube: YoutubePublish | null) =>
  Boolean(
    youtube && ["failed", "uncertain", "skipped"].includes(youtube.state),
  );

export const youtubeSkippable = (youtube: YoutubePublish | null) =>
  Boolean(
    youtube && ["pending", "failed", "uncertain"].includes(youtube.state),
  );

// YouTube's tag rule: ≤ 500 characters with quotes for tags with spaces and
// commas between tags.
export const youtubeTagsLength = (tags: string[]) =>
  tags.reduce((sum, t) => sum + t.length + (t.includes(" ") ? 2 : 0), 0) +
  Math.max(0, tags.length - 1);

export const parseTags = (text: string) => [
  ...new Set(
    text
      .split(",")
      .map((t) => t.replace(/^#/, "").replace(/[<>]/g, "").trim())
      .filter(Boolean),
  ),
];
