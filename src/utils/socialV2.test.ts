import { describe, expect, it, vi } from "vitest";
import {
  addHashtags,
  campaignActive,
  campaignStages,
  normalizeAudioHealth,
  normalizeCampaign,
  normalizeCleanup,
  normalizeMaintenanceReport,
  normalizeRecommendations,
  normalizeSeo,
  nextPublishTimes,
  normalizeStory,
  storyRetryable,
  validateSocialSettings,
  type SocialSettings,
} from "./socialV2";
import { normalizeSocialPost } from "./socialPosts";
import {
  claimPlayback,
  defaultSegment,
  mediaErrorMessage,
  releasePlayback,
  segmentFrom,
} from "./mediaPlayback";
import { createSocialPostsService } from "../services/socialPostsService";

describe("Social V2 views", () => {
  it("reads the Story, SEO, cleanup and campaign of a post", () => {
    const post = normalizeSocialPost({
      postId: "p1",
      title: "Softener",
      platforms: ["instagram"],
      status: "published",
      revision: "r",
      story: {
        state: "failed",
        attempts: 6,
        lastError: { code: "X", message: "m" },
      },
      seo: {
        status: "fallback",
        source: "topic_suggestions",
        hashtags: [
          { tag: "#softwater", score: 2, sources: ["topic"] },
          { tag: "" },
        ],
        references: [
          { kind: "hashtag_top", permalink: "https://evil.example/p" },
          {
            kind: "hashtag_top",
            permalink: "https://www.instagram.com/p/abc/",
          },
        ],
        notes: ["Instagram research isn't connected."],
      },
      cleanup: {
        state: "completed",
        deleted: 2,
        bytesRecovered: 1024,
        kept: [],
      },
      campaign: {
        slot: "morning",
        topic: "Hard water",
        reelPermalink: "javascript:alert(1)",
      },
    })!;
    expect(post.story?.state).toBe("failed");
    expect(storyRetryable(post.story)).toBe(true);
    expect(post.seo?.hashtags).toHaveLength(1);
    // only Instagram links are kept
    expect(post.seo?.references.map((r) => r.permalink)).toEqual([
      null,
      "https://www.instagram.com/p/abc/",
    ]);
    expect(post.cleanup?.deleted).toBe(2);
    expect(post.campaign?.slot).toBe("morning");
    expect(post.campaign?.reelPermalink).toBeNull();
  });

  it("returns null for older servers", () => {
    expect(normalizeStory(undefined)).toBeNull();
    expect(normalizeSeo({})).toBeNull();
    expect(normalizeCleanup(null)).toBeNull();
    expect(normalizeCampaign("x")).toBeNull();
    expect(storyRetryable(normalizeStory({ state: "verified" }))).toBe(false);
    const old = normalizeSocialPost({
      postId: "p",
      title: "t",
      platforms: [],
      status: "draft",
      revision: "r",
    })!;
    expect(old.story).toBeNull();
    expect(old.seo).toBeNull();
  });

  it("appends only hashtags the caption doesn't have", () => {
    expect(
      addHashtags("Soft water #AquaKart", ["#aquakart", "softwater"]),
    ).toBe("Soft water #AquaKart\n\n#softwater");
    expect(addHashtags("", ["#a"])).toBe("#a");
    expect(addHashtags("x #a", ["#A"])).toBe("x #a");
  });

  it("reads storage health, recommendations and maintenance reports", () => {
    const health = normalizeAudioHealth({
      order: ["aureon", "cloudinary"],
      providers: [
        { provider: "aureon", ok: false, reason: "not mounted" },
        { provider: "cloudinary", ok: true, writable: true },
      ],
      library: { total: 3, onAureon: 0, cloudinaryOnly: 3 },
    })!;
    expect(health.providers[0]).toMatchObject({
      ok: false,
      reason: "not mounted",
    });
    expect(health.library.cloudinaryOnly).toBe(3);
    expect(normalizeAudioHealth({})).toBeNull();

    const recs = normalizeRecommendations({
      recommendations: [
        {
          audio: { audioId: "a1", title: "Calm" },
          score: 3,
          reasons: ["calm mood"],
        },
        { audio: null },
      ],
    });
    expect(recs).toHaveLength(1);
    expect(recs[0].reasons).toEqual(["calm mood"]);

    expect(
      normalizeMaintenanceReport({
        dryRun: true,
        checked: 2,
        copied: 0,
        failed: [],
        wouldCopy: ["Calm", "Bright"],
      }),
    ).toMatchObject({ dryRun: true, would: ["Calm", "Bright"] });
    expect(
      normalizeMaintenanceReport({
        dryRun: false,
        checked: 1,
        released: 0,
        kept: [{ audioId: "a1", reason: "used by an unpublished Reel" }],
      })?.problems,
    ).toEqual(["a1: used by an unpublished Reel"]);
  });
});

describe("V2 requests", () => {
  const transport = () => ({
    get: vi.fn().mockResolvedValue({ data: { recommendations: [] } }),
    post: vi.fn().mockResolvedValue({
      data: {
        post: {
          postId: "p",
          title: "t",
          platforms: [],
          status: "draft",
          revision: "r",
        },
      },
    }),
    patch: vi.fn(),
    put: vi.fn().mockResolvedValue({
      data: {
        post: {
          postId: "p",
          title: "t",
          platforms: [],
          status: "draft",
          revision: "r",
        },
      },
    }),
    delete: vi.fn(),
  });

  it("calls the V2 endpoints, dry run unless asked", async () => {
    const t = transport();
    const service = createSocialPostsService(t);
    await service.researchSeo("p1");
    expect(t.post).toHaveBeenLastCalledWith("/social-posts/p1/seo", {});
    await service.retryStory("p1");
    expect(t.post).toHaveBeenLastCalledWith("/social-posts/p1/story/retry", {});
    await service.audioRecommendations("hard water & taste");
    expect(t.get).toHaveBeenLastCalledWith(
      "/social-posts/audio/recommendations?topic=hard%20water%20%26%20taste",
    );
    t.post.mockResolvedValueOnce({ data: { dryRun: true, checked: 0 } });
    await service.audioMaintenance("migrate", true);
    expect(t.post).toHaveBeenLastCalledWith("/social-posts/audio/migrate", {
      dryRun: true,
    });
    t.post.mockResolvedValueOnce({
      data: { audio: { audioId: "a", title: "T" } },
    });
    await service.importAudio("https://cdn.example/t.mp3", {
      title: "T",
      category: "calm",
    });
    expect(t.post).toHaveBeenLastCalledWith("/social-posts/audio/import", {
      url: "https://cdn.example/t.mp3",
      title: "T",
      category: "calm",
      licenceConfirmed: true,
    });
    await service.saveReel(
      { postId: "p1", revision: "r1" },
      {
        durationSec: 10,
        effect: "none",
        background: "blur",
        fadeVideo: false,
        audio: null,
      },
      { autoAudio: true },
    );
    expect(t.put).toHaveBeenLastCalledWith("/social-posts/p1/reel", {
      expectedRevision: "r1",
      config: expect.objectContaining({ autoAudio: true, audio: null }),
    });
  });
});

describe("Native playback helpers", () => {
  it("keeps the segment inside the track", () => {
    expect(segmentFrom(5, 60)).toEqual({ start: 5, end: 15 });
    expect(segmentFrom(58, 60)).toEqual({ start: 50, end: 60 });
    expect(segmentFrom(-3, 60)).toEqual({ start: 0, end: 10 });
    expect(segmentFrom(2, 6)).toEqual({ start: 0, end: 6 });
    expect(segmentFrom(0, NaN)).toEqual({ start: 0, end: 10 });
    expect(defaultSegment(40)).toEqual({ start: 4, end: 14 });
    expect(defaultSegment(8)).toEqual({ start: 0, end: 8 });
  });

  it("plays one track at a time", () => {
    const a = { paused: false, pause: vi.fn() } as unknown as HTMLMediaElement;
    const b = { paused: false, pause: vi.fn() } as unknown as HTMLMediaElement;
    claimPlayback(a);
    claimPlayback(b);
    expect(a.pause).toHaveBeenCalledTimes(1);
    releasePlayback(b);
    claimPlayback(a);
    expect(b.pause).not.toHaveBeenCalled();
    releasePlayback(a);
  });

  it("explains media errors", () => {
    expect(mediaErrorMessage(2)).toMatch(/network/);
    expect(mediaErrorMessage(4)).toMatch(/expired/);
    expect(mediaErrorMessage(undefined)).toMatch(/couldn't be played/);
  });
});

describe("Suggested publish times", () => {
  it("gives the next slot times in India time, soonest first", () => {
    // 10:00 IST on 10 Dec
    const now = new Date("2026-12-10T04:30:00.000Z");
    expect(nextPublishTimes(now)).toEqual([
      {
        slot: "afternoon",
        label: "Afternoon 13:30",
        input: "2026-12-10T13:30",
      },
      { slot: "evening", label: "Evening 18:30", input: "2026-12-10T18:30" },
      {
        slot: "morning",
        label: "Morning 09:30 tomorrow",
        input: "2026-12-11T09:30",
      },
    ]);
  });
});

describe("Campaign stages", () => {
  const base = {
    postId: "p",
    title: "t",
    platforms: ["instagram"],
    revision: "r",
    image: {
      imageUrl: "https://res.cloudinary.com/x.jpg",
      width: 1080,
      height: 1920,
    },
  };
  it("shows each part separately and keeps waiting Reels active", () => {
    const post = normalizeSocialPost({
      ...base,
      status: "draft",
      format: "reel",
      reel: {
        config: { durationSec: 10, audio: null },
        render: { status: "waiting_audio" },
      },
      seo: { status: "fallback", source: "topic_suggestions" },
    })!;
    expect(campaignStages(post).map((s) => [s.key, s.tone])).toEqual([
      ["artwork", "done"],
      ["seo", "done"],
      ["audio", "waiting"],
      ["render", "waiting"],
      ["approval", "waiting"],
      ["publish", "none"],
    ]);
    expect(campaignActive(post)).toBe(true);
  });
  it("drops finished campaigns from the active queue", () => {
    const done = normalizeSocialPost({
      ...base,
      status: "published",
      story: { state: "verified" },
      cleanup: { state: "pending" },
    })!;
    expect(campaignActive(done)).toBe(false);
    expect(campaignStages(done).find((s) => s.key === "cleanup")?.label).toBe(
      "Cleanup due",
    );
    const storyFailed = normalizeSocialPost({
      ...base,
      status: "published",
      story: { state: "failed" },
    })!;
    expect(campaignActive(storyFailed)).toBe(true);
    expect(
      campaignActive(normalizeSocialPost({ ...base, status: "rejected" })!),
    ).toBe(false);
  });
});

describe("Social settings checks", () => {
  const ok: SocialSettings = {
    reels: {
      automatic: true,
      durationSec: 10,
      audioFade: true,
      allowSilentPublish: false,
      publishStory: true,
      shareToFeed: true,
    },
    publishTimes: { morning: "09:30", afternoon: "13:30", evening: "18:30" },
    audio: { providerOrder: ["aureon", "cloudinary"], importHosts: [] },
    cleanup: { enabled: true, dryRun: true, graceDays: 7 },
    seo: {
      enabled: true,
      maxHashtags: 12,
      location: "Hyderabad",
      competitors: [{ name: "KENT", username: "" }],
    },
  };
  it("accepts the server defaults and flags what the server refuses", () => {
    expect(validateSocialSettings(ok)).toEqual({});
    const bad = structuredClone(ok);
    bad.publishTimes.morning = "9:30";
    bad.audio.providerOrder = ["aureon", "aureon"];
    bad.audio.importHosts = ["https://cdn.example.com/x"];
    bad.seo.competitors[0].username = "@kent";
    bad.cleanup.graceDays = 0;
    expect(Object.keys(validateSocialSettings(bad)).sort()).toEqual([
      "social.audio.importHosts",
      "social.audio.providerOrder",
      "social.cleanup.graceDays",
      "social.publishTimes.morning",
      "social.seo.competitors.0.username",
    ]);
  });

  it("checks the picture tries only when the server sends creative settings", () => {
    const withCreative = structuredClone(ok);
    withCreative.creative = {
      editorial: true,
      productReferences: true,
      visualCheck: true,
      maxImageTries: 2,
    };
    expect(validateSocialSettings(withCreative)).toEqual({});
    withCreative.creative.maxImageTries = 4;
    expect(Object.keys(validateSocialSettings(withCreative))).toEqual([
      "social.creative.maxImageTries",
    ]);
    withCreative.creative.maxImageTries = 1.5;
    expect(validateSocialSettings(withCreative)).toHaveProperty(
      "social.creative.maxImageTries",
    );
  });

  it("checks slide Reel settings only when the server sends them", () => {
    const withSlides = structuredClone(ok);
    withSlides.reels.slides = {
      enabled: true,
      count: 2,
      slideSec: null,
      transition: "crossfade",
      transitionSec: 0.8,
      extraPictures: true,
    };
    expect(validateSocialSettings(withSlides)).toEqual({});
    withSlides.reels.slides.count = 4;
    withSlides.reels.slides.slideSec = 12;
    withSlides.reels.slides.transitionSec = 2;
    expect(Object.keys(validateSocialSettings(withSlides)).sort()).toEqual([
      "social.reels.slides.count",
      "social.reels.slides.slideSec",
      "social.reels.slides.transitionSec",
    ]);
  });
});
