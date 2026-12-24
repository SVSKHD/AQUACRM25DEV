import { describe, expect, it } from "vitest";
import { normalizeSocialPost, type SocialPost } from "./socialPosts";
import { postBadges, postStages, stagesSummary } from "./socialPostCard";

const make = (extra: Record<string, unknown> = {}): SocialPost =>
  normalizeSocialPost({
    postId: "p1",
    title: "Softener tips",
    platforms: ["instagram"],
    status: "draft",
    caption: "Hook",
    revision: "r1",
    ...extra,
  })!;

const states = (post: SocialPost) =>
  postStages(post).map((stage) => `${stage.key}:${stage.state}`);

describe("social post card", () => {
  it("walks a picture post from draft to posted", () => {
    expect(states(make())).toEqual([
      "drafted:done",
      "approved:current",
      "posted:todo",
    ]);
    expect(states(make({ status: "approved" }))).toEqual([
      "drafted:done",
      "approved:done",
      "posted:current",
    ]);
    expect(states(make({ status: "published" }))).toEqual([
      "drafted:done",
      "approved:done",
      "posted:done",
    ]);
  });

  it("marks a rejected post and a failed publish as failed", () => {
    const rejected = postStages(make({ status: "rejected" }));
    expect(rejected[1]).toEqual({
      key: "approved",
      label: "Rejected",
      state: "failed",
    });
    const failed = make({
      status: "approved",
      publishing: {
        instagram: {
          status: "failed",
          lastError: { code: "INSTAGRAM_ERROR", message: "x" },
        },
      },
    });
    expect(states(failed)[2]).toBe("posted:failed");
    expect(postBadges(failed)[0]).toMatchObject({
      key: "failure",
      tone: "bad",
    });
    expect(stagesSummary(postStages(failed))).toBe(
      "2 of 3 steps done; posted failed",
    );
  });

  it("adds the video step for Reels and waits on it before approval", () => {
    const post = make({ format: "reel" });
    post.reel = {
      ...(post.reel ?? ({} as NonNullable<SocialPost["reel"]>)),
      ready: false,
      render: { status: "rendering" } as NonNullable<
        SocialPost["reel"]
      >["render"],
    } as NonNullable<SocialPost["reel"]>;
    expect(states(post)).toEqual([
      "drafted:done",
      "video:working",
      "approved:todo",
      "posted:todo",
    ]);
    expect(stagesSummary(postStages(post))).toBe(
      "1 of 4 steps done; working on video",
    );
    expect(postBadges(post).map((badge) => badge.key)).toEqual(["reel"]);
  });

  it("labels a Reel imported through MCP and counts its video as done (approval is next)", () => {
    const post = make({
      format: "reel",
      reel: {
        ready: true,
        render: { status: "ready" },
        video: { url: "https://example.test/reel.mp4" },
        external: { sourceSha256: "a".repeat(64), client: "Claude Code" },
      },
    });
    expect(postBadges(post).find((b) => b.key === "reel")?.label).toBe(
      "Reel · Imported video",
    );
    expect(states(post)).toEqual([
      "drafted:done",
      "video:done",
      "approved:current",
      "posted:todo",
    ]);
  });

  it("marks automatically published posts, before the schedule badge", () => {
    const auto = make({
      status: "approved",
      publishMode: { mode: "auto_scheduled", at: "2026-12-25T05:00:00.000Z" },
      publishSchedule: {
        state: "scheduled",
        mode: "later",
        at: "2026-12-25T05:00:00.000Z",
        auto: true,
        client: "Claude Code",
      },
    });
    const keys = postBadges(auto).map((b) => b.key);
    expect(keys.indexOf("auto")).toBeLessThan(keys.indexOf("schedule"));
    expect(postBadges(auto).find((b) => b.key === "auto")?.label).toBe(
      "Automatic · Claude Code",
    );
    expect(postBadges(make()).some((b) => b.key === "auto")).toBe(false);
  });
});
