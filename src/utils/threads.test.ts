import { describe, expect, it, vi } from "vitest";
import { createMetaConnectionService } from "../services/metaConnectionService";
import { createSocialPostsService } from "../services/socialPostsService";
import {
  callbackMessage,
  connectionState,
  normalizeMetaStatus,
} from "./metaConnection";
import {
  normalizeThreads,
  threadsFollowsSetting,
  threadsRetryable,
  threadsSkippable,
} from "./socialV2";
import { normalizeSocialPost } from "./socialPosts";

// Threads in the CRM: connection status, Connect / Test / Renew calls, the
// per-post Threads state and the cross-post rule. Mocked transports only:
// nothing reaches the backend or Meta.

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

const THREADS_STATUS = {
  platform: "threads",
  ready: true,
  missing: [],
  problems: [],
  appId: "1234567890123456",
  enabled: true,
  tokenStored: true,
  currentTokenFingerprint: "aaaabbbbcccc",
  restartRequired: false,
  renewBeforeDays: 15,
  connection: {
    accountId: "26074562391234567",
    username: "aquakart",
    expiresAt: "2027-02-01T00:00:00.000Z",
    scopes: ["threads_basic", "threads_content_publish"],
    tokenFingerprint: "aaaabbbbcccc",
    lastCheckOk: true,
    lastCheckedAt: "2026-12-16T06:00:00.000Z",
    lastRefreshedAt: "2026-12-10T06:00:00.000Z",
    lastRefreshError: null,
    deauthorizedAt: null,
  },
};

describe("Threads connection", () => {
  it("reads the Threads status and its renewal fields", async () => {
    const t = transport({ get: { data: { status: THREADS_STATUS } } });
    const result = await createMetaConnectionService(t).status("threads");
    expect(t.get).toHaveBeenCalledWith("social/meta/status?platform=threads");
    expect(result.data?.connection?.username).toBe("aquakart");
    expect(result.data?.connection?.lastRefreshedAt).toBe(
      "2026-12-10T06:00:00.000Z",
    );
    expect(result.data?.renewBeforeDays).toBe(15);
    expect(connectionState(result.data!)).toBe("connected");
  });

  it("deauthorized wins; a stored token is usable while an OAuth setting is missing", () => {
    const status = normalizeMetaStatus(THREADS_STATUS)!;
    expect(
      connectionState({
        ...status,
        connection: {
          ...status.connection!,
          deauthorizedAt: "2026-12-16T00:00:00.000Z",
        },
      }),
    ).toBe("deauthorized");
    expect(
      connectionState({
        ...status,
        ready: false,
        missing: ["THREADS_REDIRECT_URI"],
      }),
    ).toBe("connected");
    expect(
      connectionState({ ...status, ready: false, tokenStored: false }),
    ).toBe("setup_needed");
    // Older servers (no new fields) still normalise.
    expect(
      normalizeMetaStatus({ platform: "instagram", connection: {} })?.connection
        ?.deauthorizedAt,
    ).toBeNull();
  });

  it("Test, Renew and Connect go to the Threads endpoints; only threads.net URLs are followed", async () => {
    const t = transport({
      post: {
        data: {
          status: THREADS_STATUS,
          result: { renewed: false, reason: "not_due" },
        },
      },
      get: {
        data: {
          authorizeUrl:
            "https://threads.net/oauth/authorize?client_id=1&state=x",
        },
      },
    });
    const service = createMetaConnectionService(t);
    await service.test("threads");
    expect(t.post).toHaveBeenCalledWith("social/meta/test", {
      platform: "threads",
    });
    const renewed = await service.renew();
    expect(t.post).toHaveBeenLastCalledWith("social/meta/renew", {
      platform: "threads",
    });
    expect(renewed.data).toMatchObject({ renewed: false, reason: "not_due" });
    const url = await service.authorizeUrl(
      "https://admin.aquakart.co.in",
      "threads",
    );
    expect(t.get.mock.calls[0][0]).toContain("platform=threads");
    expect(url.data).toMatch(/^https:\/\/threads\.net\//);

    // A Facebook URL is refused for Threads, and the reverse.
    const facebook = transport({
      get: { data: { authorizeUrl: "https://www.facebook.com/dialog/oauth" } },
    });
    expect(
      (await createMetaConnectionService(facebook).authorizeUrl("x", "threads"))
        .error,
    ).toBeTruthy();
  });

  it("explains callback reasons in Threads words", () => {
    expect(callbackMessage("wrong_account", "threads")).toMatch(/Threads/);
    expect(callbackMessage("wrong_account")).toMatch(/Instagram/);
    expect(callbackMessage("check_failed", "threads")).toMatch(/Threads/);
  });
});

describe("Threads per post", () => {
  const base = {
    postId: "p1",
    title: "Soft water",
    status: "published",
    caption: "x",
    revision: "r1",
    platforms: ["instagram"],
  };

  it("normalises the Threads state and the tick; older servers send none", () => {
    const post = normalizeSocialPost({
      ...base,
      threadsOnPublish: true,
      threads: {
        state: "published",
        mediaId: "th1",
        permalink: "https://www.threads.net/@aquakart/post/abc",
        textShortened: true,
      },
    })!;
    expect(post.threads?.permalink).toMatch(/threads\.net/);
    expect(post.threads?.textShortened).toBe(true);
    expect(post.threadsOnPublish).toBe(true);
    const old = normalizeSocialPost(base)!;
    expect(old.threads).toBeNull();
    expect(old.threadsOnPublish).toBeNull();
    expect(normalizeThreads({ state: "" })).toBeNull();
  });

  it("follows the tick, else the setting (off by default)", () => {
    expect(threadsFollowsSetting(null, undefined)).toBe(false);
    expect(threadsFollowsSetting(null, true)).toBe(true);
    expect(threadsFollowsSetting(false, true)).toBe(false);
    expect(threadsFollowsSetting(true, false)).toBe(true);
  });

  it("offers Post to Threads / Try again and Skip only where the server allows them", () => {
    const failed = normalizeThreads({ state: "failed" });
    const published = normalizeThreads({ state: "published" });
    const pending = normalizeThreads({ state: "pending" });
    expect(threadsRetryable("published", failed)).toBe(true);
    expect(threadsRetryable("published", null)).toBe(true);
    expect(threadsRetryable("published", published)).toBe(false);
    expect(threadsRetryable("approved", null)).toBe(false);
    expect(threadsSkippable(pending)).toBe(true);
    expect(threadsSkippable(published)).toBe(false);
    expect(threadsSkippable(null)).toBe(false);
  });

  it("sends the tick, retry and skip to the post's Threads routes", async () => {
    const reply = { data: { post: { ...base } } };
    const t = transport({ put: reply, post: reply });
    const service = createSocialPostsService(t as never);
    await service.setThreadsOption("p1", false);
    expect(t.put).toHaveBeenCalledWith("/social-posts/p1/threads-option", {
      enabled: false,
    });
    await service.retryThreads("p1");
    expect(t.post).toHaveBeenCalledWith("/social-posts/p1/threads/retry", {});
    await service.skipThreads("p1");
    expect(t.post).toHaveBeenLastCalledWith(
      "/social-posts/p1/threads/skip",
      {},
    );
  });
});
