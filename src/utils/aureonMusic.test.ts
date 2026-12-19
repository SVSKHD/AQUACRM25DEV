import { describe, expect, it, vi } from "vitest";
import {
  aureonErrorText,
  licenceLine,
  manualMusic,
  musicResultLine,
  normalizeAureonRecommendations,
  normalizeAureonStatus,
  normalizeAureonTrackPage,
  normalizeReelMusicResult,
} from "./aureonMusic";
import { normalizeReel, normalizeReelConfig } from "./socialReels";
import { visibleProviders, type SecretStatus } from "./contentAutomation";
import { validateSocialSettings, type SocialSettings } from "./socialV2";
import { createSocialPostsService } from "../services/socialPostsService";

// Shapes as AQUAKARTBACKEND src/controllers/crm/aureonMusic.js sends them.
// Mocked transport only: nothing reaches the backend or Aureon.
const TRACK = {
  trackId: "trk_calm01",
  title: "Calm Water",
  artist: "Studio A",
  genre: "ambient",
  moods: ["calm", "clean"],
  categories: ["corporate"],
  tags: ["water"],
  instrumental: true,
  bpm: 92,
  energy: 0.3,
  durationSec: 64.5,
  segments: [{ startSec: 12.5, endSec: 27.5, label: "hook" }],
  status: "ready",
  usable: true,
  licence: {
    name: "Aureon Commercial",
    url: null,
    attributionRequired: false,
    attributionText: null,
    eligible: true,
    problems: [],
  },
  usageCount: 3,
  previewUrl:
    "https://api.aquakart.co.in/v1/social/audio/aureon/trk_calm01/preview?exp=1&sig=x",
};

describe("Aureon normalisers", () => {
  it("reads a track page and drops broken entries", () => {
    const page = normalizeAureonTrackPage({
      tracks: [TRACK, { title: "no id" }],
      total: 41,
      page: 2,
      pageSize: 20,
    });
    expect(page.total).toBe(41);
    expect(page.tracks).toHaveLength(1);
    expect(page.tracks[0].segments[0].startSec).toBe(12.5);
    expect(page.tracks[0].usable).toBe(true);
  });

  it("reads the connection status and settings", () => {
    const status = normalizeAureonStatus({
      aureon: {
        configured: true,
        ok: false,
        code: "AUTH",
        message: "Aureon Music turned the API key down",
        baseUrl: "https://music.example.com",
        cloudflareAccess: true,
        status: null,
        trackCount: null,
        queue: { queued: 2, running: "x" },
        httpStatus: 401,
      },
      settings: { provider: "aureon", autoSelect: true, silentFallback: true },
      active: true,
    });
    expect(status?.code).toBe("AUTH");
    expect(status?.queue).toEqual({ queued: 2 });
    expect(status?.cloudflareAccess).toBe(true);
    expect(status?.active).toBe(true);
    expect(normalizeAureonStatus({ nope: 1 })).toBeNull();
  });

  it("reads recommendations with their best part", () => {
    const list = normalizeAureonRecommendations({
      recommendations: [
        {
          rank: 1,
          score: 0.9,
          reasons: ["mood calm"],
          segment: { startSec: 12.5, endSec: 27.5, label: "hook" },
          track: TRACK,
        },
        { rank: 2, track: { title: "broken" } },
      ],
    });
    expect(list).toHaveLength(1);
    expect(list[0].segment?.startSec).toBe(12.5);
  });
});

describe("Reel music", () => {
  it("a manual pick starts at the track's best part unless told otherwise", () => {
    const [track] = normalizeAureonTrackPage({ tracks: [TRACK] }).tracks;
    expect(manualMusic(track)).toMatchObject({
      selection: "manual",
      trackId: "trk_calm01",
      startSec: 12.5,
      volume: 1,
      title: "Calm Water",
    });
    expect(manualMusic(track, 3).startSec).toBe(3);
  });

  it("config.music is kept, but never together with a library clip", () => {
    const music = {
      provider: "aureon",
      selection: "manual",
      trackId: "trk_calm01",
      startSec: 12.5,
      volume: 1,
      fadeInSec: 0.5,
      fadeOutSec: 1,
      title: "Calm Water",
      artist: "Studio A",
    };
    expect(normalizeReelConfig({ music }).music?.trackId).toBe("trk_calm01");
    expect(
      normalizeReelConfig({
        music,
        audio: { audioId: "aud_1", startSec: 0, endSec: 10 },
      }).music,
    ).toBeNull();
    // A manual pick without a track is not a pick.
    expect(
      normalizeReelConfig({ music: { selection: "manual" } }).music,
    ).toBeNull();
    // Older servers send no music at all.
    expect(normalizeReelConfig({}).music).toBeNull();
  });

  it("explains mixed and silent results", () => {
    const mixed = normalizeReel({
      config: {},
      render: {
        status: "ready",
        music: {
          state: "mixed",
          selection: "automatic",
          track: { trackId: "trk_calm01", title: "Calm Water", artist: "A" },
          startSec: 12.5,
        },
      },
    })?.render.music;
    expect(musicResultLine(mixed ?? null)).toBe(
      "Music from Aureon: Calm Water — A (from 12.5 s)",
    );
    const silent = normalizeReelMusicResult({
      state: "silent",
      step: "render",
      code: "MUSIC_RENDER_FAILED",
      aureonCode: "host_not_allowed",
    });
    expect(musicResultLine(silent)).toBe(
      "Silent Reel: Aureon isn't allowed to fetch the video (its owner must allow res.cloudinary.com).",
    );
    const failed = normalizeReelMusicResult({
      state: "silent",
      code: "MUSIC_RENDER_FAILED",
    });
    expect(musicResultLine(failed)).toBe(
      "Silent Reel: Aureon couldn't add the music to the video.",
    );
    const auth = normalizeReelMusicResult({ state: "silent", code: "AUTH" });
    expect(musicResultLine(auth)).toMatch(/turned the key down/);
    expect(normalizeReelMusicResult({ state: "other" })).toBeNull();
  });

  it("plain error texts for route and client codes", () => {
    expect(aureonErrorText("AUREON_TIMEOUT")).toMatch(/didn't answer/);
    expect(aureonErrorText("NOT_CONFIGURED")).toMatch(/Providers and keys/);
    expect(aureonErrorText("WHATEVER", "fallback")).toBe("fallback");
    expect(
      licenceLine({
        name: "CC BY",
        url: null,
        attributionRequired: true,
        attributionText: "Music by A",
        eligible: true,
        problems: [],
      }),
    ).toBe("CC BY · commercial use OK · credit required");
  });
});

describe("settings", () => {
  const secret = (provider: string): SecretStatus => ({
    name: `${provider}_key`,
    envKey: "X",
    label: "Key",
    provider: provider as SecretStatus["provider"],
    secret: true,
    shared: false,
    configured: false,
    readable: true,
    value: null,
    defaultValue: null,
    updatedAt: null,
  });

  it("Aureon shows in Providers and keys only when the server knows it", () => {
    const ids = (secrets: SecretStatus[]) =>
      visibleProviders(secrets).map((p) => p.id);
    expect(ids([secret("anthropic")])).not.toContain("aureon");
    expect(ids([secret("anthropic"), secret("aureon")])).toContain("aureon");
  });

  it("checks the music settings like the server", () => {
    const social = {
      reels: { durationSec: 10 },
      publishTimes: {},
      audio: { providerOrder: ["aureon"], importHosts: [] },
      cleanup: { graceDays: 7 },
      seo: { maxHashtags: 10, location: "", competitors: [] },
      music: {
        provider: "aureon",
        autoSelect: true,
        silentFallback: true,
        renderWaitSec: 30,
        volume: 3,
        brandTone: "calm",
      },
    } as unknown as SocialSettings;
    const errors = validateSocialSettings(social);
    expect(errors["social.music.renderWaitSec"]).toBeTruthy();
    expect(errors["social.music.volume"]).toBeTruthy();
    expect(errors["social.music.brandTone"]).toBeUndefined();
  });
});

describe("socialPostsService (Aureon)", () => {
  const transport = (data: object = {}) => ({
    get: vi.fn().mockResolvedValue({ data }),
    post: vi.fn().mockResolvedValue({ data }),
    put: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn(),
    delete: vi.fn(),
  });

  it("searches tracks with only the filters given", async () => {
    const t = transport({ tracks: [TRACK], total: 1, page: 1, pageSize: 20 });
    const service = createSocialPostsService(t);
    const result = await service.aureonTracks({
      q: "calm",
      category: "",
      instrumental: true,
      page: 2,
    });
    expect(t.get).toHaveBeenCalledWith(
      "/social-posts/audio/aureon/tracks?q=calm&instrumental=true&page=2",
    );
    expect(result.data?.tracks[0].trackId).toBe("trk_calm01");
  });

  it("asks for suggestions for a post", async () => {
    const t = transport({ recommendations: [] });
    await createSocialPostsService(t).aureonRecommend({
      postId: "p1",
      durationSec: 12,
    });
    expect(t.post).toHaveBeenCalledWith(
      "/social-posts/audio/aureon/recommend",
      { postId: "p1", durationSec: 12 },
    );
  });

  it("saves a slide Reel with an Aureon pick instead of a library clip", async () => {
    const t = transport();
    const [track] = normalizeAureonTrackPage({ tracks: [TRACK] }).tracks;
    await createSocialPostsService(t).saveSlideReel(
      { postId: "p1", revision: "4" },
      {
        transition: "crossfade",
        transitionSec: 0.6,
        slides: [],
      } as never,
      { audioMode: "manual", audio: null, music: manualMusic(track) },
    );
    const body = t.put.mock.calls[0][1] as { config: Record<string, unknown> };
    expect(body.config.audio).toBeNull();
    expect(body.config.music).toMatchObject({ trackId: "trk_calm01" });
  });
});
