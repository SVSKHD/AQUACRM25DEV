import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_REEL_CONFIG,
  checkReelConfig,
  defaultClip,
  istInputToIso,
  isoToIstInput,
  normalizeAudio,
  normalizeReel,
  normalizeReelConfig,
  normalizeSchedule,
  normalizeUploadTicket,
  reelSaveMessage,
  sameReelConfig,
  savedAudioMode,
  type SocialAudio,
} from "./socialReels";
import { normalizeSocialPost } from "./socialPosts";
import {
  createSocialPostsService,
  uploadToStorage,
} from "../services/socialPostsService";

const AUDIO: SocialAudio = normalizeAudio({
  audioId: "a1",
  title: "Calm water",
  category: "music",
  artist: "",
  licence: "Bought on X, licence 123",
  notes: "",
  url: "https://res.cloudinary.com/demo/video/upload/aquakart/social-audio/aud_x.mp3",
  format: "mp3",
  bytes: 1_000_000,
  durationSec: 40,
  sampleRate: 44100,
  channels: 2,
  createdAt: null,
})!;

const REEL_POST = {
  postId: "p2",
  title: "Softener Reel",
  platforms: ["instagram"],
  status: "draft",
  caption: "Soft water #AquaKart",
  altText: "",
  revision: "2026-12-10T06:00:00.000Z",
  image: {
    imageUrl: "https://res.cloudinary.com/x.jpg",
    width: 1000,
    height: 1000,
  },
  format: "reel",
  reel: {
    config: {
      durationSec: 15,
      effect: "zoom_out",
      background: "dark",
      fadeVideo: false,
      audio: {
        audioId: "a1",
        startSec: 2,
        endSec: 17,
        volume: 0.8,
        loop: true,
        fadeInSec: 0.5,
        fadeOutSec: 1,
      },
    },
    configHash: "h1",
    render: { status: "ready", attempts: 1, error: null },
    video: {
      url: "https://res.cloudinary.com/v.mp4",
      bytes: 3_000_000,
      durationSec: 15,
      width: 1080,
      height: 1920,
      fps: 30,
      videoCodec: "h264",
      audioCodec: "aac",
      audioSampleRate: 48000,
    },
    ready: true,
    audio: AUDIO,
  },
  publishSchedule: {
    state: "scheduled",
    mode: "later",
    at: "2026-12-11T04:30:00.000Z",
    attempts: 0,
  },
  publishBlockers: [],
};

describe("Reel settings", () => {
  it("reads a Reel post from the server", () => {
    const post = normalizeSocialPost(REEL_POST)!;
    expect(post.format).toBe("reel");
    expect(post.reel?.ready).toBe(true);
    expect(post.reel?.config.effect).toBe("zoom_out");
    expect(post.reel?.config.audio?.loop).toBe(true);
    expect(post.reel?.video?.width).toBe(1080);
    expect(post.reel?.audio?.title).toBe("Calm water");
    expect(post.publishSchedule?.state).toBe("scheduled");
    expect(post.publishBlockers).toEqual([]);
  });

  it("treats unknown or missing values safely", () => {
    const reel = normalizeReel({
      config: { effect: "spin", background: "rainbow" },
      render: { status: "exploded" },
      video: { bytes: 5 },
    })!;
    expect(reel.config.effect).toBe("none");
    expect(reel.config.fadeVideo).toBe(false);
    expect(reel.autoAudio).toBe(false);
    expect(reel.config.background).toBe("blur");
    expect(reel.render.status).toBeNull();
    expect(reel.video).toBeNull();
    expect(reel.ready).toBe(false);
    expect(normalizeSchedule({})).toBeNull();
    // older servers: image post, no Reel fields
    const old = normalizeSocialPost({ ...REEL_POST, format: undefined })!;
    expect(old.format).toBe("image");
    expect(old.reel).toBeNull();
  });

  it("defaults to a 10 s still Reel without video fades", () => {
    expect(DEFAULT_REEL_CONFIG).toMatchObject({
      durationSec: 10,
      effect: "none",
      fadeVideo: false,
    });
    expect(normalizeReelConfig({}).durationSec).toBe(10);
    expect(normalizeReelConfig({ fadeVideo: true }).fadeVideo).toBe(true);
  });

  it("reads V2 audio fields and falls back for older servers", () => {
    expect(AUDIO.playbackUrl).toBe(AUDIO.url);
    expect(AUDIO.storage).toEqual({ aureon: false, cloudinary: true });
    const v2 = normalizeAudio({
      audioId: "a2",
      title: "T",
      url: "https://api.aquakart.co.in/v1/social/audio/a2/stream?exp=1&sig=x",
      playbackUrl:
        "https://api.aquakart.co.in/v1/social/audio/a2/stream?exp=1&sig=x",
      provider: "aureon",
      storage: { aureon: true, cloudinary: false },
      tags: ["calm", 3],
      usageCount: 2,
    })!;
    expect(v2.provider).toBe("aureon");
    expect(v2.tags).toEqual(["calm"]);
    expect(v2.usageCount).toBe(2);
    expect(
      normalizeReel({ render: { status: "waiting_audio" } })!.render.status,
    ).toBe("waiting_audio");
  });

  it("reads an imported (MCP) video and leaves rendered Reels without one", () => {
    const reel = normalizeReel({
      render: { status: "ready" },
      external: {
        uploadId: "u1",
        sourceSha256: "a".repeat(64),
        category: "softeners",
        language: "te",
        client: "Claude Code",
        importedAt: "2026-12-24T05:00:00.000Z",
        replacedAt: null,
        audio: "transcode",
        branding: { appliedAt: "2026-12-24T05:00:00.000Z" },
      },
    })!;
    expect(reel.external).toMatchObject({
      client: "Claude Code",
      category: "softeners",
      language: "te",
      audio: "transcode",
      brandingApplied: true,
    });
    expect(normalizeReel({ render: { status: "ready" } })!.external).toBeNull();
    // Unknown audio values are dropped, a missing hash means no import.
    expect(
      normalizeReel({ external: { sourceSha256: "b", audio: "mp3" } })!
        .external!.audio,
    ).toBeNull();
    expect(normalizeReel({ external: { client: "x" } })!.external).toBeNull();
  });

  it("reads the branding overlay switch of an imported video", () => {
    const branded = normalizeReel({
      external: { sourceSha256: "a".repeat(64) },
    })!.external!;
    // Older imports: always branded, no switch.
    expect(branded.preBranded).toBe(false);
    expect(branded.overlay).toMatchObject({ enabled: true, available: false });
    expect(branded.keptAsUploaded).toBe(false);
    const pre = normalizeReel({
      external: {
        sourceSha256: "a".repeat(64),
        preBranded: true,
        overlay: {
          enabled: false,
          available: false,
          error: { code: "BRANDING_UNAVAILABLE", message: "No logo" },
        },
        variants: { keptAsUploaded: true },
      },
    })!.external!;
    expect(pre.preBranded).toBe(true);
    expect(pre.overlay.enabled).toBe(false);
    expect(pre.overlay.available).toBe(false);
    expect(pre.overlay.error?.message).toBe("No logo");
    expect(pre.keptAsUploaded).toBe(true);
    expect(pre.variants).toEqual({
      original: null,
      plain: null,
      branded: null,
    });
  });

  it("reads the stored versions of an imported video", () => {
    const external = normalizeReel({
      external: {
        sourceSha256: "a".repeat(64),
        variants: {
          original: {
            url: "https://res.cloudinary.com/o.mp4",
            bytes: 5e6,
            publishable: false,
          },
          plain: { url: "https://res.cloudinary.com/p.mp4", width: 1080 },
          branded: { bytes: 1 },
        },
      },
    })!.external!;
    expect(external.variants.original).toMatchObject({
      bytes: 5e6,
      publishable: false,
    });
    expect(external.variants.plain).toMatchObject({
      width: 1080,
      publishable: true,
    });
    // No URL: not a stored version.
    expect(external.variants.branded).toBeNull();
  });

  it("marks automatic schedules", () => {
    const auto = normalizeSchedule({
      state: "scheduled",
      mode: "now",
      auto: true,
      client: "Claude Code",
    })!;
    expect(auto.auto).toBe(true);
    expect(auto.client).toBe("Claude Code");
    expect(normalizeSchedule({ state: "scheduled", mode: "now" })!.auto).toBe(
      false,
    );
  });

  it("picks a clip as long as the video and checks it like the server", () => {
    const clip = defaultClip(AUDIO, 15);
    // 40 s track: skips the first 10% (4 s intro)
    expect(clip).toMatchObject({
      startSec: 4,
      endSec: 19,
      volume: 1,
      loop: false,
    });
    expect(defaultClip(AUDIO, 10)).toMatchObject({ startSec: 4, endSec: 14 });
    const config = { ...DEFAULT_REEL_CONFIG, audio: clip };
    expect(checkReelConfig(config, AUDIO)).toEqual({});
    expect(
      checkReelConfig({ ...config, durationSec: 3 }, AUDIO).durationSec,
    ).toBeTruthy();
    expect(
      checkReelConfig({ ...config, audio: { ...clip, endSec: 50 } }, AUDIO)[
        "audio.endSec"
      ],
    ).toBeTruthy();
    expect(
      checkReelConfig({ ...config, audio: { ...clip, volume: 3 } }, AUDIO)[
        "audio.volume"
      ],
    ).toBeTruthy();
    expect(
      checkReelConfig(config, { ...AUDIO, missing: true })["audio.audioId"],
    ).toBeTruthy();
    // short audio: the clip is the whole file, repeated
    expect(defaultClip({ ...AUDIO, durationSec: 6 }, 15)).toMatchObject({
      startSec: 0,
      endSec: 6,
      loop: true,
    });
    // under 30 s: starts at 0
    expect(defaultClip({ ...AUDIO, durationSec: 20 }, 10).startSec).toBe(0);
  });

  it("compares settings the way the server hashes them", () => {
    const a = { ...DEFAULT_REEL_CONFIG, audio: defaultClip(AUDIO, 15) };
    expect(sameReelConfig(a, { ...a })).toBe(true);
    expect(sameReelConfig(a, { ...a, durationSec: 16 })).toBe(false);
    expect(
      sameReelConfig(a, { ...a, audio: { ...a.audio!, volume: 0.9 } }),
    ).toBe(false);
  });

  it("converts India time to UTC and back", () => {
    expect(istInputToIso("2026-12-11T10:00")).toBe("2026-12-11T04:30:00.000Z");
    expect(isoToIstInput("2026-12-11T04:30:00.000Z")).toBe("2026-12-11T10:00");
    expect(istInputToIso("tomorrow")).toBeNull();
    expect(isoToIstInput(null)).toBe("");
  });

  it("only accepts upload tickets for Cloudinary", () => {
    const ticket = {
      publicId: "aquakart/social-audio/aud_1",
      uploadUrl: "https://api.cloudinary.com/v1_1/demo/video/upload",
      fields: { signature: "s", timestamp: 1, api_key: "k" },
    };
    expect(normalizeUploadTicket(ticket)?.fields.timestamp).toBe("1");
    expect(
      normalizeUploadTicket({
        ...ticket,
        uploadUrl: "https://evil.example/up",
      }),
    ).toBeNull();
  });
});

describe("Reel and schedule requests", () => {
  const transport = () => ({
    get: vi.fn(),
    post: vi.fn().mockResolvedValue({ data: { post: REEL_POST } }),
    patch: vi.fn(),
    put: vi.fn().mockResolvedValue({ data: { post: REEL_POST } }),
    delete: vi.fn().mockResolvedValue({ data: { post: REEL_POST } }),
  });

  it("sends the revision with Reel and schedule writes", async () => {
    const t = transport();
    const service = createSocialPostsService(t);
    const post = { postId: "p2", revision: "r1" };
    const config = { ...DEFAULT_REEL_CONFIG };
    expect((await service.saveReel(post, config)).data?.format).toBe("reel");
    expect(t.put).toHaveBeenCalledWith("/social-posts/p2/reel", {
      expectedRevision: "r1",
      config,
    });
    await service.saveReel(post, config, { audioMode: "automatic" });
    expect(t.put).toHaveBeenLastCalledWith("/social-posts/p2/reel", {
      expectedRevision: "r1",
      config: { ...config, audioMode: "automatic", autoAudio: true },
    });
    const withClip = {
      ...config,
      audio: {
        audioId: "a1",
        startSec: 0,
        endSec: 10,
        volume: 1,
        loop: false,
        fadeInSec: 0,
        fadeOutSec: 0,
      },
    };
    await service.saveReel(post, withClip, { audioMode: "none" });
    expect(t.put).toHaveBeenLastCalledWith("/social-posts/p2/reel", {
      expectedRevision: "r1",
      config: { ...withClip, audio: null, audioMode: "none" },
    });
    await service.saveReel(post, withClip, { audioMode: "manual" });
    expect(t.put).toHaveBeenLastCalledWith("/social-posts/p2/reel", {
      expectedRevision: "r1",
      config: { ...withClip, audioMode: "manual" },
    });
    await service.rerenderReel(post);
    expect(t.post).toHaveBeenLastCalledWith("/social-posts/p2/reel/render", {
      expectedRevision: "r1",
    });
    await service.schedule(post, null);
    expect(t.post).toHaveBeenLastCalledWith("/social-posts/p2/schedule", {
      expectedRevision: "r1",
      at: null,
    });
    await service.schedule(post, "2026-12-11T04:30:00.000Z");
    expect(t.post).toHaveBeenLastCalledWith("/social-posts/p2/schedule", {
      expectedRevision: "r1",
      at: "2026-12-11T04:30:00.000Z",
    });
    await service.cancelSchedule(post);
    expect(t.delete).toHaveBeenLastCalledWith(
      "/social-posts/p2/schedule?expectedRevision=r1",
    );
    await service.removeReel(post);
    expect(t.delete).toHaveBeenLastCalledWith(
      "/social-posts/p2/reel?expectedRevision=r1",
    );
  });

  it("registers audio only with the licence confirmed and passes errors on", async () => {
    const t = transport();
    t.post.mockResolvedValueOnce({ data: { audio: AUDIO } });
    const service = createSocialPostsService(t);
    const saved = await service.registerAudio("aquakart/social-audio/aud_1", {
      title: "Calm water",
      category: "music",
    });
    expect(saved.data?.audioId).toBe("a1");
    expect(t.post).toHaveBeenCalledWith("/social-posts/audio", {
      publicId: "aquakart/social-audio/aud_1",
      title: "Calm water",
      category: "music",
      licenceConfirmed: true,
    });
    t.delete.mockResolvedValueOnce({
      error: "in use",
      status: 409,
      code: "AUDIO_IN_USE",
      details: { posts: [{ postId: "p2", title: "Softener Reel" }] },
    });
    const removed = await service.removeAudio("a1");
    expect(removed.code).toBe("AUDIO_IN_USE");
    expect(removed.details?.posts).toHaveLength(1);
  });

  it("uploads to storage with the signed fields and reports failures", async () => {
    const sent: { url?: string; body?: FormData } = {};
    class FakeXhr {
      status = 0;
      responseText = "";
      upload: { onprogress?: (e: unknown) => void } = {};
      onload?: () => void;
      onerror?: () => void;
      onabort?: () => void;
      open(_method: string, url: string) {
        sent.url = url;
      }
      send(body: FormData) {
        sent.body = body;
        this.status = 400;
        this.responseText = JSON.stringify({ error: { message: "Bad file" } });
        this.onload?.();
      }
      abort() {
        this.onabort?.();
      }
    }
    vi.stubGlobal("XMLHttpRequest", FakeXhr);
    const result = await uploadToStorage(
      {
        publicId: "aquakart/social-audio/aud_1",
        uploadUrl: "https://api.cloudinary.com/v1_1/demo/video/upload",
        fields: { signature: "s", public_id: "aquakart/social-audio/aud_1" },
        maxBytes: 100,
      },
      new File(["x"], "a.mp3"),
    );
    vi.unstubAllGlobals();
    expect(result).toEqual({ ok: false, error: "Bad file" });
    expect(sent.url).toContain("api.cloudinary.com");
    expect(sent.body?.get("signature")).toBe("s");
    expect(sent.body?.get("file")).toBeInstanceOf(File);
  });
});

describe("V3 Reel fields", () => {
  const raw = {
    config: { durationSec: 10 },
    audioMode: "automatic",
    audioNote: "No licensed track fits this post; made without audio.",
    shareToFeed: false,
    render: {
      status: "ready",
      attempts: 1,
      profile: "compatibility",
      nextAttemptAt: null,
      error: null,
      validation: {
        profile: "compatibility",
        ok: true,
        problems: [],
        checkedAt: "2026-12-14T06:00:00.000Z",
      },
    },
    video: {
      url: "https://res.cloudinary.com/x/video.mp4",
      profile: "compatibility",
      videoBitRate: 2900000,
      hasAudio: false,
    },
  };

  it("reads audio mode, note, feed sharing, profile and validation", () => {
    const reel = normalizeReel(raw)!;
    expect(reel.audioMode).toBe("automatic");
    expect(reel.audioNote).toMatch(/without audio/);
    expect(reel.shareToFeed).toBe(false);
    expect(reel.render.profile).toBe("compatibility");
    expect(reel.render.validation).toMatchObject({ ok: true, problems: [] });
    expect(reel.video).toMatchObject({
      hasAudio: false,
      videoBitRate: 2900000,
    });
  });

  it("older servers: no audioMode, hasAudio from the audio codec", () => {
    const reel = normalizeReel({
      config: {},
      autoAudio: true,
      render: { status: "ready" },
      video: { url: "https://x/v.mp4", audioCodec: "aac" },
    })!;
    expect(reel.audioMode).toBeNull();
    expect(reel.shareToFeed).toBe(true);
    expect(reel.video?.hasAudio).toBe(true);
    expect(savedAudioMode(reel)).toBe("automatic");
    expect(savedAudioMode(null)).toBe("automatic");
    expect(savedAudioMode(normalizeReel({ config: {}, render: {} }))).toBe(
      "none",
    );
  });

  it("says what really happened after saving", () => {
    const silent = normalizeReel({
      ...raw,
      render: { status: "queued" },
      video: null,
    })!;
    const [text] = reelSaveMessage(silent);
    expect(text).toMatch(/without audio/);
    expect(text).toMatch(/rendering/);
    const waiting = normalizeReel({
      config: {},
      audioMode: "automatic",
      render: { status: "waiting_audio" },
    })!;
    expect(reelSaveMessage(waiting)).toEqual([
      expect.stringMatching(/silent Reels are switched off/),
      "info",
    ]);
    const failed = normalizeReel({
      config: {},
      audioMode: "none",
      render: { status: "failed" },
    })!;
    expect(reelSaveMessage(failed)[1]).toBe("info");
  });
});
