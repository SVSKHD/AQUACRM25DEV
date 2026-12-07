import { describe, expect, it, vi } from "vitest";
import {
  normalizeSocialPost,
  normalizeSocialPostList,
  socialActions,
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
    });
    expect(socialActions({ status: "approved" }).publish).toBe(true);
    expect(socialActions({ status: "published" })).toEqual({
      edit: false,
      approve: false,
      reject: false,
      publish: false,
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
