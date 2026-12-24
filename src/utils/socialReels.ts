// Instagram Reels, Audio Library and Publish now / Schedule for Social
// Posts (backend /v1/crm/social-posts, AQUAKARTBACKEND src/social): types,
// defensive normalisers, settings checks that mirror the server, and
// Asia/Kolkata time helpers (the server stores UTC).

import { normalizeReelSlides, type ReelSlidesInfo } from "./reelSlides";
import {
  normalizeReelMusic,
  normalizeReelMusicResult,
  type ReelMusic,
  type ReelMusicResult,
} from "./aureonMusic";

export const REEL_EFFECTS = [
  { id: "none", label: "Still (default)" },
  { id: "zoom_in", label: "Slow zoom in" },
  { id: "zoom_out", label: "Slow zoom out" },
] as const;
export const REEL_BACKGROUNDS = [
  { id: "blur", label: "Blurred picture" },
  { id: "dark", label: "Dark" },
  { id: "light", label: "Light" },
] as const;
export const AUDIO_CATEGORIES = [
  { id: "ambient", label: "Ambient" },
  { id: "premium", label: "Premium" },
  { id: "calm", label: "Calm" },
  { id: "energetic", label: "Energetic" },
  { id: "educational", label: "Educational" },
  { id: "promotional", label: "Promotional" },
  { id: "instrumental", label: "Instrumental" },
  { id: "voiceover", label: "Voice-over" },
  { id: "other", label: "Other" },
] as const;
// Older tracks may still carry these; shown, but not offered for new ones.
export const LEGACY_AUDIO_LABELS: Record<string, string> = {
  music: "Music",
  sound_effect: "Sound effect",
};
export const audioCategoryLabel = (id: string) =>
  AUDIO_CATEGORIES.find((c) => c.id === id)?.label ||
  LEGACY_AUDIO_LABELS[id] ||
  id;
// The segment Instagram Reels and Stories use.
export const SEGMENT_SECONDS = 10;
export const AUDIO_ACCEPT =
  ".mp3,.wav,.aac,.m4a,audio/mpeg,audio/wav,audio/x-wav,audio/aac,audio/mp4,audio/x-m4a";
export const MIN_DURATION = 5;
export const MAX_DURATION = 90;
export const DEFAULT_DURATION = 10;
export const MAX_VOLUME = 2;
export const MAX_FADE = 10;

// How a Reel gets its sound (backend reel.audioMode, V3 M1).
//   automatic - a suitable licensed track when one fits, else a silent Reel
//   manual    - the track picked (or uploaded) here
//   none      - an intentional silent Reel
export const AUDIO_MODES = [
  {
    id: "automatic",
    label: "Automatic (default)",
    hint: "Uses a suitable licensed track when one fits; otherwise the Reel is made without audio.",
  },
  {
    id: "manual",
    label: "Choose a track",
    hint: "Pick or upload a track in the Audio Library.",
  },
  {
    id: "none",
    label: "No audio",
    hint: "An intentional silent Reel.",
  },
] as const;
export type AudioMode = (typeof AUDIO_MODES)[number]["id"];
export const audioModeOf = (value: unknown): AudioMode | null =>
  AUDIO_MODES.some((m) => m.id === value) ? (value as AudioMode) : null;

// Encoding profiles (backend ENCODING_PROFILES).
export const ENCODING_PROFILES = [
  { id: "standard", label: "Standard (1080×1920, best quality)" },
  { id: "compatibility", label: "Compatibility (1080×1920, lower bitrate)" },
  { id: "fallback", label: "Fallback (720×1280, smallest)" },
] as const;
export const profileLabel = (id: string | null) =>
  ENCODING_PROFILES.find((p) => p.id === id)?.label || id || "";

// An error as the server shows it: our code and message plus, when it came
// from Instagram (Meta), the sanitized details. Never holds a token.
export type MetaErrorView = {
  code: string;
  message: string;
  at: string | null;
  retryable: boolean | null;
  step: string | null;
  httpStatus: number | null;
  graphCode: number | null;
  graphSubcode: number | null;
  graphType: string | null;
  fbtraceId: string | null;
  userMessage: string | null;
  containerStatus: string | null;
  metaErrorCode: string | null;
};

export type ReelEffect = (typeof REEL_EFFECTS)[number]["id"];
export type ReelBackground = (typeof REEL_BACKGROUNDS)[number]["id"];

export type ReelAudioClip = {
  audioId: string;
  startSec: number;
  endSec: number;
  volume: number;
  loop: boolean;
  fadeInSec: number;
  fadeOutSec: number;
};

export type ReelConfig = {
  durationSec: number;
  effect: ReelEffect;
  background: ReelBackground;
  fadeVideo: boolean;
  audio: ReelAudioClip | null;
  /** Aureon Music track (absent on older servers; never with `audio`). */
  music?: ReelMusic | null;
};

export type SocialAudio = {
  audioId: string;
  title: string;
  category: string;
  artist: string;
  licence: string;
  notes: string;
  tags: string[];
  url: string;
  playbackUrl: string;
  provider: "aureon" | "cloudinary" | null;
  storage: { aureon: boolean; cloudinary: boolean };
  source: string;
  usageCount: number;
  lastUsedAt: string | null;
  format: string | null;
  bytes: number | null;
  durationSec: number | null;
  sampleRate: number | null;
  channels: number | null;
  createdAt: string | null;
  missing?: boolean;
};

export type ReelVideo = {
  url: string;
  bytes: number | null;
  durationSec: number | null;
  width: number | null;
  height: number | null;
  fps: number | null;
  videoCodec: string | null;
  audioCodec: string | null;
  audioSampleRate: number | null;
  audioMaxDb: number | null;
  /** V3: encoding details (null on older servers). */
  profile: string | null;
  videoProfile: string | null;
  videoLevel: number | null;
  videoBitRate: number | null;
  maxKeyframeGapSec: number | null;
  audioProfile: string | null;
  audioChannels: number | null;
  audioBitRate: number | null;
  /** false for a video-only MP4 (no audio stream). */
  hasAudio: boolean;
  renderedAt: string | null;
};

export type RenderValidation = {
  profile: string | null;
  ok: boolean;
  problems: string[];
  checkedAt: string | null;
};

export type RenderStatus =
  "waiting_audio" | "queued" | "rendering" | "ready" | "failed";
const RENDER_STATUSES = [
  "waiting_audio",
  "queued",
  "rendering",
  "ready",
  "failed",
];

/** A finished video sent in through MCP (e.g. by Claude Code). The server
 * checked it and added the real logo + aquakart.co.in; it is never rendered
 * again, so Reel settings and Generate video don't apply. */
export type ExternalReel = {
  uploadId: string | null;
  sourceSha256: string;
  category: string | null;
  language: string | null;
  /** The MCP client that sent it (e.g. "Claude Code"). */
  client: string | null;
  importedAt: string | null;
  /** Set when the video was replaced (the approval was removed then). */
  replacedAt: string | null;
  /** copy (kept as sent) | transcode (re-encoded) | none (silent). */
  audio: "copy" | "transcode" | "none" | null;
  /** A branded version (server logo + aquakart.co.in) was made. */
  brandingApplied: boolean;
  /** The client said its video already carries the Aquakart logo. */
  preBranded: boolean;
  /** The server's logo overlay: on the video in use (= preview = what is
   * published); available when both versions exist so it can be switched. */
  overlay: {
    enabled: boolean;
    available: boolean;
    error: {
      variant: string | null;
      code: string;
      message: string | null;
    } | null;
  };
  /** The video in use is the uploaded file itself, unchanged. */
  keptAsUploaded: boolean;
  /** The stored versions (null when not made / older imports). The
   *  original is always kept; publishable false = stored only. */
  variants: {
    original: ExternalVariant | null;
    plain: ExternalVariant | null;
    branded: ExternalVariant | null;
  };
};

export type ExternalVariant = {
  url: string;
  bytes: number | null;
  width: number | null;
  height: number | null;
  durationSec: number | null;
  hasAudio: boolean;
  publishable: boolean;
};

const variantOf = (raw: unknown): ExternalVariant | null => {
  if (!isObject(raw) || !str(raw.url)) return null;
  const n = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v) ? v : null;
  return {
    url: str(raw.url)!,
    bytes: n(raw.bytes),
    width: n(raw.width),
    height: n(raw.height),
    durationSec: n(raw.durationSec),
    hasAudio: raw.hasAudio === true,
    publishable: raw.publishable !== false,
  };
};

const EXTERNAL_AUDIO = ["copy", "transcode", "none"] as const;

export const normalizeExternalReel = (raw: unknown): ExternalReel | null => {
  if (!isObject(raw) || !str(raw.sourceSha256)) return null;
  const audio = str(raw.audio);
  return {
    uploadId: str(raw.uploadId),
    sourceSha256: str(raw.sourceSha256)!,
    category: str(raw.category),
    language: str(raw.language),
    client: str(raw.client),
    importedAt: str(raw.importedAt),
    replacedAt: str(raw.replacedAt),
    audio: (EXTERNAL_AUDIO as readonly string[]).includes(audio || "")
      ? (audio as ExternalReel["audio"])
      : null,
    brandingApplied:
      isObject(raw.branding) && Boolean(str(raw.branding.appliedAt)),
    preBranded: raw.preBranded === true,
    overlay: (() => {
      const overlay = isObject(raw.overlay) ? raw.overlay : {};
      const error = isObject(overlay.error) ? overlay.error : null;
      return {
        // Imports from before the switch: branded, not switchable.
        enabled: overlay.enabled !== false,
        available: overlay.available === true,
        error:
          error && str(error.code)
            ? {
                variant: str(error.variant),
                code: str(error.code)!,
                message: str(error.message),
              }
            : null,
      };
    })(),
    keptAsUploaded:
      isObject(raw.variants) && raw.variants.keptAsUploaded === true,
    variants: {
      original: variantOf(
        isObject(raw.variants) ? raw.variants.original : null,
      ),
      plain: variantOf(isObject(raw.variants) ? raw.variants.plain : null),
      branded: variantOf(isObject(raw.variants) ? raw.variants.branded : null),
    },
  };
};

export const EXTERNAL_AUDIO_LABELS: Record<string, string> = {
  copy: "audio kept as sent",
  transcode: "audio converted to AAC 48 kHz",
  none: "silent",
};

export type SocialReel = {
  config: ReelConfig;
  configHash: string | null;
  autoAudio: boolean;
  /** null on older servers. */
  audioMode: AudioMode | null;
  /** Why an automatic Reel has no audio (no licensed track fitted). */
  audioNote: string | null;
  /** The Reel also shows in the profile grid. */
  shareToFeed: boolean;
  audioPick: { reasons: string[]; pickedAt: string | null } | null;
  audio: SocialAudio | null;
  render: {
    status: RenderStatus | null;
    attempts: number;
    profile: string | null;
    queuedAt: string | null;
    /** A retry waits until then (backoff after a failed try). */
    nextAttemptAt: string | null;
    finishedAt: string | null;
    error: MetaErrorView | null;
    validation: RenderValidation | null;
    /** Aureon Music: mixed in, or why the Reel stayed silent. */
    music: ReelMusicResult | null;
  };
  video: ReelVideo | null;
  /** null unless the video was imported (never rendered here). */
  external: ExternalReel | null;
  ready: boolean;
  /** Multi-slide Reels (older servers: single, none available). */
  slides: ReelSlidesInfo;
};

export type ScheduleState =
  "scheduled" | "publishing" | "published" | "failed" | "cancelled";

export type PublishSchedule = {
  state: ScheduleState | string;
  mode: "now" | "later" | null;
  at: string | null;
  attempts: number;
  nextAttemptAt: string | null;
  finishedAt: string | null;
  lastError: MetaErrorView | null;
  note: string | null;
  /** Planned by automatic publishing (an MCP client), not by a person. */
  auto: boolean;
  client: string | null;
};

export type PublishBlocker = { code: string; message: string };

type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);
const str = (value: unknown) =>
  typeof value === "string" && value ? value : null;
const num = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

export const DEFAULT_REEL_CONFIG: ReelConfig = {
  durationSec: DEFAULT_DURATION,
  effect: "none",
  background: "blur",
  fadeVideo: false,
  audio: null,
  music: null,
};

const effectOf = (value: unknown): ReelEffect =>
  REEL_EFFECTS.some((e) => e.id === value) ? (value as ReelEffect) : "none";
const backgroundOf = (value: unknown): ReelBackground =>
  REEL_BACKGROUNDS.some((b) => b.id === value)
    ? (value as ReelBackground)
    : "blur";

const clipOf = (raw: unknown): ReelAudioClip | null => {
  if (!isObject(raw) || !str(raw.audioId)) return null;
  return {
    audioId: str(raw.audioId)!,
    startSec: num(raw.startSec) ?? 0,
    endSec: num(raw.endSec) ?? 0,
    volume: num(raw.volume) ?? 1,
    loop: raw.loop === true,
    fadeInSec: num(raw.fadeInSec) ?? 0,
    fadeOutSec: num(raw.fadeOutSec) ?? 0,
  };
};

export const normalizeReelConfig = (raw: unknown): ReelConfig => {
  const value = isObject(raw) ? raw : {};
  return {
    durationSec: num(value.durationSec) ?? DEFAULT_DURATION,
    effect: effectOf(value.effect),
    background: backgroundOf(value.background),
    fadeVideo: value.fadeVideo === true,
    audio: clipOf(value.audio),
    music: clipOf(value.audio) ? null : normalizeReelMusic(value.music),
  };
};

export const normalizeAudio = (raw: unknown): SocialAudio | null => {
  if (!isObject(raw) || !str(raw.audioId)) return null;
  return {
    audioId: str(raw.audioId)!,
    title: str(raw.title) || "(untitled)",
    category: str(raw.category) || "other",
    artist: typeof raw.artist === "string" ? raw.artist : "",
    licence: typeof raw.licence === "string" ? raw.licence : "",
    notes: typeof raw.notes === "string" ? raw.notes : "",
    tags: Array.isArray(raw.tags)
      ? raw.tags.filter((t): t is string => typeof t === "string")
      : [],
    url: str(raw.url) || "",
    playbackUrl: str(raw.playbackUrl) || str(raw.url) || "",
    provider:
      raw.provider === "aureon" || raw.provider === "cloudinary"
        ? raw.provider
        : null,
    storage: {
      aureon: isObject(raw.storage) && raw.storage.aureon === true,
      cloudinary: isObject(raw.storage)
        ? raw.storage.cloudinary === true
        : Boolean(str(raw.url)),
    },
    source: str(raw.source) || "upload",
    usageCount: num(raw.usageCount) ?? 0,
    lastUsedAt: str(raw.lastUsedAt),
    format: str(raw.format),
    bytes: num(raw.bytes),
    durationSec: num(raw.durationSec),
    sampleRate: num(raw.sampleRate),
    channels: num(raw.channels),
    createdAt: str(raw.createdAt),
    ...(raw.missing === true ? { missing: true } : {}),
  };
};

export const normalizeErrorView = (raw: unknown): MetaErrorView | null =>
  isObject(raw) && str(raw.code)
    ? {
        code: str(raw.code)!,
        message: str(raw.message) || "",
        at: str(raw.at),
        retryable: typeof raw.retryable === "boolean" ? raw.retryable : null,
        step: str(raw.step),
        httpStatus: num(raw.httpStatus),
        graphCode: num(raw.graphCode),
        graphSubcode: num(raw.graphSubcode),
        graphType: str(raw.graphType),
        fbtraceId: str(raw.fbtraceId),
        userMessage: str(raw.userMessage),
        containerStatus: str(raw.containerStatus),
        metaErrorCode: str(raw.metaErrorCode),
      }
    : null;
const errorOf = normalizeErrorView;

// The technical lines staff (or Meta support) need: step, HTTP status,
// Graph code/subcode, container status, trace id. Empty when none.
export const metaDetails = (error: MetaErrorView | null): string[] => {
  if (!error) return [];
  return [
    error.step ? `Step: ${error.step}` : null,
    error.httpStatus !== null ? `HTTP ${error.httpStatus}` : null,
    error.graphCode !== null
      ? `Meta code ${error.graphCode}${error.graphSubcode !== null ? ` / subcode ${error.graphSubcode}` : ""}`
      : null,
    error.graphType ? `Type: ${error.graphType}` : null,
    error.containerStatus
      ? `Container: ${error.containerStatus}${error.metaErrorCode ? ` (${error.metaErrorCode})` : ""}`
      : null,
    error.fbtraceId ? `Trace id: ${error.fbtraceId}` : null,
  ].filter((line): line is string => line !== null);
};

export const normalizeReel = (raw: unknown): SocialReel | null => {
  if (!isObject(raw)) return null;
  const render = isObject(raw.render) ? raw.render : {};
  const video = isObject(raw.video) ? raw.video : null;
  const status = str(render.status);
  return {
    config: normalizeReelConfig(raw.config),
    configHash: str(raw.configHash),
    autoAudio: raw.autoAudio === true,
    audioMode: audioModeOf(raw.audioMode),
    audioNote: str(raw.audioNote),
    shareToFeed: raw.shareToFeed !== false,
    audioPick: isObject(raw.audioPick)
      ? {
          reasons: Array.isArray(raw.audioPick.reasons)
            ? raw.audioPick.reasons.filter(
                (r): r is string => typeof r === "string",
              )
            : [],
          pickedAt: str(raw.audioPick.pickedAt),
        }
      : null,
    audio: normalizeAudio(raw.audio),
    render: {
      status: (RENDER_STATUSES.includes(status || "")
        ? status
        : null) as RenderStatus | null,
      attempts: num(render.attempts) ?? 0,
      profile: str(render.profile),
      queuedAt: str(render.queuedAt),
      nextAttemptAt: str(render.nextAttemptAt),
      finishedAt: str(render.finishedAt),
      error: errorOf(render.error),
      validation: isObject(render.validation)
        ? {
            profile: str(render.validation.profile),
            ok: render.validation.ok === true,
            problems: Array.isArray(render.validation.problems)
              ? render.validation.problems.filter(
                  (p): p is string => typeof p === "string",
                )
              : [],
            checkedAt: str(render.validation.checkedAt),
          }
        : null,
      music: normalizeReelMusicResult(render.music),
    },
    video:
      video && str(video.url)
        ? {
            url: str(video.url)!,
            bytes: num(video.bytes),
            durationSec: num(video.durationSec),
            width: num(video.width),
            height: num(video.height),
            fps: num(video.fps),
            videoCodec: str(video.videoCodec),
            audioCodec: str(video.audioCodec),
            audioSampleRate: num(video.audioSampleRate),
            audioMaxDb: num(video.audioMaxDb),
            profile: str(video.profile),
            videoProfile: str(video.videoProfile),
            videoLevel: num(video.videoLevel),
            videoBitRate: num(video.videoBitRate),
            maxKeyframeGapSec: num(video.maxKeyframeGapSec),
            audioProfile: str(video.audioProfile),
            audioChannels: num(video.audioChannels),
            audioBitRate: num(video.audioBitRate),
            hasAudio:
              typeof video.hasAudio === "boolean"
                ? video.hasAudio
                : Boolean(str(video.audioCodec)),
            renderedAt: str(video.renderedAt),
          }
        : null,
    external: normalizeExternalReel(raw.external),
    ready: raw.ready === true,
    slides: normalizeReelSlides(raw),
  };
};

export const normalizeSchedule = (raw: unknown): PublishSchedule | null => {
  if (!isObject(raw) || !str(raw.state)) return null;
  const mode = str(raw.mode);
  return {
    state: str(raw.state)!,
    mode: mode === "now" || mode === "later" ? mode : null,
    at: str(raw.at),
    attempts: num(raw.attempts) ?? 0,
    nextAttemptAt: str(raw.nextAttemptAt),
    finishedAt: str(raw.finishedAt),
    lastError: errorOf(raw.lastError),
    note: str(raw.note),
    auto: raw.auto === true,
    client: str(raw.client),
  };
};

export const normalizeBlockers = (raw: unknown): PublishBlocker[] | null =>
  Array.isArray(raw)
    ? raw
        .filter(isObject)
        .map((b) => ({
          code: str(b.code) || "",
          message: str(b.message) || "",
        }))
        .filter((b) => b.message)
    : null;

export const normalizeAudioList = (raw: unknown) => {
  const value = isObject(raw) ? raw : {};
  return {
    audio: (Array.isArray(value.audio) ? value.audio : [])
      .map(normalizeAudio)
      .filter((a): a is SocialAudio => a !== null),
    maxBytes: num(value.maxBytes) ?? 25 * 1024 * 1024,
  };
};

// Upload signature from POST /social-posts/audio/uploads.
export type AudioUploadTicket = {
  publicId: string;
  uploadUrl: string;
  fields: Record<string, string>;
  maxBytes: number;
};
export const normalizeUploadTicket = (
  raw: unknown,
): AudioUploadTicket | null => {
  if (!isObject(raw) || !str(raw.publicId) || !str(raw.uploadUrl)) return null;
  const fields = isObject(raw.fields) ? raw.fields : {};
  const url = str(raw.uploadUrl)!;
  if (!/^https:\/\/api\.cloudinary\.com\//.test(url)) return null;
  return {
    publicId: str(raw.publicId)!,
    uploadUrl: url,
    fields: Object.fromEntries(
      Object.entries(fields)
        .filter(([, v]) => typeof v === "string" || typeof v === "number")
        .map(([k, v]) => [k, String(v)]),
    ),
    maxBytes: num(raw.maxBytes) ?? 25 * 1024 * 1024,
  };
};

const round2 = (value: number) => Math.round(value * 100) / 100;

// A clip for a newly picked audio: a segment as long as the video. Long
// tracks skip the first 10% (usually a quiet intro, same as the server);
// tracks shorter than the video repeat. Short fades in and out.
export const defaultClip = (
  audio: SocialAudio,
  durationSec: number,
): ReelAudioClip => {
  const length = audio.durationSec ?? durationSec;
  if (length < durationSec)
    return {
      audioId: audio.audioId,
      startSec: 0,
      endSec: round2(length),
      volume: 1,
      loop: true,
      fadeInSec: 0,
      fadeOutSec: 1,
    };
  const skip = length >= 30 ? round2(length * 0.1) : 0;
  const start = Math.min(skip, round2(length - durationSec));
  return {
    audioId: audio.audioId,
    startSec: start,
    endSec: round2(start + durationSec),
    volume: 1,
    loop: false,
    fadeInSec: 0.5,
    fadeOutSec: 1,
  };
};

// Mirrors the server's checks so mistakes show before saving. Field keys
// match the server's details.field.
export const checkReelConfig = (
  config: ReelConfig,
  audio: SocialAudio | null,
): Record<string, string> => {
  const problems: Record<string, string> = {};
  if (
    !Number.isFinite(config.durationSec) ||
    config.durationSec < MIN_DURATION ||
    config.durationSec > MAX_DURATION
  )
    problems.durationSec = `Between ${MIN_DURATION} and ${MAX_DURATION} seconds`;
  const clip = config.audio;
  if (clip) {
    const length = audio?.durationSec ?? 0;
    if (!audio || audio.missing)
      problems["audio.audioId"] = "Pick audio from the library";
    if (clip.startSec < 0 || (length && clip.startSec > length - 0.5))
      problems["audio.startSec"] = "Start is outside the audio";
    if (length && clip.endSec > length + 0.01)
      problems["audio.endSec"] = "End is after the audio ends";
    if (clip.endSec - clip.startSec < 0.5)
      problems["audio.endSec"] = "Select at least half a second";
    if (clip.volume < 0 || clip.volume > MAX_VOLUME)
      problems["audio.volume"] = `Volume 0–${MAX_VOLUME * 100}%`;
    if (clip.fadeInSec < 0 || clip.fadeInSec > MAX_FADE)
      problems["audio.fadeInSec"] = `0–${MAX_FADE} seconds`;
    if (clip.fadeOutSec < 0 || clip.fadeOutSec > MAX_FADE)
      problems["audio.fadeOutSec"] = `0–${MAX_FADE} seconds`;
  }
  return problems;
};

// Same comparison the server makes: does the saved video match the form?
export const sameReelConfig = (a: ReelConfig, b: ReelConfig) =>
  JSON.stringify(normalizeReelConfig(a)) ===
  JSON.stringify(normalizeReelConfig(b));

// --- time (display in Asia/Kolkata, store UTC) ---------------------------------

const IST_OFFSET_MINUTES = 330;

// "2026-12-10T18:30" typed as Kolkata time → UTC ISO string.
export const istInputToIso = (value: string): string | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [, y, mo, d, h, mi] = match.map(Number);
  const utc = Date.UTC(y, mo - 1, d, h, mi) - IST_OFFSET_MINUTES * 60000;
  return new Date(utc).toISOString();
};

// UTC ISO → "YYYY-MM-DDTHH:mm" in Kolkata time, for <input type=datetime-local>.
export const isoToIstInput = (iso: string | null | Date): string => {
  if (!iso) return "";
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "";
  const shifted = new Date(time + IST_OFFSET_MINUTES * 60000);
  return shifted.toISOString().slice(0, 16);
};

export const istLabel = (iso: string | null) =>
  iso
    ? `${new Date(iso).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })} IST`
    : "";

export const clockTime = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

export const megabytes = (bytes: number | null) =>
  bytes ? `${(bytes / 1048576).toFixed(bytes < 10485760 ? 1 : 0)} MB` : "";

export const SCHEDULE_LABELS: Record<string, string> = {
  scheduled: "Scheduled",
  publishing: "Publishing…",
  published: "Published",
  failed: "Publishing failed",
  cancelled: "Schedule cancelled",
};

export const RENDER_LABELS: Record<string, string> = {
  waiting_audio: "Waiting for audio",
  queued: "Waiting to render",
  rendering: "Rendering the video…",
  ready: "Video ready",
  failed: "Render failed",
};

export const REEL_ERRORS: Record<string, string> = {
  AUDIO_NOT_FOUND: "That audio is no longer in the library.",
  AUDIO_UPLOAD_NOT_FOUND:
    "The upload didn't reach storage. Choose the file again.",
  LICENCE_REQUIRED: "Confirm the audio is licensed for Aquakart's Instagram.",
  AUDIO_INVALID: "That file isn't usable audio.",
  AUDIO_TOO_LARGE: "The file is too large (max 25 MB).",
  AUDIO_IN_USE: "Remove this audio from the listed posts first.",
  REEL_NOT_READY: "The video isn't rendered and checked yet.",
  REEL_NOT_CONFIGURED: "This post isn't a Reel.",
  RENDER_NOT_FAILED: "Only a failed video can be rendered again.",
  NOT_SCHEDULED: "This post isn't scheduled.",
  ALREADY_PUBLISHED: "This post is already published.",
  STORAGE_NOT_CONFIGURED: "Media storage isn't set up on the server.",
  PLATFORM_NOT_SUPPORTED: "Reels are for Instagram posts.",
  VALIDATION_FAILED: "Check the highlighted settings.",
  AUDIO_REQUIRED:
    "This Reel needs audio. Upload a track or pick one from the library.",
  AUDIO_UNAVAILABLE: "The selected audio can't be read from storage.",
  AUREON_UNAVAILABLE: "The permanent audio storage isn't available.",
  IMPORT_HOST_NOT_ALLOWED:
    "That site isn't on the trusted import list (Blog Automation → Settings).",
  AUDIO_STORAGE_UNAVAILABLE:
    "No audio storage accepted the file. Check Audio storage health.",
  STORY_NOT_RETRYABLE: "Only a failed or uncertain Story can be retried.",
  RENDER_INVALID: "The rendered video failed its checks.",
  SILENT_REELS_OFF:
    "Silent Reels are switched off in Blog Automation → Settings. Choose a track or use Automatic.",
  RENDER_INTERRUPTED:
    "The server restarted while the video was being made. Render it again.",
  RENDER_FAILED: "The video couldn't be made.",
};

// The audio mode a Reel was saved with. Older servers send no audioMode:
// autoAudio → automatic, a track → manual, otherwise none. A post that is
// not a Reel yet starts on automatic.
export const savedAudioMode = (reel: SocialReel | null): AudioMode => {
  if (!reel) return "automatic";
  if (reel.audioMode) return reel.audioMode;
  if (reel.autoAudio) return "automatic";
  return reel.config.audio ? "manual" : "none";
};

// The toast after "Generate video", from the Reel the server returned. It
// says what really happened: rendering, waiting for audio, or reused.
export const reelSaveMessage = (
  reel: SocialReel | null,
  { reapprove = false }: { reapprove?: boolean } = {},
): [string, "success" | "info"] => {
  const again = reapprove ? " Approve it again when it's ready." : "";
  if (!reel) return ["Saved.", "success"];
  const status = reel.render.status;
  if (status === "waiting_audio")
    return [
      "Saved. No licensed track fits and silent Reels are switched off, so the Reel waits for audio.",
      "info",
    ];
  const picked =
    reel.audioMode === "automatic" && reel.audio
      ? `Picked "${reel.audio.title}". `
      : reel.audioMode === "automatic" && !reel.config.audio
        ? "No licensed track fits; the Reel is made without audio. "
        : "";
  if (status === "ready")
    return [`Saved. ${picked}The video is ready.${again}`, "success"];
  if (status === "failed")
    return [
      "Saved, but the video couldn't be made. See the reason below.",
      "info",
    ];
  return [`Saved. ${picked}The video is rendering.${again}`, "success"];
};
