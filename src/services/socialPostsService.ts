import { api, type ApiResponse } from "./api";
import {
  normalizeSocialPost,
  normalizeSocialPostList,
  type SocialPost,
  type SocialPostList,
} from "../utils/socialPosts";
import {
  normalizeAudio,
  normalizeAudioList,
  normalizeUploadTicket,
  type AudioUploadTicket,
  type AudioMode,
  type ReelAudioClip,
  type ReelConfig,
  type SocialAudio,
} from "../utils/socialReels";
import {
  normalizeAureonCategories,
  normalizeAureonRecommendations,
  normalizeAureonStatus,
  normalizeAureonTrack,
  normalizeAureonTrackPage,
  type AureonCategory,
  type AureonRecommendation,
  type AureonStatus,
  type AureonTrack,
  type AureonTrackPage,
  type ReelMusic,
} from "../utils/aureonMusic";
import {
  normalizeSlidePreviews,
  slidesPayload,
  type SlidePreviews,
  type SlidesDraft,
} from "../utils/reelSlides";
import {
  normalizeAudioHealth,
  normalizeMaintenanceReport,
  normalizeRecommendations,
  type AudioHealth,
  type AudioMaintenanceReport,
  type AudioRecommendation,
} from "../utils/socialV2";

// /v1/crm/social-posts: review of social post drafts. social.read: list and
// get; social.manage: edit; social.review: approve and reject; publish also
// needs instagram.publish. Calls never throw. Every write sends the
// revision the screen showed, so two reviewers can't overwrite each other.

type Transport = Pick<typeof api, "get" | "post" | "patch" | "put" | "delete">;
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

const audioFrom = (response: ApiResponse<Envelope>): Result<SocialAudio> => {
  if (response.error) return failure(response);
  const audio = normalizeAudio(response.data?.audio);
  return audio
    ? { data: audio }
    : { error: "The server sent an unexpected response." };
};

const postPath = (postId: string, rest = "") =>
  `/social-posts/${encodeURIComponent(postId)}${rest}`;

export type AudioDetails = {
  title: string;
  category: string;
  artist?: string;
  licence?: string;
  notes?: string;
  tags?: string[];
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

  // --- Reels -----------------------------------------------------------------

  // Saves the Reel settings; the server queues the video (and drops the
  // approval and any schedule when something changed).
  // audioMode (V3): automatic = the server picks a licensed track for the
  // topic when the config has none, and makes a silent Reel when none fits;
  // manual = the config's track; none = an intentional silent Reel.
  // autoAudio (older form of automatic) = drop the config's track and let
  // the server pick one.
  async saveReel(
    post: Pick<SocialPost, "postId" | "revision">,
    config: ReelConfig,
    {
      autoAudio = false,
      audioMode,
    }: { autoAudio?: boolean; audioMode?: AudioMode } = {},
  ): Promise<Result<SocialPost>> {
    let body: Record<string, unknown> = autoAudio
      ? { ...config, audio: null, autoAudio: true }
      : { ...config };
    if (audioMode) {
      body = { ...body, audioMode };
      if (audioMode === "none") body.audio = null;
      if (audioMode === "automatic" && !body.audio) body.autoAudio = true;
    }
    return postFrom(
      await transport.put<Envelope>(postPath(post.postId, "/reel"), {
        expectedRevision: post.revision,
        config: body,
      }),
    );
  },

  // Slide Reels: the edited slides (words, order, durations, motions,
  // transition) are saved with the audio choice in one PUT /reel, which
  // re-renders the video and drops the approval like any Reel change.
  async saveSlideReel(
    post: Pick<SocialPost, "postId" | "revision">,
    draft: SlidesDraft,
    {
      audioMode,
      audio,
      music = null,
    }: {
      audioMode: AudioMode;
      audio: ReelAudioClip | null;
      /** An Aureon Music pick (manual mode, instead of a library clip). */
      music?: ReelMusic | null;
    },
  ): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.put<Envelope>(postPath(post.postId, "/reel"), {
        expectedRevision: post.revision,
        config: {
          ...slidesPayload(draft),
          audioMode,
          audio: audioMode === "manual" ? audio : null,
          ...(audioMode === "manual" && !audio && music ? { music } : {}),
          ...(audioMode === "automatic" && !audio ? { autoAudio: true } : {}),
        },
      }),
    );
  },

  // Finished slides (half size) for unsaved edits, with their checks.
  // Nothing is saved.
  async previewSlides(
    postId: string,
    draft: SlidesDraft,
  ): Promise<Result<SlidePreviews>> {
    const { slides, transition } = slidesPayload(draft);
    const response = await transport.post<Envelope>(
      postPath(postId, "/reel/slides/preview"),
      { slides, transition },
    );
    if (response.error) return failure(response);
    const previews = normalizeSlidePreviews(response.data);
    return previews
      ? { data: previews }
      : { error: "The server sent an unexpected response." };
  },

  // A new picture for one slide: detail / reuse are free crops of slide
  // 1's photo; photo is one paid GPT Image picture (requestId makes a
  // resend free), checked before it is used. Saved at once (re-renders).
  async setSlideArt(
    post: Pick<SocialPost, "postId" | "revision">,
    slideId: string,
    {
      source,
      scene,
      requestId,
    }: {
      source: "detail" | "reuse" | "photo";
      scene?: string;
      requestId?: string;
    },
  ): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.post<Envelope>(
        postPath(
          post.postId,
          `/reel/slides/${encodeURIComponent(slideId)}/art`,
        ),
        {
          expectedRevision: post.revision,
          source,
          ...(scene ? { scene } : {}),
          ...(requestId ? { requestId } : {}),
        },
      ),
    );
  },

  // Single picture ⇄ slides; each keeps its settings for the way back.
  async setReelMode(
    post: Pick<SocialPost, "postId" | "revision">,
    mode: "single" | "slides",
  ): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.put<Envelope>(postPath(post.postId, "/reel/mode"), {
        expectedRevision: post.revision,
        mode,
      }),
    );
  },

  async rerenderReel(
    post: Pick<SocialPost, "postId" | "revision">,
  ): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.post<Envelope>(postPath(post.postId, "/reel/render"), {
        expectedRevision: post.revision,
      }),
    );
  },

  // Post as a picture, no video: drops the Reel settings and video; 9:16
  // Reel artwork gets a 4:5 version made on the server.
  async usePicture(
    post: Pick<SocialPost, "postId" | "revision">,
  ): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.post<Envelope>(postPath(post.postId, "/picture"), {
        expectedRevision: post.revision,
      }),
    );
  },

  async removeReel(
    post: Pick<SocialPost, "postId" | "revision">,
  ): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.delete<Envelope>(
        postPath(
          post.postId,
          `/reel?expectedRevision=${encodeURIComponent(post.revision)}`,
        ),
      ),
    );
  },

  // --- Social SEO and Story ---------------------------------------------------

  // Researches hashtags for the post (Meta API when allowed, else labelled
  // topic suggestions). Saved on the post; the caption is not changed.
  async researchSeo(postId: string): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.post<Envelope>(postPath(postId, "/seo"), {}),
    );
  },

  // Retries only the Story of a published Reel (failed or uncertain).
  async retryStory(postId: string): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.post<Envelope>(postPath(postId, "/story/retry"), {}),
    );
  },

  // Sets the post's "also post to the Story" tick before it is published:
  // true/false, or null to follow the setting. Refused once published.
  async setStoryOption(
    postId: string,
    enabled: boolean | null,
  ): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.put<Envelope>(postPath(postId, "/story-option"), {
        enabled,
      }),
    );
  },

  // --- Threads cross-post -------------------------------------------------------

  // "Also post to Threads" tick before publishing (true/false, or null to
  // follow Blog Automation → Settings social.threads.crossPost).
  async setThreadsOption(
    postId: string,
    enabled: boolean | null,
  ): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.put<Envelope>(postPath(postId, "/threads-option"), {
        enabled,
      }),
    );
  },

  // Post to Threads / Try again for a published post (never Instagram).
  async retryThreads(postId: string): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.post<Envelope>(postPath(postId, "/threads/retry"), {}),
    );
  },

  // Gives up on Threads for this post so its temporary media can be cleaned.
  async skipThreads(postId: string): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.post<Envelope>(postPath(postId, "/threads/skip"), {}),
    );
  },

  // --- YouTube Shorts ------------------------------------------------------
  // The tick (true / false / null = the platforms list) and the metadata,
  // before the upload starts.
  async setYoutubeOptions(
    post: Pick<SocialPost, "postId" | "revision">,
    changes: { enabled?: boolean | null; youtube?: Record<string, unknown> },
  ): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.put<Envelope>(postPath(post.postId, "/youtube"), {
        expectedRevision: post.revision,
        ...changes,
      }),
    );
  },

  // Try the YouTube upload again (never Instagram or Threads).
  async retryYoutube(postId: string): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.post<Envelope>(postPath(postId, "/youtube/retry"), {}),
    );
  },

  async skipYoutube(postId: string): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.post<Envelope>(postPath(postId, "/youtube/skip"), {}),
    );
  },

  // --- Publish now / Schedule --------------------------------------------------

  // at: UTC ISO time, or null for Publish now. Again on a scheduled post =
  // reschedule. Only from an explicit staff click.
  async schedule(
    post: Pick<SocialPost, "postId" | "revision">,
    at: string | null,
  ): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.post<Envelope>(postPath(post.postId, "/schedule"), {
        expectedRevision: post.revision,
        at,
      }),
    );
  },

  // Imported Reels: the server's logo overlay on/off (switches between the
  // stored versions; nothing is rendered again). A changed video needs
  // approval again.
  async setReelOverlay(
    post: Pick<SocialPost, "postId" | "revision">,
    enabled: boolean,
  ): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.put<Envelope>(postPath(post.postId, "/reel/overlay"), {
        expectedRevision: post.revision,
        enabled,
      }),
    );
  },

  // An automatically published post back to manual approval (cancels its
  // automatic publish; the post returns to draft).
  async manualPublishing(
    post: Pick<SocialPost, "postId" | "revision">,
  ): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.post<Envelope>(
        postPath(post.postId, "/publish-mode/manual"),
        { expectedRevision: post.revision },
      ),
    );
  },

  async cancelSchedule(
    post: Pick<SocialPost, "postId" | "revision">,
  ): Promise<Result<SocialPost>> {
    return postFrom(
      await transport.delete<Envelope>(
        postPath(
          post.postId,
          `/schedule?expectedRevision=${encodeURIComponent(post.revision)}`,
        ),
      ),
    );
  },

  // --- Audio Library -------------------------------------------------------------

  async listAudio(): Promise<
    Result<{ audio: SocialAudio[]; maxBytes: number }>
  > {
    const response = await transport.get<Envelope>("/social-posts/audio");
    if (response.error) return failure(response);
    return { data: normalizeAudioList(response.data) };
  },

  async audioUploadTicket(): Promise<Result<AudioUploadTicket>> {
    const response = await transport.post<Envelope>(
      "/social-posts/audio/uploads",
      {},
    );
    if (response.error) return failure(response);
    const ticket = normalizeUploadTicket(response.data);
    return ticket
      ? { data: ticket }
      : { error: "The server sent an unexpected upload ticket." };
  },

  async registerAudio(
    publicId: string,
    details: AudioDetails,
  ): Promise<Result<SocialAudio>> {
    return audioFrom(
      await transport.post<Envelope>("/social-posts/audio", {
        publicId,
        ...details,
        licenceConfirmed: true,
      }),
    );
  },

  // Imports a licensed track from a trusted https link (hosts allowed in
  // Blog Automation → Settings). Same track twice → the existing one.
  async importAudio(
    url: string,
    details: AudioDetails,
  ): Promise<Result<SocialAudio>> {
    return audioFrom(
      await transport.post<Envelope>("/social-posts/audio/import", {
        url,
        ...details,
        licenceConfirmed: true,
      }),
    );
  },

  async audioRecommendations(
    topic: string,
  ): Promise<Result<AudioRecommendation[]>> {
    const response = await transport.get<Envelope>(
      `/social-posts/audio/recommendations?topic=${encodeURIComponent(topic.slice(0, 300))}`,
    );
    if (response.error) return failure(response);
    return { data: normalizeRecommendations(response.data) };
  },

  // --- Aureon Music (the server holds the key; previews are signed links
  // on our API) ---------------------------------------------------------------

  async aureonStatus(): Promise<Result<AureonStatus>> {
    const response = await transport.get<Envelope>(
      "/social-posts/audio/aureon/status",
    );
    if (response.error) return failure(response);
    const status = normalizeAureonStatus(response.data);
    return status
      ? { data: status }
      : { error: "The server sent an unexpected response." };
  },

  async aureonCategories(): Promise<Result<AureonCategory[]>> {
    const response = await transport.get<Envelope>(
      "/social-posts/audio/aureon/categories",
    );
    if (response.error) return failure(response);
    return { data: normalizeAureonCategories(response.data) };
  },

  async aureonTracks(
    filters: {
      q?: string;
      category?: string;
      mood?: string;
      instrumental?: boolean;
      maxDurationSec?: number;
      page?: number;
      pageSize?: number;
    } = {},
  ): Promise<Result<AureonTrackPage>> {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(filters))
      if (value !== undefined && value !== "") query.set(key, String(value));
    const response = await transport.get<Envelope>(
      `/social-posts/audio/aureon/tracks?${query}`,
    );
    if (response.error) return failure(response);
    return { data: normalizeAureonTrackPage(response.data) };
  },

  async aureonTrack(trackId: string): Promise<Result<AureonTrack>> {
    const response = await transport.get<Envelope>(
      `/social-posts/audio/aureon/tracks/${encodeURIComponent(trackId)}`,
    );
    if (response.error) return failure(response);
    const track = normalizeAureonTrack(response.data?.track);
    return track
      ? { data: track }
      : { error: "The server sent an unexpected response." };
  },

  // Aureon's suggestions for a post (topic, caption, mood, video length).
  // Nothing is rendered or paid for.
  async aureonRecommend(input: {
    postId?: string;
    topic?: string;
    mood?: string;
    durationSec?: number;
  }): Promise<Result<AureonRecommendation[]>> {
    const response = await transport.post<Envelope>(
      "/social-posts/audio/aureon/recommend",
      input,
    );
    if (response.error) return failure(response);
    return { data: normalizeAureonRecommendations(response.data) };
  },

  async audioHealth(): Promise<Result<AudioHealth>> {
    const response = await transport.get<Envelope>(
      "/social-posts/audio/health",
    );
    if (response.error) return failure(response);
    const health = normalizeAudioHealth(response.data);
    return health
      ? { data: health }
      : { error: "The server sent an unexpected response." };
  },

  // Copies Cloudinary-only tracks to Aureon (nothing deleted) or releases
  // Cloudinary copies already verified on Aureon. Dry run unless dryRun
  // is false (an explicit, confirmed click).
  async audioMaintenance(
    action: "migrate" | "release-cloudinary",
    dryRun: boolean,
  ): Promise<Result<AudioMaintenanceReport>> {
    const response = await transport.post<Envelope>(
      `/social-posts/audio/${action}`,
      { dryRun },
    );
    if (response.error) return failure(response);
    const report = normalizeMaintenanceReport(response.data);
    return report
      ? { data: report }
      : { error: "The server sent an unexpected response." };
  },

  async updateAudio(
    audioId: string,
    details: Partial<AudioDetails>,
  ): Promise<Result<SocialAudio>> {
    return audioFrom(
      await transport.patch<Envelope>(
        `/social-posts/audio/${encodeURIComponent(audioId)}`,
        details,
      ),
    );
  },

  // Deletes a REJECTED post (the server refuses any other status).
  async remove(
    post: Pick<SocialPost, "postId" | "revision">,
  ): Promise<Result<true>> {
    const response = await transport.delete<Envelope>(
      postPath(
        post.postId,
        `?expectedRevision=${encodeURIComponent(post.revision)}`,
      ),
    );
    if (response.error) return failure(response);
    return { data: true };
  },

  async removeAudio(audioId: string): Promise<Result<true>> {
    const response = await transport.delete<Envelope>(
      `/social-posts/audio/${encodeURIComponent(audioId)}`,
    );
    if (response.error) return failure(response);
    return { data: true };
  },
});

// Sends the file straight to Cloudinary with the server's one-time signed
// fields (the API secret never reaches the browser). Resolves with an
// error message instead of throwing.
export const uploadToStorage = (
  ticket: AudioUploadTicket,
  file: File,
  {
    onProgress,
    signal,
  }: { onProgress?: (fraction: number) => void; signal?: AbortSignal } = {},
): Promise<{ ok: true } | { ok: false; error: string }> =>
  new Promise((resolve) => {
    const form = new FormData();
    for (const [key, value] of Object.entries(ticket.fields))
      form.append(key, value);
    form.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", ticket.uploadUrl);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({ ok: true });
        return;
      }
      let message = `Upload failed (${xhr.status})`;
      try {
        const body = JSON.parse(xhr.responseText);
        if (body?.error?.message) message = String(body.error.message);
      } catch {
        // keep the status message
      }
      resolve({ ok: false, error: message });
    };
    xhr.onerror = () =>
      resolve({ ok: false, error: "Network error while uploading" });
    xhr.onabort = () => resolve({ ok: false, error: "Upload cancelled" });
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(form);
  });

export const socialPostsService = createSocialPostsService();
