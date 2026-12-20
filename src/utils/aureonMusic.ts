// Aureon Music in the CRM (backend AQUAKARTBACKEND docs/SOCIAL_MUSIC.md).
// The backend holds the Aureon key and proxies everything: the CRM sees
// track details, a signed preview link on our API and the connection state.
// Nothing here stores music on Aquakart.

type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);
const str = (value: unknown) =>
  typeof value === "string" && value ? value : null;
const num = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const strings = (value: unknown, max = 12) =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string").slice(0, max)
    : [];

export type AureonLicence = {
  name: string | null;
  url: string | null;
  attributionRequired: boolean;
  attributionText: string | null;
  /** Cleared for commercial use (Aquakart uses only these). */
  eligible: boolean;
  problems: string[];
};

export type AureonTrack = {
  trackId: string;
  title: string;
  artist: string | null;
  genre: string | null;
  moods: string[];
  categories: string[];
  tags: string[];
  instrumental: boolean | null;
  bpm: number | null;
  energy: number | null;
  durationSec: number | null;
  segments: { startSec: number; endSec: number; label: string | null }[];
  status: string | null;
  /** Ready and cleared for commercial use. */
  usable: boolean;
  licence: AureonLicence | null;
  usageCount: number | null;
  /** Signed link on our API (expires); null when the server sends none. */
  previewUrl: string | null;
};

export type AureonStatus = {
  configured: boolean;
  ok: boolean;
  /** OK, DEGRADED, NOT_CONFIGURED, AUTH, FORBIDDEN, UNAVAILABLE, TIMEOUT, … */
  code: string;
  message: string;
  baseUrl: string | null;
  cloudflareAccess: boolean;
  timeoutSec: number | null;
  health: string | null;
  trackCount: number | null;
  queue: Record<string, number>;
  workerAlive: boolean | null;
  aureonCode: string | null;
  httpStatus: number | null;
  checkedAt: string | null;
  /** Aureon picks music for new automatic Reels (set up + chosen in Settings). */
  active: boolean;
  settings: {
    provider: "aureon" | "library";
    autoSelect: boolean;
    silentFallback: boolean;
  } | null;
};

export type AureonCategory = { id: string; label: string; trackCount: number };

export type AureonTrackPage = {
  tracks: AureonTrack[];
  total: number;
  page: number;
  pageSize: number;
};

export type AureonRecommendation = {
  rank: number;
  score: number | null;
  reasons: string[];
  segment: { startSec: number; endSec: number; label: string | null } | null;
  track: AureonTrack;
};

/** The Aureon track a Reel uses (config.music on the server). */
export type ReelMusic = {
  provider: "aureon";
  selection: "automatic" | "manual";
  trackId: string | null;
  startSec: number | null;
  volume: number;
  fadeInSec: number;
  fadeOutSec: number;
  title: string | null;
  artist: string | null;
};

/** What happened to the music when the video was made (render.music). */
export type ReelMusicResult = {
  state: "mixed" | "silent";
  selection: "automatic" | "manual" | null;
  track: {
    trackId: string;
    title: string | null;
    artist: string | null;
    licence: Pick<
      AureonLicence,
      "name" | "url" | "attributionRequired" | "attributionText"
    > | null;
  } | null;
  startSec: number | null;
  reasons: string[];
  step: string | null;
  code: string | null;
  aureonCode: string | null;
  message: string | null;
  problems: string[];
  finishedAt: string | null;
};

const licenceOf = (raw: unknown): AureonLicence | null =>
  isObject(raw)
    ? {
        name: str(raw.name),
        url: str(raw.url),
        attributionRequired: raw.attributionRequired === true,
        attributionText: str(raw.attributionText),
        eligible: raw.eligible !== false,
        problems: strings(raw.problems, 5),
      }
    : null;

const segmentOf = (raw: unknown) =>
  isObject(raw) && num(raw.startSec) !== null && num(raw.endSec) !== null
    ? {
        startSec: num(raw.startSec)!,
        endSec: num(raw.endSec)!,
        label: str(raw.label),
      }
    : null;

export const normalizeAureonTrack = (raw: unknown): AureonTrack | null => {
  if (!isObject(raw) || !str(raw.trackId)) return null;
  return {
    trackId: str(raw.trackId)!,
    title: str(raw.title) || "(untitled)",
    artist: str(raw.artist),
    genre: str(raw.genre),
    moods: strings(raw.moods, 8),
    categories: strings(raw.categories, 8),
    tags: strings(raw.tags),
    instrumental:
      typeof raw.instrumental === "boolean" ? raw.instrumental : null,
    bpm: num(raw.bpm),
    energy: num(raw.energy),
    durationSec: num(raw.durationSec),
    segments: (Array.isArray(raw.segments) ? raw.segments : [])
      .map(segmentOf)
      .filter((s): s is NonNullable<typeof s> => s !== null),
    status: str(raw.status),
    usable: raw.usable === true,
    licence: licenceOf(raw.licence),
    usageCount: num(raw.usageCount),
    previewUrl: str(raw.previewUrl),
  };
};

export const normalizeAureonStatus = (raw: unknown): AureonStatus | null => {
  if (!isObject(raw) || !isObject(raw.aureon)) return null;
  const a = raw.aureon;
  const queue: Record<string, number> = {};
  if (isObject(a.queue))
    for (const [key, value] of Object.entries(a.queue))
      if (num(value) !== null) queue[key] = num(value)!;
  const settings = isObject(raw.settings) ? raw.settings : null;
  return {
    configured: a.configured === true,
    ok: a.ok === true,
    code: str(a.code) || (a.ok ? "OK" : "UNKNOWN"),
    message: str(a.message) || "",
    baseUrl: str(a.baseUrl),
    cloudflareAccess: a.cloudflareAccess === true,
    timeoutSec: num(a.timeoutSec),
    health: str(a.status),
    trackCount: num(a.trackCount),
    queue,
    workerAlive: isObject(a.worker)
      ? typeof a.worker.alive === "boolean"
        ? a.worker.alive
        : null
      : null,
    aureonCode: str(a.aureonCode),
    httpStatus: num(a.httpStatus),
    checkedAt: str(a.checkedAt),
    active: raw.active === true,
    settings: settings
      ? {
          provider: settings.provider === "library" ? "library" : "aureon",
          autoSelect: settings.autoSelect !== false,
          silentFallback: settings.silentFallback !== false,
        }
      : null,
  };
};

export const normalizeAureonCategories = (raw: unknown): AureonCategory[] =>
  (isObject(raw) && Array.isArray(raw.categories) ? raw.categories : [])
    .filter(isObject)
    .filter((c) => str(c.id))
    .map((c) => ({
      id: str(c.id)!,
      label: str(c.label) || str(c.id)!,
      trackCount: num(c.trackCount) ?? 0,
    }));

export const normalizeAureonTrackPage = (raw: unknown): AureonTrackPage => {
  const value = isObject(raw) ? raw : {};
  return {
    tracks: (Array.isArray(value.tracks) ? value.tracks : [])
      .map(normalizeAureonTrack)
      .filter((t): t is AureonTrack => t !== null),
    total: num(value.total) ?? 0,
    page: num(value.page) ?? 1,
    pageSize: num(value.pageSize) ?? 20,
  };
};

export const normalizeAureonRecommendations = (
  raw: unknown,
): AureonRecommendation[] =>
  (isObject(raw) && Array.isArray(raw.recommendations)
    ? raw.recommendations
    : []
  )
    .filter(isObject)
    .map((item, index) => {
      const track = normalizeAureonTrack(item.track);
      return track
        ? {
            rank: num(item.rank) ?? index + 1,
            score: num(item.score),
            reasons: strings(item.reasons, 5),
            segment: segmentOf(item.segment),
            track,
          }
        : null;
    })
    .filter((r): r is AureonRecommendation => r !== null);

export const normalizeReelMusic = (raw: unknown): ReelMusic | null => {
  if (!isObject(raw)) return null;
  const selection = raw.selection === "manual" ? "manual" : "automatic";
  const trackId = str(raw.trackId);
  if (selection === "manual" && !trackId) return null;
  return {
    provider: "aureon",
    selection,
    trackId,
    startSec: num(raw.startSec),
    volume: num(raw.volume) ?? 1,
    fadeInSec: num(raw.fadeInSec) ?? 0.5,
    fadeOutSec: num(raw.fadeOutSec) ?? 1,
    title: str(raw.title),
    artist: str(raw.artist),
  };
};

export const normalizeReelMusicResult = (
  raw: unknown,
): ReelMusicResult | null => {
  if (!isObject(raw) || (raw.state !== "mixed" && raw.state !== "silent"))
    return null;
  const track =
    isObject(raw.track) && str(raw.track.trackId) ? raw.track : null;
  const licence = track && isObject(track.licence) ? track.licence : null;
  return {
    state: raw.state,
    selection:
      raw.selection === "manual" || raw.selection === "automatic"
        ? raw.selection
        : null,
    track: track
      ? {
          trackId: str(track.trackId)!,
          title: str(track.title),
          artist: str(track.artist),
          licence: licence
            ? {
                name: str(licence.name),
                url: str(licence.url),
                attributionRequired: licence.attributionRequired === true,
                attributionText: str(licence.attributionText),
              }
            : null,
        }
      : null,
    startSec: num(raw.startSec),
    reasons: strings(raw.reasons, 5),
    step: str(raw.step),
    code: str(raw.code),
    aureonCode: str(raw.aureonCode),
    message: str(raw.message),
    problems: strings(raw.problems, 8),
    finishedAt: str(raw.finishedAt),
  };
};

/** A manual pick from Aureon, as the Reel config carries it. */
export const manualMusic = (
  track: AureonTrack,
  startSec: number | null = null,
): ReelMusic => ({
  provider: "aureon",
  selection: "manual",
  trackId: track.trackId,
  startSec:
    startSec ?? (track.segments.length ? track.segments[0].startSec : null),
  volume: 1,
  fadeInSec: 0.5,
  fadeOutSec: 1,
  title: track.title,
  artist: track.artist,
});

// Plain words for the codes the backend sends (client codes from
// src/social/audio/aureonMusic.js and the Reel music step).
export const AUREON_ERRORS: Record<string, string> = {
  NOT_CONFIGURED:
    "Aureon Music isn't set up: save its address and key under Blog Automation → Settings → Providers and keys.",
  AUTH: "Aureon Music turned the key down. Check the key under Providers and keys.",
  FORBIDDEN:
    "Aureon Music refused access. If it sits behind Cloudflare Access, check the Cloudflare service token.",
  NOT_FOUND: "That track isn't on Aureon Music any more.",
  RATE_LIMITED: "Aureon Music is busy (too many requests). Try again shortly.",
  UNAVAILABLE: "Aureon Music is unavailable right now.",
  TIMEOUT: "Aureon Music didn't answer in time.",
  NETWORK: "Aureon Music couldn't be reached.",
  BAD_RESPONSE: "Aureon Music sent an answer the server couldn't read.",
  INVALID: "Aureon Music refused the request.",
  DEGRADED: "Aureon Music answered but isn't fully working.",
  MUSIC_NO_TRACK: "No licensed track suited this post.",
  MUSIC_NOT_ELIGIBLE: "The chosen track isn't cleared for commercial use.",
  MUSIC_RENDER_FAILED: "Aureon couldn't add the music to the video.",
  MUSIC_TIMEOUT: "Adding the music took too long.",
  MUSIC_OUTPUT_INVALID:
    "The video with music failed Aquakart's checks, so the silent one was kept.",
  MUSIC_UNAVAILABLE:
    "Music wasn't available and silent Reels are switched off for this case; the video will be tried again.",
  AUREON_NOT_CONFIGURED:
    "Aureon Music isn't set up (or Settings use the Audio Library). Pick a track from the Audio Library instead.",
};

/** The code as the backend routes send it (AUREON_<code>) or bare. */
export const aureonErrorText = (
  code: string | null | undefined,
  fallback = "Aureon Music didn't work.",
) => {
  if (!code) return fallback;
  const bare = code.startsWith("AUREON_") ? code.slice(7) : code;
  return AUREON_ERRORS[code] || AUREON_ERRORS[bare] || fallback;
};

/** "Mixed: Calm Water — Artist" / "Silent: reason" for the Reel editor. */
export const musicResultLine = (
  result: ReelMusicResult | null,
): string | null => {
  if (!result) return null;
  if (result.state === "mixed") {
    const track = result.track;
    const name = track
      ? [track.title || "Untitled", track.artist].filter(Boolean).join(" — ")
      : "a licensed track";
    return `Music from Aureon: ${name}${
      result.startSec ? ` (from ${result.startSec.toFixed(1)} s)` : ""
    }`;
  }
  const reason =
    result.aureonCode === "host_not_allowed"
      ? "Aureon isn't allowed to fetch the video (its owner must allow res.cloudinary.com)."
      : aureonErrorText(result.code, result.message || "Music wasn't added.");
  return `Silent Reel: ${reason}`;
};

export const licenceLine = (licence: AureonLicence | null) => {
  if (!licence) return "Licence details not given";
  return [
    licence.name || "Licensed",
    licence.eligible ? "commercial use OK" : "not cleared for commercial use",
    licence.attributionRequired ? "credit required" : null,
  ]
    .filter(Boolean)
    .join(" · ");
};
