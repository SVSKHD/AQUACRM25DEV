// Social → Publishing history: what the server's
// GET /social-posts/publishing-history answers, checked and labelled.
// One record = one original video or picture with every platform's result.

export const HISTORY_PLATFORMS = ["instagram", "threads", "youtube"] as const;
export type HistoryPlatform = (typeof HISTORY_PLATFORMS)[number];
export const HISTORY_SOURCES = [
  "claude_mcp",
  "crm_manual",
  "crm_automation",
  "other",
] as const;
export type HistorySource = (typeof HISTORY_SOURCES)[number];
export const HISTORY_STATUSES = [
  "successful",
  "partial",
  "pending",
  "failed",
] as const;
export type HistoryStatus = (typeof HISTORY_STATUSES)[number];
const PLATFORM_STATUSES = [
  "published",
  "failed",
  "uncertain",
  "pending",
  "publishing",
  "processing",
  "skipped",
  "not_sent",
] as const;
export type PlatformStatus = (typeof PLATFORM_STATUSES)[number];
export type HistoryGroup = "day" | "week" | "month";
export type HistoryTone = "good" | "warn" | "bad" | "info" | "neutral";

export type PlatformResult = {
  platform: HistoryPlatform;
  status: PlatformStatus;
  title: string | null;
  description: string | null;
  hashtags: string[];
  tags: string[];
  language: string | null;
  privacy: string | null;
  url: string | null;
  publishedAt: string | null;
  plannedAt: string | null;
  attemptedAt: string | null;
  error: { code: string; message: string } | null;
  skippedReason: string | null;
};

export type BrandingState =
  "preserved" | "no_overlay" | "overlay_added" | "not_applicable";

export type HistoryRecord = {
  id: string;
  kind: "post" | "direct";
  postId: string | null;
  title: string;
  format: "reel" | "image";
  topic: string | null;
  language: string | null;
  status: HistoryStatus;
  needsCheck: boolean;
  publications: number;
  date: string | null;
  createdAt: string | null;
  source: { kind: HistorySource; client: string | null };
  release: { mode: "staff" | "automatic" | "direct"; scheduled: boolean };
  branding: { state: BrandingState; keptAsUploaded: boolean };
  media: {
    kind: "video" | "image";
    thumbnailUrl: string | null;
    previewUrl: string | null;
    durationSec: number | null;
    removed: boolean;
    removedAt: string | null;
  };
  storyState: string | null;
  platforms: PlatformResult[];
};

export type HistoryCount = { content: number; publications: number };
export type PublishingHistory = {
  timezone: string;
  items: HistoryRecord[];
  page: number;
  pages: number;
  total: number;
  summary: HistoryCount & { byPlatform: Record<HistoryPlatform, number> };
  statusCounts: Record<HistoryStatus, number>;
  periods: { today: HistoryCount; week: HistoryCount; month: HistoryCount };
  series: {
    groupBy: HistoryGroup;
    truncated: boolean;
    buckets: (HistoryCount & { start: string })[];
  };
  topics: { topic: string; count: number }[];
  truncated: boolean;
};

export type HistoryFilters = {
  period: string;
  from: string;
  to: string;
  platform: "" | HistoryPlatform;
  topic: string;
  source: "" | HistorySource;
  status: "" | HistoryStatus;
  q: string;
};

const isObject = (v: unknown): v is Record<string, unknown> =>
  Boolean(v) && typeof v === "object" && !Array.isArray(v);
const obj = (v: unknown) => (isObject(v) ? v : {});
const str = (v: unknown) => (typeof v === "string" && v ? v : null);
const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? v : 0;
const strings = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
const oneOf = <T extends string>(
  v: unknown,
  allowed: readonly T[],
  fallback: T,
): T => (allowed.includes(v as T) ? (v as T) : fallback);

// Only links to the platform itself are opened from the CRM.
const LINKS: Record<HistoryPlatform, RegExp> = {
  instagram: /^https:\/\/(www\.)?instagram\.com\//,
  threads: /^https:\/\/(www\.)?threads\.(net|com)\//,
  youtube: /^https:\/\/((www\.|m\.)?youtube\.com|youtu\.be)\//,
};
const https = (v: unknown) => {
  const url = str(v);
  return url && /^https:\/\//.test(url) ? url : null;
};

const normalizeResult = (raw: unknown): PlatformResult | null => {
  if (!isObject(raw)) return null;
  const platform = HISTORY_PLATFORMS.find((p) => p === raw.platform);
  if (!platform) return null;
  const url = str(raw.url);
  const error = obj(raw.error);
  return {
    platform,
    status: oneOf(raw.status, PLATFORM_STATUSES, "not_sent"),
    title: str(raw.title),
    description: str(raw.description),
    hashtags: strings(raw.hashtags),
    tags: strings(raw.tags),
    language: str(raw.language),
    privacy: str(raw.privacy),
    url: url && LINKS[platform].test(url) ? url : null,
    publishedAt: str(raw.publishedAt),
    plannedAt: str(raw.plannedAt),
    attemptedAt: str(raw.attemptedAt),
    error: str(error.code)
      ? { code: str(error.code)!, message: str(error.message) || "" }
      : null,
    skippedReason: str(raw.skippedReason),
  };
};

const normalizeRecord = (raw: unknown): HistoryRecord | null => {
  if (!isObject(raw) || !str(raw.id)) return null;
  const source = obj(raw.source);
  const release = obj(raw.release);
  const branding = obj(raw.branding);
  const media = obj(raw.media);
  return {
    id: str(raw.id)!,
    kind: raw.kind === "direct" ? "direct" : "post",
    postId: str(raw.postId),
    title: str(raw.title) || "Untitled",
    format: raw.format === "reel" ? "reel" : "image",
    topic: str(raw.topic),
    language: str(raw.language),
    status: oneOf(raw.status, HISTORY_STATUSES, "pending"),
    needsCheck: raw.needsCheck === true,
    publications: num(raw.publications),
    date: str(raw.date),
    createdAt: str(raw.createdAt),
    source: {
      kind: oneOf(source.kind, HISTORY_SOURCES, "other"),
      client: str(source.client),
    },
    release: {
      mode: oneOf(
        release.mode,
        ["staff", "automatic", "direct"] as const,
        "staff",
      ),
      scheduled: release.scheduled === true,
    },
    branding: {
      state: oneOf(
        branding.state,
        ["preserved", "no_overlay", "overlay_added", "not_applicable"] as const,
        "not_applicable",
      ),
      keptAsUploaded: branding.keptAsUploaded === true,
    },
    media: {
      kind: media.kind === "video" ? "video" : "image",
      thumbnailUrl: https(media.thumbnailUrl),
      previewUrl: https(media.previewUrl),
      durationSec: num(media.durationSec) || null,
      removed: media.removed === true,
      removedAt: str(media.removedAt),
    },
    storyState: str(obj(raw.story).state),
    platforms: (Array.isArray(raw.platforms) ? raw.platforms : [])
      .map(normalizeResult)
      .filter((r): r is PlatformResult => r !== null),
  };
};

const countOf = (raw: unknown): HistoryCount => ({
  content: num(obj(raw).content),
  publications: num(obj(raw).publications),
});
const tally = <K extends string>(raw: unknown, keys: readonly K[]) =>
  Object.fromEntries(keys.map((key) => [key, num(obj(raw)[key])])) as Record<
    K,
    number
  >;

export const normalizePublishingHistory = (
  raw: unknown,
): PublishingHistory | null => {
  if (!isObject(raw) || !Array.isArray(raw.items)) return null;
  const summary = obj(raw.summary);
  const periods = obj(raw.periods);
  const series = obj(raw.series);
  return {
    timezone: str(raw.timezone) || "Asia/Kolkata",
    items: raw.items
      .map(normalizeRecord)
      .filter((r): r is HistoryRecord => r !== null),
    page: Math.max(1, num(raw.page)),
    pages: Math.max(1, num(raw.pages)),
    total: num(raw.total),
    summary: {
      ...countOf(summary),
      byPlatform: tally(summary.byPlatform, HISTORY_PLATFORMS),
    },
    statusCounts: tally(raw.statusCounts, HISTORY_STATUSES),
    periods: {
      today: countOf(periods.today),
      week: countOf(periods.week),
      month: countOf(periods.month),
    },
    series: {
      groupBy: oneOf(series.groupBy, ["day", "week", "month"] as const, "day"),
      truncated: series.truncated === true,
      buckets: (Array.isArray(series.buckets) ? series.buckets : []).flatMap(
        (b) =>
          str(obj(b).start)
            ? [{ start: str(obj(b).start)!, ...countOf(b) }]
            : [],
      ),
    },
    topics: (Array.isArray(raw.topics) ? raw.topics : []).flatMap((t) =>
      str(obj(t).topic)
        ? [{ topic: str(obj(t).topic)!, count: num(obj(t).count) }]
        : [],
    ),
    truncated: raw.truncated === true,
  };
};

// ---------- Labels ----------

export const PLATFORM_NAMES: Record<HistoryPlatform, string> = {
  instagram: "Instagram",
  threads: "Threads",
  youtube: "YouTube",
};
export const SOURCE_NAMES: Record<HistorySource, string> = {
  claude_mcp: "Claude MCP",
  crm_manual: "CRM manual",
  crm_automation: "CRM automation",
  other: "Other or not verified",
};
export const STATUS_NAMES: Record<HistoryStatus, string> = {
  successful: "Published",
  partial: "Partly published",
  pending: "Pending",
  failed: "Failed",
};
export const STATUS_TONES: Record<HistoryStatus, HistoryTone> = {
  successful: "good",
  partial: "warn",
  pending: "info",
  failed: "bad",
};

/** Class of a read-only status chip (invoicesScreen.css). */
export const chipClass = (tone: HistoryTone) =>
  `ni-chip${tone === "neutral" ? "" : ` is-${tone}`}`;

const RESULT_LABELS: Record<PlatformStatus, [string, HistoryTone]> = {
  published: ["Live", "good"],
  failed: ["Failed", "bad"],
  uncertain: ["Being checked", "warn"],
  pending: ["Waiting", "info"],
  publishing: ["Publishing", "info"],
  processing: ["Processing", "info"],
  skipped: ["Skipped", "neutral"],
  not_sent: ["Not sent", "neutral"],
};
export const resultLabel = (
  result: Pick<PlatformResult, "status" | "privacy">,
): { label: string; tone: HistoryTone } => {
  const [label, tone] = RESULT_LABELS[result.status];
  // On YouTube, but the public can't find or open it.
  if (
    result.status === "published" &&
    (result.privacy === "private" || result.privacy === "unlisted")
  )
    return { label: `Live, ${result.privacy}`, tone };
  return { label, tone };
};

export const sourceLabel = (source: HistoryRecord["source"]) =>
  source.kind === "other"
    ? source.client || "Source not verified"
    : SOURCE_NAMES[source.kind];

export const releaseLabel = (record: Pick<HistoryRecord, "release">) => {
  const { mode, scheduled } = record.release;
  if (mode === "direct") return "Straight to Instagram through MCP";
  const how =
    mode === "automatic"
      ? "Automatic, without a review"
      : "Approved by staff in the CRM";
  return scheduled ? `${how}, at a set time` : how;
};

export const brandingLabel = (branding: HistoryRecord["branding"]) => {
  switch (branding.state) {
    case "preserved":
      return branding.keptAsUploaded
        ? "Original branding kept, no overlay added (the exact file that was sent)"
        : "Original branding kept, no overlay added (converted for the Reels format)";
    case "no_overlay":
      return "No overlay added; the sender didn't say the video was branded";
    case "overlay_added":
      return "Aquakart logo and aquakart.co.in overlay added by the server";
    default:
      return "Doesn't apply (not an imported video)";
  }
};

export const languageName = (code: string | null) => {
  if (!code) return null;
  try {
    return new Intl.DisplayNames("en", { type: "language" }).of(code) || code;
  } catch {
    return code;
  }
};

// ---------- Dates ----------

export const dateTimeText = (iso: string | null, timeZone: string) =>
  iso && !Number.isNaN(Date.parse(iso))
    ? new Date(iso).toLocaleString("en-IN", {
        timeZone,
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

const dayText = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", {
    timeZone: "UTC",
    ...options,
  });

export const bucketLabel = (start: string, groupBy: HistoryGroup) =>
  groupBy === "month"
    ? dayText(start, { month: "short", year: "numeric" })
    : groupBy === "week"
      ? `Week of ${dayText(start, { day: "numeric", month: "short" })}`
      : dayText(start, { weekday: "short", day: "numeric", month: "short" });

export const bucketTick = (start: string, groupBy: HistoryGroup) =>
  groupBy === "month"
    ? dayText(start, { month: "short" })
    : dayText(start, { day: "numeric", month: "short" });

export const PERIODS = [
  { id: "7", label: "Last 7 days" },
  { id: "30", label: "Last 30 days" },
  { id: "90", label: "Last 90 days" },
  { id: "month", label: "This month" },
  { id: "all", label: "All time" },
  { id: "custom", label: "Custom dates" },
] as const;

export const todayIn = (timeZone: string, now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

/** The dates of a period; the ones already chosen for "custom". */
export const periodDates = (
  period: string,
  today: string,
  current: { from: string; to: string } = { from: "", to: "" },
) => {
  if (period === "all") return { from: "", to: "" };
  if (period === "month") return { from: `${today.slice(0, 7)}-01`, to: today };
  const days = Number(period);
  if (!Number.isFinite(days) || days < 1) return current;
  const from = new Date(`${today}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - (days - 1));
  return { from: from.toISOString().slice(0, 10), to: today };
};

export const defaultHistoryFilters = (today: string): HistoryFilters => ({
  period: "30",
  ...periodDates("30", today),
  platform: "",
  topic: "",
  source: "",
  status: "",
  q: "",
});

export const historyQuery = (
  filters: HistoryFilters,
  groupBy: HistoryGroup,
  page: number,
  limit = 20,
) => {
  const params = new URLSearchParams();
  for (const key of [
    "from",
    "to",
    "platform",
    "topic",
    "source",
    "status",
  ] as const)
    if (filters[key]) params.set(key, filters[key]);
  if (filters.q.trim()) params.set("q", filters.q.trim());
  params.set("groupBy", groupBy);
  params.set("page", String(page));
  params.set("limit", String(limit));
  return params;
};
