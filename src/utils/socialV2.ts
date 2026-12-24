// Social Media Automation V2 views from the backend (AQUAKARTBACKEND
// src/social/views.js): the Reel's Story, Social SEO research, Cloudinary
// cleanup, the campaign snapshot, Audio storage health and track
// recommendations. Defensive normalisers: older servers send none of these,
// and every function then returns null / an empty value.

import { normalizeAudio, type SocialAudio } from "./socialReels";
import type { SocialPost } from "./socialPosts";

type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);
const str = (value: unknown) =>
  typeof value === "string" && value ? value : null;
const num = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const strings = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string" && v !== "")
    : [];
const errorOf = (raw: unknown) =>
  isObject(raw) && str(raw.code)
    ? { code: str(raw.code)!, message: str(raw.message) || "" }
    : null;

// --- Story ------------------------------------------------------------------

export type StoryState =
  "pending" | "publishing" | "verified" | "failed" | "uncertain" | "skipped";

export type SocialStory = {
  state: StoryState | string;
  attempts: number;
  nextAttemptAt: string | null;
  mediaId: string | null;
  publishedAt: string | null;
  verifiedAt: string | null;
  lastError: { code: string; message: string } | null;
};

export const STORY_LABELS: Record<string, string> = {
  pending: "Story waiting",
  publishing: "Story publishing…",
  verified: "Story published",
  failed: "Story failed",
  uncertain: "Story uncertain: check Instagram",
  skipped: "No Story",
};

export const storyRetryable = (story: SocialStory | null) =>
  story?.state === "failed" || story?.state === "uncertain";

export const normalizeStory = (raw: unknown): SocialStory | null => {
  if (!isObject(raw) || !str(raw.state)) return null;
  return {
    state: str(raw.state)!,
    attempts: num(raw.attempts) ?? 0,
    nextAttemptAt: str(raw.nextAttemptAt),
    mediaId: str(raw.mediaId),
    publishedAt: str(raw.publishedAt),
    verifiedAt: str(raw.verifiedAt),
    lastError: errorOf(raw.lastError),
  };
};

// --- Threads cross-post (AQUAKARTBACKEND src/social/threadsPublisher.js) -----

export type ThreadsState =
  "pending" | "publishing" | "published" | "failed" | "uncertain" | "skipped";

export type SocialThreads = {
  state: ThreadsState | string;
  skippedReason: string | null;
  attempts: number;
  nextAttemptAt: string | null;
  mediaType: string | null;
  /** The text sent (the caption within Threads' 500 characters). */
  text: string | null;
  textShortened: boolean;
  mediaId: string | null;
  permalink: string | null;
  publishedAt: string | null;
  lastError: { code: string; message: string } | null;
};

export const THREADS_LABELS: Record<string, string> = {
  pending: "Threads waiting",
  publishing: "Posting to Threads…",
  published: "On Threads",
  failed: "Threads failed",
  uncertain: "Threads uncertain: check Threads",
  skipped: "Not on Threads",
};

export const THREADS_SKIP_REASONS: Record<string, string> = {
  cross_post_off: "Cross-posting to Threads was off",
  post_tick_off: "Unticked for this post",
  skipped_by_staff: "Skipped by staff",
};

// Threads cross-post failures in plain words.
export const THREADS_ERRORS: Record<string, string> = {
  THREADS_NOT_CONNECTED: "No Threads account is connected.",
  THREADS_NOT_VERIFIED:
    "The Threads token hasn't passed Test connection yet. Test it under Threads connection.",
  THREADS_DEAUTHORIZED:
    "The Threads account removed the Aquakart app. Reconnect Threads.",
  THREADS_DISABLED: "Threads publishing is switched off on the server.",
  THREADS_TOKEN_INVALID:
    "The Threads token is invalid or expired. Reconnect Threads.",
  THREADS_PERMISSION_DENIED:
    "The Threads token lacks publishing permission. Reconnect Threads.",
  THREADS_MEDIA_MISSING:
    "The picture or video is no longer stored, so it can't go to Threads.",
  THREADS_CONTAINER_FAILED: "Threads couldn't process the picture or video.",
  THREADS_UNCERTAIN:
    "Threads may have posted this. Check the Threads profile before trying again.",
  THREADS_UNVERIFIED:
    "Posted, but Threads hasn't confirmed it. Check the Threads profile before trying again.",
  META_RATE_LIMITED: "Threads' rate limit was reached.",
  META_UNAVAILABLE: "Threads was unavailable.",
  META_TIMEOUT: "Threads didn't answer in time.",
};

export const normalizeThreads = (raw: unknown): SocialThreads | null => {
  if (!isObject(raw) || !str(raw.state)) return null;
  return {
    state: str(raw.state)!,
    skippedReason: str(raw.skippedReason),
    attempts: num(raw.attempts) ?? 0,
    nextAttemptAt: str(raw.nextAttemptAt),
    mediaType: str(raw.mediaType),
    text: str(raw.text),
    textShortened: raw.textShortened === true,
    mediaId: str(raw.mediaId),
    permalink: str(raw.permalink),
    publishedAt: str(raw.publishedAt),
    lastError: errorOf(raw.lastError),
  };
};

// "Post to Threads" / "Try again": a published post that isn't on Threads.
export const threadsRetryable = (
  status: string,
  threads: SocialThreads | null,
) =>
  status === "published" &&
  (!threads || ["failed", "uncertain", "skipped"].includes(threads.state));

export const threadsSkippable = (threads: SocialThreads | null) =>
  Boolean(
    threads && ["pending", "failed", "uncertain"].includes(threads.state),
  );

// Same rule as the server: the post's tick, else the setting (off).
export const threadsFollowsSetting = (
  tick: boolean | null,
  crossPost: boolean | undefined,
) => (typeof tick === "boolean" ? tick : crossPost === true);

// --- SEO --------------------------------------------------------------------

export type SeoHashtag = {
  tag: string;
  score: number;
  posts: number;
  sources: string[];
};
export type SeoReference = {
  kind: string;
  account: string | null;
  hashtag: string | null;
  permalink: string | null;
  mediaType: string | null;
  likeCount: number | null;
  commentsCount: number | null;
  timestamp: string | null;
};
export type SocialSeo = {
  status: string;
  source: string | null;
  researchedAt: string | null;
  topic: string;
  keywords: string[];
  hashtags: SeoHashtag[];
  references: SeoReference[];
  suggestedCaption: string;
  notes: string[];
  error: { code: string; message: string } | null;
};

export const SEO_SOURCE_LABELS: Record<string, string> = {
  meta_api: "Instagram data (Meta API)",
  cache: "Saved Instagram research",
  topic_suggestions: "Suggestions from the topic (no Instagram data)",
};

export const normalizeSeo = (raw: unknown): SocialSeo | null => {
  if (!isObject(raw) || !str(raw.status)) return null;
  return {
    status: str(raw.status)!,
    source: str(raw.source),
    researchedAt: str(raw.researchedAt),
    topic: typeof raw.topic === "string" ? raw.topic : "",
    keywords: strings(raw.keywords),
    hashtags: (Array.isArray(raw.hashtags) ? raw.hashtags : [])
      .filter(isObject)
      .filter((h) => str(h.tag))
      .map((h) => ({
        tag: str(h.tag)!,
        score: num(h.score) ?? 0,
        posts: num(h.posts) ?? 0,
        sources: strings(h.sources),
      })),
    references: (Array.isArray(raw.references) ? raw.references : [])
      .filter(isObject)
      .map((r) => ({
        kind: str(r.kind) || "",
        account: str(r.account),
        hashtag: str(r.hashtag),
        // Only Instagram links are shown as links.
        permalink:
          str(r.permalink) &&
          /^https:\/\/(www\.)?instagram\.com\//.test(str(r.permalink)!)
            ? str(r.permalink)
            : null,
        mediaType: str(r.mediaType),
        likeCount: num(r.likeCount),
        commentsCount: num(r.commentsCount),
        timestamp: str(r.timestamp),
      })),
    suggestedCaption:
      typeof raw.suggestedCaption === "string" ? raw.suggestedCaption : "",
    notes: strings(raw.notes),
    error: errorOf(raw.error),
  };
};

// "#a #b" appended to a caption, skipping tags it already has.
export const addHashtags = (caption: string, tags: string[]) => {
  const have = new Set(
    (caption.match(/#[\p{L}\p{N}_]+/gu) || []).map((t) => t.toLowerCase()),
  );
  const extra = tags
    .map((t) => (t.startsWith("#") ? t : `#${t}`))
    .filter((t) => !have.has(t.toLowerCase()));
  if (!extra.length) return caption;
  return `${caption.trimEnd()}${caption.trim() ? "\n\n" : ""}${extra.join(" ")}`;
};

// --- Cleanup ----------------------------------------------------------------

export type SocialCleanup = {
  state: string;
  attempts: number;
  finishedAt: string | null;
  bytesRecovered: number;
  deleted: number;
  kept: { publicId: string; reason: string }[];
  lastError: { code: string; message: string } | null;
};

export const CLEANUP_LABELS: Record<string, string> = {
  not_eligible: "Media kept (not published everywhere yet)",
  pending: "Media cleanup due",
  running: "Cleaning up media…",
  completed: "Media cleaned up",
  failed: "Media cleanup failed (retried weekly)",
};

export const normalizeCleanup = (raw: unknown): SocialCleanup | null => {
  if (!isObject(raw) || !str(raw.state)) return null;
  return {
    state: str(raw.state)!,
    attempts: num(raw.attempts) ?? 0,
    finishedAt: str(raw.finishedAt),
    bytesRecovered: num(raw.bytesRecovered) ?? 0,
    deleted: num(raw.deleted) ?? 0,
    kept: (Array.isArray(raw.kept) ? raw.kept : [])
      .filter(isObject)
      .map((k) => ({
        publicId: str(k.publicId) || "",
        reason: str(k.reason) || "",
      })),
    lastError: errorOf(raw.lastError),
  };
};

// --- Campaign ---------------------------------------------------------------

export type SocialCampaign = {
  slot: string | null;
  topic: string | null;
  blogTitle: string | null;
  approvedAt: string | null;
  reelMediaId: string | null;
  reelPermalink: string | null;
  storyMediaId: string | null;
};

export const SLOT_LABELS: Record<string, string> = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  festival: "Festival",
  manual: "Manual",
  studio: "Image studio",
};

export const normalizeCampaign = (raw: unknown): SocialCampaign | null => {
  if (!isObject(raw)) return null;
  const link = str(raw.reelPermalink);
  return {
    slot: str(raw.slot),
    topic: str(raw.topic),
    blogTitle: str(raw.blogTitle),
    approvedAt: str(raw.approvedAt),
    reelMediaId: str(raw.reelMediaId),
    reelPermalink:
      link && /^https:\/\/(www\.)?instagram\.com\//.test(link) ? link : null,
    storyMediaId: str(raw.storyMediaId),
  };
};

// --- Audio storage health and recommendations --------------------------------

export type AudioProviderHealth = {
  provider: string;
  ok: boolean;
  writable: boolean;
  reason: string | null;
};
export type AudioHealth = {
  order: string[];
  providers: AudioProviderHealth[];
  library: {
    total: number;
    onAureon: number;
    cloudinaryOnly: number;
    cloudinaryCopiesReleased: number;
  };
};

export const PROVIDER_LABELS: Record<string, string> = {
  aureon: "Aureon (permanent library)",
  cloudinary: "Cloudinary",
};

export const normalizeAudioHealth = (raw: unknown): AudioHealth | null => {
  if (!isObject(raw) || !Array.isArray(raw.providers)) return null;
  const library = isObject(raw.library) ? raw.library : {};
  return {
    order: strings(raw.order),
    providers: raw.providers.filter(isObject).map((p) => ({
      provider: str(p.provider) || "",
      ok: p.ok === true,
      writable: p.writable === true,
      reason: str(p.reason),
    })),
    library: {
      total: num(library.total) ?? 0,
      onAureon: num(library.onAureon) ?? 0,
      cloudinaryOnly: num(library.cloudinaryOnly) ?? 0,
      cloudinaryCopiesReleased: num(library.cloudinaryCopiesReleased) ?? 0,
    },
  };
};

export type AudioRecommendation = {
  audio: SocialAudio;
  score: number;
  reasons: string[];
};

export const normalizeRecommendations = (raw: unknown): AudioRecommendation[] =>
  (isObject(raw) && Array.isArray(raw.recommendations)
    ? raw.recommendations
    : []
  )
    .filter(isObject)
    .map((r) => ({
      audio: normalizeAudio(r.audio),
      score: num(r.score) ?? 0,
      reasons: strings(r.reasons),
    }))
    .filter((r): r is AudioRecommendation => r.audio !== null);

// Report from POST /audio/migrate and /audio/release-cloudinary.
export type AudioMaintenanceReport = {
  dryRun: boolean;
  checked: number;
  copied: number;
  released: number;
  would: string[];
  problems: string[];
};

export const normalizeMaintenanceReport = (
  raw: unknown,
): AudioMaintenanceReport | null => {
  if (!isObject(raw)) return null;
  const list = (value: unknown) =>
    (Array.isArray(value) ? value : []).map((v) =>
      typeof v === "string"
        ? v
        : isObject(v)
          ? [str(v.title) || str(v.audioId), str(v.reason) || str(v.message)]
              .filter(Boolean)
              .join(": ")
          : "",
    );
  return {
    dryRun: raw.dryRun !== false,
    checked: num(raw.checked) ?? 0,
    copied: num(raw.copied) ?? 0,
    released: num(raw.released) ?? 0,
    would: list(raw.wouldCopy ?? raw.wouldRelease).filter(Boolean),
    problems: list(raw.failed ?? raw.kept).filter(Boolean),
  };
};

// --- Suggested publish times -------------------------------------------------

// Same defaults as the server (content settings social.publishTimes).
export const DEFAULT_PUBLISH_TIMES: Record<string, string> = {
  morning: "09:30",
  afternoon: "13:30",
  evening: "18:30",
};

// The next occurrence (India time) of each slot time at least `leadMinutes`
// from now, as datetime-local values for the schedule field.
export const nextPublishTimes = (
  now: Date,
  times: Record<string, string> = DEFAULT_PUBLISH_TIMES,
  leadMinutes = 5,
) => {
  const IST = 330 * 60000;
  const earliest = now.getTime() + leadMinutes * 60000;
  const today = new Date(now.getTime() + IST).toISOString().slice(0, 10);
  return Object.entries(times)
    .filter(([, hhmm]) => /^\d{2}:\d{2}$/.test(hhmm))
    .map(([slot, hhmm]) => {
      let day = today;
      let utc = Date.parse(`${day}T${hhmm}:00.000Z`) - IST;
      if (utc < earliest) {
        utc += 24 * 3600000;
        day = new Date(utc + IST).toISOString().slice(0, 10);
      }
      return {
        slot,
        label: `${SLOT_LABELS[slot] || slot} ${hhmm}${day === today ? "" : " tomorrow"}`,
        input: `${day}T${hhmm}`,
        at: utc,
      };
    })
    .sort((a, b) => a.at - b.at)
    .map(({ slot, label, input }) => ({ slot, label, input }));
};

// --- Campaign stages (Image Studio workspace) ---------------------------------

export type StageTone = "done" | "working" | "waiting" | "problem" | "none";
export type CampaignStage = { key: string; label: string; tone: StageTone };

// Each part of a campaign with its own status, in order: artwork, SEO,
// audio, render, approval, Reel, Story, cleanup. Image posts skip the Reel
// parts.
export const campaignStages = (post: SocialPost): CampaignStage[] => {
  const stages: CampaignStage[] = [];
  const reel = post.format === "reel" ? post.reel : null;
  stages.push(
    post.image?.imageUrl
      ? { key: "artwork", label: "Artwork ready", tone: "done" }
      : { key: "artwork", label: "No artwork", tone: "problem" },
  );
  const seo = post.seo;
  stages.push(
    !seo
      ? { key: "seo", label: "SEO not researched", tone: "none" }
      : seo.status === "ready"
        ? { key: "seo", label: "SEO ready", tone: "done" }
        : seo.status === "fallback"
          ? { key: "seo", label: "SEO: topic suggestions", tone: "done" }
          : seo.status === "failed"
            ? { key: "seo", label: "SEO failed (optional)", tone: "none" }
            : { key: "seo", label: "SEO researching…", tone: "working" },
  );
  if (reel) {
    stages.push(
      reel.config.audio
        ? {
            key: "audio",
            label: reel.audio?.missing ? "Audio removed" : "Audio selected",
            tone: reel.audio?.missing ? "problem" : "done",
          }
        : { key: "audio", label: "Audio needed", tone: "waiting" },
    );
    const status = reel.render.status;
    stages.push({
      key: "render",
      label:
        status === "ready"
          ? "Video ready"
          : status === "failed"
            ? "Render failed"
            : status === "waiting_audio"
              ? "Render waits for audio"
              : status === "rendering"
                ? "Rendering…"
                : "Render queued",
      tone:
        status === "ready"
          ? "done"
          : status === "failed"
            ? "problem"
            : status === "waiting_audio"
              ? "waiting"
              : "working",
    });
  }
  stages.push(
    post.status === "draft"
      ? { key: "approval", label: "Waiting for approval", tone: "waiting" }
      : post.status === "rejected"
        ? { key: "approval", label: "Rejected", tone: "problem" }
        : { key: "approval", label: "Approved", tone: "done" },
  );
  const schedule = post.publishSchedule?.state;
  const label = reel ? "Reel" : "Post";
  stages.push(
    post.status === "published"
      ? { key: "publish", label: `${label} published`, tone: "done" }
      : schedule === "scheduled"
        ? { key: "publish", label: `${label} scheduled`, tone: "waiting" }
        : schedule === "publishing" || post.status === "publishing"
          ? { key: "publish", label: `${label} publishing…`, tone: "working" }
          : schedule === "failed"
            ? { key: "publish", label: `${label} failed`, tone: "problem" }
            : { key: "publish", label: "Not scheduled", tone: "none" },
  );
  if (post.story && post.story.state !== "skipped")
    stages.push({
      key: "story",
      label: STORY_LABELS[post.story.state] || post.story.state,
      tone:
        post.story.state === "verified"
          ? "done"
          : post.story.state === "failed" || post.story.state === "uncertain"
            ? "problem"
            : "working",
    });
  if (post.cleanup && post.cleanup.state !== "not_eligible")
    stages.push({
      key: "cleanup",
      label:
        post.cleanup.state === "completed"
          ? "Media cleaned up"
          : post.cleanup.state === "failed"
            ? "Cleanup failed"
            : "Cleanup due",
      tone:
        post.cleanup.state === "completed"
          ? "done"
          : post.cleanup.state === "failed"
            ? "problem"
            : "waiting",
    });
  return stages;
};

// Done campaigns leave the active queue: rejected, or published with the
// Story finished (verified or not wanted). Cleanup is housekeeping and
// doesn't keep a campaign active.
export const campaignActive = (post: SocialPost) => {
  if (post.status === "rejected") return false;
  if (post.status !== "published") return true;
  const story = post.story?.state;
  return Boolean(story && story !== "verified" && story !== "skipped");
};

// --- Settings (Blog Automation → Settings → Social media) ---------------------

export type SocialSettings = {
  reels: {
    automatic: boolean;
    durationSec: number;
    audioFade: boolean;
    allowSilentPublish: boolean;
    /** V3 (absent on older servers): a silent Reel carries a silent AAC
     *  track ("aac", default) or no audio stream ("none"). */
    silentTrack?: "aac" | "none";
    /** V3: encoding profile for new renders (standard by default). */
    profile?: "standard" | "compatibility" | "fallback";
    publishStory: boolean;
    shareToFeed: boolean;
    /** Multi-slide educational Reels (absent on older servers). */
    slides?: ReelSlideSettings;
  };
  publishTimes: Record<string, string>;
  audio: { providerOrder: string[]; importHosts: string[] };
  cleanup: { enabled: boolean; dryRun: boolean; graceDays: number };
  seo: {
    enabled: boolean;
    maxHashtags: number;
    location: string;
    competitors: { name: string; username: string }[];
  };
  /** Threads cross-posting (absent on older servers). */
  threads?: { crossPost: boolean };
  /** Master switch for automatic publishing by trusted MCP clients
   *  (social:autopublish); absent on older servers. Off by default. */
  autoPublish?: { enabled: boolean };
  /** Creative system v2 (AQUAKARTBACKEND docs/SOCIAL_CREATIVE.md); absent on
   *  older servers. */
  creative?: {
    editorial: boolean;
    /** "cinematic" (V3: rounded photo card, text ≤ 15 %, 10 % watermark) or
     *  "editorial" (the earlier navy band); absent on older servers. */
    layout?: "cinematic" | "editorial";
    productReferences: boolean;
    visualCheck: boolean;
    maxImageTries: number;
  };
  /** Aureon Music for Reels (AQUAKARTBACKEND docs/SOCIAL_MUSIC.md); absent on
   *  older servers. */
  music?: MusicSettings;
};

export type MusicSettings = {
  /** "aureon": the direct Aureon Music API; "library": the older Audio Library. */
  provider: "aureon" | "library";
  autoSelect: boolean;
  silentFallback: boolean;
  /** Seconds one render waits for Aureon (60–600). */
  renderWaitSec: number;
  /** 0.1–2 */
  volume: number;
  brandTone: string;
};

export type ReelSlideSettings = {
  enabled: boolean;
  /** 2 or 3 slides. */
  count: number;
  /** Seconds per slide; null: 7 for 2 slides, 5.5 for 3. */
  slideSec: number | null;
  transition:
    "mask_reveal" | "wipe_up" | "crossfade" | "fade_navy" | "slide" | "cut";
  transitionSec: number;
  /** A value slide may get its own paid photo when Claude asks for one. */
  extraPictures: boolean;
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const HOST = /^(?=.{3,253}$)[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const USERNAME = /^$|^[A-Za-z0-9._]{1,30}$/;
const wholeIn = (value: number, min: number, max: number) =>
  Number.isInteger(value) && value >= min && value <= max;

// Mirrors the server's schema; keys are the server's field paths.
export const validateSocialSettings = (
  social: SocialSettings,
): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!wholeIn(social.reels.durationSec, 5, 90))
    errors["social.reels.durationSec"] = "Whole seconds, 5–90";
  for (const [slot, time] of Object.entries(social.publishTimes))
    if (!TIME.test(time))
      errors[`social.publishTimes.${slot}`] = "Use HH:MM (24-hour)";
  const order = social.audio.providerOrder;
  if (order.length < 1 || new Set(order).size !== order.length)
    errors["social.audio.providerOrder"] = "Pick each provider once";
  if (social.audio.importHosts.length > 20)
    errors["social.audio.importHosts"] = "At most 20 hosts";
  else if (social.audio.importHosts.some((h) => !HOST.test(h)))
    errors["social.audio.importHosts"] =
      "Host names only, like cdn.example.com (one per line)";
  if (!wholeIn(social.cleanup.graceDays, 1, 90))
    errors["social.cleanup.graceDays"] = "Whole days, 1–90";
  const slides = social.reels.slides;
  if (slides) {
    if (!wholeIn(slides.count, 2, 3))
      errors["social.reels.slides.count"] = "2 or 3 slides";
    if (
      slides.slideSec !== null &&
      !(slides.slideSec >= 3 && slides.slideSec <= 10)
    )
      errors["social.reels.slides.slideSec"] = "3–10 seconds, or automatic";
    if (!(slides.transitionSec >= 0.3 && slides.transitionSec <= 1.2))
      errors["social.reels.slides.transitionSec"] = "0.3–1.2 seconds";
  }
  if (social.creative && !wholeIn(social.creative.maxImageTries, 1, 3))
    errors["social.creative.maxImageTries"] = "1, 2 or 3 pictures";
  const music = social.music;
  if (music) {
    if (!wholeIn(music.renderWaitSec, 60, 600))
      errors["social.music.renderWaitSec"] = "Whole seconds, 60–600";
    if (!(music.volume >= 0.1 && music.volume <= 2))
      errors["social.music.volume"] = "0.1–2 (1 is unchanged)";
    if (music.brandTone.length > 200)
      errors["social.music.brandTone"] = "At most 200 characters";
  }
  if (!wholeIn(social.seo.maxHashtags, 3, 30))
    errors["social.seo.maxHashtags"] = "3–30";
  if (social.seo.location.trim().length > 60)
    errors["social.seo.location"] = "At most 60 characters";
  social.seo.competitors.forEach((c, i) => {
    if (!USERNAME.test(c.username.trim()))
      errors[`social.seo.competitors.${i}.username`] =
        "Instagram username only (no @ or link)";
  });
  return errors;
};
