import { api, type ApiResponse } from "./api";
import {
  normalizeSocialPost,
  normalizeSocialPostList,
  type SocialPost,
  type SocialPostList,
} from "../utils/socialPosts";

// /v1/crm/social-posts: review of social post drafts. social.read: list and
// get; social.manage: edit; social.review: approve and reject; publish also
// needs instagram.publish. Calls never throw. Every write sends the
// revision the screen showed, so two reviewers can't overwrite each other.

type Transport = Pick<typeof api, "get" | "post" | "patch">;
type Envelope = Record<string, unknown>;
export type Result<T> = Pick<
  ApiResponse<T>,
  "data" | "error" | "status" | "code" | "details"
>;

const failure = <T>(response: ApiResponse<unknown>): Result<T> => ({
  error: response.error,
  status: response.status,
  code: response.code,
  details: response.details,
});

const postFrom = (response: ApiResponse<Envelope>): Result<SocialPost> => {
  if (response.error) return failure(response);
  const post = normalizeSocialPost(response.data?.post);
  return post
    ? { data: post }
    : { error: "The server sent an unexpected response." };
};

export type SocialEdit = Partial<
  Pick<SocialPost, "title" | "caption" | "altText" | "notes">
>;

export const createSocialPostsService = (transport: Transport = api) => ({
  async list({
    status,
    page = 1,
    limit = 20,
  }: { status?: string; page?: number; limit?: number } = {}): Promise<
    Result<SocialPostList>
  > {
    const query = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      ...(status ? { status } : {}),
    });
    const response = await transport.get<Envelope>(`/social-posts?${query}`);
    if (response.error) return failure(response);
    return { data: normalizeSocialPostList(response.data) };
  },

  async get(postId: string): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.get<Envelope>(
        `/social-posts/${encodeURIComponent(postId)}`,
      ),
    );
  },

  async edit(
    post: Pick<SocialPost, "postId" | "revision">,
    fields: SocialEdit,
  ): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.patch<Envelope>(
        `/social-posts/${encodeURIComponent(post.postId)}`,
        { ...fields, expectedRevision: post.revision },
      ),
    );
  },

  async review(
    post: Pick<SocialPost, "postId" | "revision">,
    decision: "approve" | "reject",
    note?: string,
  ): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.post<Envelope>(
        `/social-posts/${encodeURIComponent(post.postId)}/${decision}`,
        { expectedRevision: post.revision, ...(note ? { note } : {}) },
      ),
    );
  },

  // Posts an APPROVED post to Instagram. Only from an explicit staff click.
  async publish(
    post: Pick<SocialPost, "postId" | "revision">,
  ): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.post<Envelope>(
        `/social-posts/${encodeURIComponent(post.postId)}/publish`,
        { expectedRevision: post.revision },
      ),
    );
  },
});

export const socialPostsService = createSocialPostsService();
