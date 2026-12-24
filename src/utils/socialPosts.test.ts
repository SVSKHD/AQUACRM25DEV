import { describe, expect, it, vi } from "vitest";
import {
  needsReviewReason,
  normalizeSocialPost,
  normalizeSocialPostList,
  originSummary,
  publishFailure,
  publishOutcomeToast,
  socialActions,
  socialErrorText,
  socialStatusLabel,
} from "./socialPosts";
import { createSocialPostsService } from "../services/socialPostsService";

const POST = {
  postId: "p1",
  title: "RO Service Charges Hyderabad",
  platforms: ["instagram"],
  status: "draft",
  caption: "Hook line\n#AquaKart",
  altText: "Square banner",
  notes: "Automated Instagram post",
  scheduledFor: "2026-12-05T06:30:00.000Z",
  revision: "2026-12-05T06:31:00.000Z",
  image: {
    imageUrl: "https://res.cloudinary.com/x.jpg",
    width: 1000,
    height: 1000,
  },
  publishing: {
    instagram: {
      status: "failed",
      lastError: { code: "INSTAGRAM_ERROR", message: "x" },
    },
  },
  checks: [{ check: "aspectRatio", message: "Too wide" }, "junk"],
};

describe("social posts", () => {
  it("normalises a post and a list, dropping junk", () => {
    const post = normalizeSocialPost(POST)!;
    expect(post.image?.width).toBe(1000);
    expect(post.instagram?.lastError?.code).toBe("INSTAGRAM_ERROR");
    expect(post.checks).toEqual([
      { check: "aspectRatio", message: "Too wide" },
    ]);
    expect(normalizeSocialPost({ title: "no id" })).toBeNull();
    const list = normalizeSocialPostList({ posts: [POST, {}], total: 3 });
    expect(list.posts).toHaveLength(1);
    expect(list.total).toBe(3);
  });

  it("offers publish only for approved posts", () => {
    expect(socialActions({ status: "draft" })).toEqual({
      edit: true,
      approve: true,
      reject: true,
      publish: false,
      remove: false,
    });
    expect(socialActions({ status: "approved" }).publish).toBe(true);
    expect(socialActions({ status: "published" })).toEqual({
      edit: false,
      approve: false,
      reject: false,
      publish: false,
      remove: false,
    });
    expect(socialStatusLabel("draft")).toBe("Waiting for approval");
  });

  it("sends the revision with every write", async () => {
    const transport = {
      get: vi.fn().mockResolvedValue({
        data: { posts: [POST], page: 1, limit: 20, total: 1 },
      }),
      post: vi.fn().mockResolvedValue({
        data: { success: true, post: { ...POST, status: "approved" } },
      }),
      patch: vi.fn().mockResolvedValue({ data: { success: true, post: POST } }),
      put: vi.fn(),
      delete: vi.fn(),
    };
    const service = createSocialPostsService(transport);
    await service.list({ status: "draft" });
    expect(transport.get).toHaveBeenCalledWith(
      "/social-posts?page=1&limit=20&status=draft",
    );
    const post = normalizeSocialPost(POST)!;
    await service.edit(post, { caption: "New" });
    expect(transport.patch).toHaveBeenCalledWith("/social-posts/p1", {
      caption: "New",
      expectedRevision: POST.revision,
    });
    const approved = await service.review(post, "approve");
    expect(transport.post).toHaveBeenCalledWith("/social-posts/p1/approve", {
      expectedRevision: POST.revision,
    });
    expect(approved.data?.status).toBe("approved");
    await service.publish(post);
    expect(transport.post).toHaveBeenLastCalledWith(
      "/social-posts/p1/publish",
      {
        expectedRevision: POST.revision,
      },
    );
  });
});

describe("social post origin", () => {
  const base = {
    client: null,
    imageProvider: null,
    imageModel: null,
    captionModel: null,
    contentJob: null,
    blogId: null,
    festival: null,
  };

  it("reads the origin and leaves it null when an older server sends none", () => {
    const post = normalizeSocialPost({
      ...POST,
      origin: {
        kind: "automation",
        client: "Content automation",
        imageProvider: "svg",
        imageModel: "claude-haiku-5-5",
        captionModel: "claude-haiku-5-5",
        contentJob: "2026-12-07:morning",
        blogId: "b1",
      },
    })!;
    expect(post.origin).toMatchObject({
      kind: "automation",
      imageProvider: "svg",
      contentJob: "2026-12-07:morning",
    });
    expect(normalizeSocialPost(POST)!.origin).toBeNull();
    expect(originSummary(null)).toBeNull();
  });

  it("names the source and who made the image", () => {
    const auto = (imageProvider: string | null) =>
      originSummary({ ...base, kind: "automation", imageProvider });
    expect(auto("svg")).toEqual({
      source: "Blog Automation",
      image: "Image by Claude (drawn as SVG)",
    });
    expect(auto("cloudflare")?.image).toBe("Image by Cloudflare Flux");
    expect(auto("gemini")?.image).toBe("Image by Gemini (Nano Banana)");
    expect(
      originSummary({
        ...base,
        kind: "automation",
        imageProvider: "gemini",
        festival: "Diwali",
      })?.source,
    ).toBe("Festival greeting · Diwali");
    expect(auto(null)?.image).toBe("Image provider not recorded");
    expect(
      originSummary({ ...base, kind: "connector", client: "ChatGPT" })?.source,
    ).toBe("Uploaded via ChatGPT");
    expect(originSummary({ ...base, kind: "connector" })?.source).toBe(
      "Uploaded via the Aquakart connector",
    );
    expect(originSummary({ ...base, kind: "google_drive" })?.source).toBe(
      "Google Drive folder",
    );
  });
});

describe("picture instead of a Reel", () => {
  const base = {
    postId: "p",
    title: "t",
    platforms: ["instagram"],
    status: "draft",
    revision: "r",
  };

  it("reads needsFeedPicture and the kept 9:16 artwork", () => {
    const stuck = normalizeSocialPost({ ...base, needsFeedPicture: true });
    expect(stuck?.needsFeedPicture).toBe(true);
    expect(stuck?.reelArtwork).toBeNull();
    const picture = normalizeSocialPost({
      ...base,
      reelArtwork: {
        imageUrl: "https://res.cloudinary.com/x.jpg",
        width: 1080,
        height: 1920,
      },
    });
    expect(picture?.needsFeedPicture).toBe(false);
    expect(picture?.reelArtwork?.height).toBe(1920);
  });

  it("posts as a picture with POST /social-posts/:id/picture", async () => {
    const post = vi
      .fn()
      .mockResolvedValue({ data: { post: { ...base, format: "image" } } });
    const service = createSocialPostsService({
      get: vi.fn(),
      post,
      patch: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
    });
    const result = await service.usePicture({
      postId: "p1",
      revision: "rev-1",
    });
    expect(post).toHaveBeenCalledWith("/social-posts/p1/picture", {
      expectedRevision: "rev-1",
    });
    expect(result.data?.format).toBe("image");
  });
});

describe("automatic publishing", () => {
  const base = {
    postId: "p",
    title: "t",
    platforms: ["instagram"],
    status: "approved",
    revision: "r",
  };

  it("reads the publish mode, an automatic approval and the log", () => {
    const post = normalizeSocialPost({
      ...base,
      review: {
        decision: "approved",
        at: "2026-12-24T05:00:00.000Z",
        auto: true,
      },
      publishMode: {
        mode: "auto_scheduled",
        at: "2026-12-25T05:00:00.000Z",
        client: "Claude Code",
      },
      log: [
        { status: "draft", at: "2026-12-24T04:00:00.000Z", note: "Imported" },
        { status: "approved", at: "2026-12-24T05:00:00.000Z", note: null },
        { note: "no status" },
        "junk",
      ],
    })!;
    expect(post.review?.auto).toBe(true);
    expect(post.publishMode).toMatchObject({
      mode: "auto_scheduled",
      client: "Claude Code",
    });
    expect(post.log.map((entry) => entry.status)).toEqual([
      "draft",
      "approved",
    ]);
    // Older servers and unknown modes: manual, empty log.
    const old = normalizeSocialPost({ ...base, publishMode: { mode: "x" } })!;
    expect(old.publishMode.mode).toBe("manual");
    expect(old.log).toEqual([]);
    expect(normalizeSocialPost(base)!.review).toBeNull();
  });

  it("calls the overlay switch and manual publishing routes", async () => {
    const put = vi.fn().mockResolvedValue({ data: { post: base } });
    const post = vi.fn().mockResolvedValue({ data: { post: base } });
    const service = createSocialPostsService({
      get: vi.fn(),
      post,
      patch: vi.fn(),
      put,
      delete: vi.fn(),
    });
    await service.setReelOverlay({ postId: "p1", revision: "rev-1" }, false);
    expect(put).toHaveBeenCalledWith("/social-posts/p1/reel/overlay", {
      expectedRevision: "rev-1",
      enabled: false,
    });
    const result = await service.manualPublishing({
      postId: "p1",
      revision: "rev-2",
    });
    expect(post).toHaveBeenCalledWith("/social-posts/p1/publish-mode/manual", {
      expectedRevision: "rev-2",
    });
    expect(result.data?.postId).toBe("p");
  });
});

describe("reject with a reason, then delete", () => {
  it("offers delete only for rejected posts", () => {
    expect(socialActions({ status: "rejected" }).remove).toBe(true);
    expect(socialActions({ status: "draft" }).remove).toBe(false);
    expect(socialActions({ status: "approved" }).remove).toBe(false);
    expect(socialActions({ status: "published" }).remove).toBe(false);
  });

  it("sends the reason when rejecting and deletes with DELETE /social-posts/:id", async () => {
    const reply = {
      data: {
        post: {
          postId: "p1",
          title: "t",
          platforms: ["instagram"],
          status: "rejected",
          revision: "r2",
        },
      },
    };
    const post = vi.fn().mockResolvedValue(reply);
    const del = vi.fn().mockResolvedValue({ data: { deleted: true } });
    const service = createSocialPostsService({
      get: vi.fn(),
      post,
      patch: vi.fn(),
      put: vi.fn(),
      delete: del,
    });
    await service.review(
      { postId: "p1", revision: "r1" },
      "reject",
      "Off-brand picture",
    );
    expect(post).toHaveBeenCalledWith("/social-posts/p1/reject", {
      expectedRevision: "r1",
      note: "Off-brand picture",
    });
    const removed = await service.remove({ postId: "p1", revision: "r2" });
    expect(del).toHaveBeenCalledWith("/social-posts/p1?expectedRevision=r2");
    expect(removed.data).toBe(true);
    del.mockResolvedValueOnce({
      error: "no",
      code: "SOCIAL_POST_NOT_DELETABLE",
      status: 409,
    });
    expect((await service.remove({ postId: "p1", revision: "r2" })).code).toBe(
      "SOCIAL_POST_NOT_DELETABLE",
    );
  });
});

describe("publish failures", () => {
  it("explains Meta errors and keeps what Instagram said", () => {
    expect(
      socialErrorText({
        code: "META_UNAVAILABLE",
        error: "An unknown error has occurred.",
      }),
    ).toBe(
      'Instagram had a temporary problem and nothing was posted. Wait a minute, then try again. (Instagram said: "An unknown error has occurred.")',
    );
    expect(socialErrorText({ code: "REVISION_CONFLICT", error: "x" })).toMatch(
      /reloaded/,
    );
    expect(socialErrorText({ error: "Server said no" })).toBe("Server said no");
    expect(socialErrorText({})).toBe("That didn't work.");
  });

  it("shows a failed publish only on an approved post", () => {
    const instagram = normalizeSocialPost({
      postId: "p1",
      publishing: {
        instagram: {
          status: "failed",
          outcome: "not_sent",
          lastError: {
            code: "META_UNAVAILABLE",
            message: "An unknown error has occurred.",
            at: "2026-12-14T06:06:46.000Z",
          },
        },
      },
    })!.instagram!;
    expect(publishFailure({ status: "approved", instagram })).toMatchObject({
      code: "META_UNAVAILABLE",
      instagramSaid: "An unknown error has occurred.",
      at: "2026-12-14T06:06:46.000Z",
    });
    expect(publishFailure({ status: "published", instagram })).toBeNull();
    expect(
      publishFailure({
        status: "approved",
        instagram: { ...instagram, status: "pending" },
      }),
    ).toBeNull();
  });

  it("reads the time of the failed attempt", () => {
    const post = normalizeSocialPost({
      postId: "6b1f873168d381a5eab8501b",
      status: "approved",
      publishing: {
        instagram: {
          status: "failed",
          lastError: {
            code: "META_UNAVAILABLE",
            message: "x",
            at: "2026-12-14T06:06:46.000Z",
          },
        },
      },
    });
    expect(post?.instagram?.lastError?.at).toBe("2026-12-14T06:06:46.000Z");
  });

  it("reads V3 publish details: step, outcome, attempt, Meta error", () => {
    const post = normalizeSocialPost({
      postId: "p2",
      status: "approved",
      publishState: "failed",
      publishing: {
        instagram: {
          status: "failed",
          outcome: "failed",
          attempt: 2,
          lastError: {
            code: "CONTAINER_FAILED",
            message: "Instagram could not process the video (2207026): bad",
            at: "2026-12-14T06:00:00.000Z",
            retryable: false,
            step: "processing",
            httpStatus: 400,
            graphCode: 9004,
            graphSubcode: 2207026,
            fbtraceId: "AbC123",
            containerStatus: "ERROR",
            metaErrorCode: "2207026",
          },
        },
      },
    })!;
    expect(post.publishState).toBe("failed");
    expect(post.instagram).toMatchObject({ outcome: "failed", attempt: 2 });
    const failure = publishFailure({ ...post, format: "reel" })!;
    expect(failure.uncertain).toBe(false);
    expect(failure.kind).toBe("Reel");
    expect(failure.message).toMatch(/couldn't process the video/);
    expect(failure.message).not.toMatch(/picture/);
    expect(failure.instagramSaid).toMatch(/2207026/);
    expect(failure.details).toEqual(
      expect.arrayContaining([
        "Step: processing",
        "HTTP 400",
        "Meta code 9004 / subcode 2207026",
        "Container: ERROR (2207026)",
        "Trace id: AbC123",
      ]),
    );
    expect(failure.attempt).toBe(2);
  });

  it("shows an uncertain publish without offering a repost", () => {
    const post = normalizeSocialPost({
      postId: "p3",
      status: "approved",
      publishState: "uncertain",
      publishing: {
        instagram: {
          status: "failed",
          outcome: "uncertain",
          lastError: { code: "PUBLISH_UNCERTAIN", message: "timeout" },
        },
      },
    })!;
    const failure = publishFailure(post)!;
    expect(failure.uncertain).toBe(true);
    expect(failure.message).toMatch(/don't post it again/);
  });

  it("shows a failed Reel schedule as a failure too", () => {
    const post = normalizeSocialPost({
      postId: "p4",
      status: "approved",
      format: "reel",
      reel: { config: {}, render: { status: "ready" } },
      publishSchedule: {
        state: "failed",
        mode: "now",
        attempts: 3,
        lastError: { code: "META_UNAVAILABLE", message: "down" },
      },
    })!;
    expect(publishFailure(post)).toMatchObject({
      code: "META_UNAVAILABLE",
      kind: "Reel",
      uncertain: false,
    });
  });

  it("ignores an unknown publishState and says Posted only when verified", () => {
    expect(
      normalizeSocialPost({ postId: "p5", publishState: "weird" })!
        .publishState,
    ).toBeNull();
    expect(
      publishOutcomeToast({
        status: "published",
        publishState: "verified",
        instagram: null,
      }),
    ).toEqual(["Posted to Instagram.", "success"]);
    expect(
      publishOutcomeToast({
        status: "publishing",
        publishState: "processing",
        instagram: null,
      })[0],
    ).not.toMatch(/Posted/);
    expect(
      publishOutcomeToast({
        status: "approved",
        publishState: "uncertain",
        instagram: null,
      })[0],
    ).toMatch(/being checked/);
  });
});

describe("needsReviewReason", () => {
  it("reads the server's NEEDS REVIEW prefix and ignores other notes", () => {
    expect(
      needsReviewReason("NEEDS REVIEW: slide 2 reuses slide 1's photo"),
    ).toBe("slide 2 reuses slide 1's photo");
    expect(needsReviewReason("NEEDS REVIEW:")).toMatch(/before approving/);
    expect(needsReviewReason("Made by Blog Automation")).toBeNull();
    expect(needsReviewReason(null)).toBeNull();
  });
});
