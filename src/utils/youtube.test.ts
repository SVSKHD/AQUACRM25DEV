import { describe, expect, it, vi } from "vitest";
import { createYoutubeConnectionService } from "../services/youtubeConnectionService";
import { createSocialPostsService } from "../services/socialPostsService";
import { normalizeSocialPost } from "./socialPosts";
import { postBadges } from "./socialPostCard";
import {
  normalizeYoutube,
  normalizeYoutubeMeta,
  normalizeYoutubeStatus,
  parseTags,
  youtubeEditable,
  youtubeRetryable,
  youtubeSkippable,
  youtubeTagsLength,
} from "./youtube";

// YouTube Shorts in the CRM: connection status and calls, the per-post
// YouTube state, metadata and badge. Mocked transports only: nothing reaches
// the backend or Google.

const transport = (responses: {
  get?: object;
  post?: object;
  put?: object;
}) => ({
  get: vi.fn().mockResolvedValue(responses.get ?? {}),
  post: vi.fn().mockResolvedValue(responses.post ?? {}),
  put: vi.fn().mockResolvedValue(responses.put ?? {}),
  delete: vi.fn().mockResolvedValue({}),
});

const STATUS = {
  platform: "youtube",
  ready: true,
  missing: [],
  problems: [],
  tokenStored: true,
  health: "connected",
  connection: {
    channelId: "UC123",
    title: "Aquakart",
    handle: "@aquakart",
    pictureUrl: "https://yt3.ggpht.com/a.jpg",
    connectedAt: "2026-12-25T05:00:00.000Z",
    lastCheckedAt: "2026-12-25T05:00:00.000Z",
    lastError: null,
  },
};

const base = {
  postId: "p1",
  title: "Soft water",
  status: "approved",
  format: "reel",
  caption: "x",
  revision: "r1",
  platforms: ["instagram", "youtube"],
};

describe("YouTube connection", () => {
  it("normalises the status; unknown health is not configured", () => {
    const s = normalizeYoutubeStatus(STATUS)!;
    expect(s.health).toBe("connected");
    expect(s.channel?.title).toBe("Aquakart");
    expect(s.channel?.pictureUrl).toMatch(/^https:/);
    expect(normalizeYoutubeStatus({ health: "weird" })?.health).toBe(
      "not_configured",
    );
    expect(normalizeYoutubeStatus(null)).toBeNull();
  });

  it("calls status, test and disconnect on /social/youtube", async () => {
    const t = transport({
      get: { data: { status: STATUS } },
      post: { data: { status: STATUS } },
    });
    const service = createYoutubeConnectionService(t as never);
    expect((await service.status()).data?.health).toBe("connected");
    expect(t.get).toHaveBeenCalledWith("social/youtube/status");
    await service.test();
    expect(t.post).toHaveBeenCalledWith("social/youtube/test", {});
    await service.disconnect();
    expect(t.post).toHaveBeenLastCalledWith("social/youtube/disconnect", {});
  });

  it("only follows a Google consent URL", async () => {
    const good = createYoutubeConnectionService(
      transport({
        get: {
          data: {
            authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth?x=1",
          },
        },
      }) as never,
    );
    expect((await good.authorizeUrl("https://crm.example")).data).toMatch(
      /^https:\/\/accounts\.google\.com\//,
    );
    const bad = createYoutubeConnectionService(
      transport({
        get: { data: { authorizeUrl: "https://evil.example/" } },
      }) as never,
    );
    expect((await bad.authorizeUrl("https://crm.example")).error).toBeTruthy();
  });
});

describe("YouTube on a post", () => {
  it("normalises the state, link and metadata; older servers send none", () => {
    const post = normalizeSocialPost({
      ...base,
      youtubeOnPublish: true,
      youtube: {
        state: "published",
        videoId: "abc",
        url: "https://www.youtube.com/shorts/abc",
        privacy: "private",
        sessionUrl: "https://www.googleapis.com/upload/secret",
      },
      youtubeMeta: {
        title: "Soft water",
        tags: ["aquakart"],
        privacy: "unlisted",
      },
    })!;
    expect(post.youtube?.url).toBe("https://www.youtube.com/shorts/abc");
    expect(post.youtube).not.toHaveProperty("sessionUrl");
    expect(post.youtubeOnPublish).toBe(true);
    expect(post.youtubeMeta?.privacy).toBe("unlisted");
    expect(post.youtubeMeta?.categoryId).toBe("26");
    const old = normalizeSocialPost({ ...base, platforms: ["instagram"] })!;
    expect(old.youtube).toBeNull();
    expect(old.youtubeMeta).toBeNull();
    expect(normalizeYoutube({ state: "nope" })).toBeNull();
    expect(
      normalizeYoutube({ state: "published", url: "https://evil.example/x" })
        ?.url,
    ).toBeNull();
    expect(normalizeYoutubeMeta({ privacy: "everyone" })?.privacy).toBe(
      "private",
    );
  });

  it("knows when it can be edited, retried and skipped", () => {
    const failed = normalizeYoutube({ state: "failed" });
    const published = normalizeYoutube({ state: "published" });
    const pending = normalizeYoutube({ state: "pending" });
    expect(youtubeEditable(null)).toBe(true);
    expect(youtubeEditable(pending)).toBe(false);
    expect(youtubeRetryable(failed)).toBe(true);
    expect(youtubeRetryable(published)).toBe(false);
    expect(youtubeSkippable(pending)).toBe(true);
    expect(youtubeSkippable(published)).toBe(false);
  });

  it("counts tags as YouTube does", () => {
    expect(parseTags("#water, soft water, water,  ")).toEqual([
      "water",
      "soft water",
    ]);
    expect(youtubeTagsLength(["water", "soft water"])).toBe(5 + 12 + 1);
  });

  it("sends the options, retry and skip to the post's YouTube routes", async () => {
    const reply = { data: { post: { ...base } } };
    const t = transport({ put: reply, post: reply });
    const service = createSocialPostsService(t as never);
    await service.setYoutubeOptions(
      { postId: "p1", revision: "r1" },
      { enabled: true, youtube: { privacy: "private" } },
    );
    expect(t.put).toHaveBeenCalledWith("/social-posts/p1/youtube", {
      expectedRevision: "r1",
      enabled: true,
      youtube: { privacy: "private" },
    });
    await service.retryYoutube("p1");
    expect(t.post).toHaveBeenCalledWith("/social-posts/p1/youtube/retry", {});
    await service.skipYoutube("p1");
    expect(t.post).toHaveBeenLastCalledWith(
      "/social-posts/p1/youtube/skip",
      {},
    );
  });

  it("shows a YouTube badge on the card, not when skipped", () => {
    const post = normalizeSocialPost({
      ...base,
      youtube: { state: "processing" },
    })!;
    expect(postBadges(post).find((b) => b.key === "youtube")?.label).toBe(
      "YouTube · processing",
    );
    const skipped = normalizeSocialPost({
      ...base,
      youtube: { state: "skipped" },
    })!;
    expect(postBadges(skipped).some((b) => b.key === "youtube")).toBe(false);
  });
});
