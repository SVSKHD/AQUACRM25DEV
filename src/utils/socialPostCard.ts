// What a Social Posts card shows besides the picture: the small status
// badges (the same ones, in the same order, as the classic card) and the
// post's stages for the new UI's pipeline strip. Read-only views of the post.
import {
  PUBLISH_STATE_LABELS,
  publishFailure,
  type SocialPost,
} from "./socialPosts";
import { SLOT_LABELS, STORY_LABELS, THREADS_LABELS } from "./socialV2";
import { RENDER_LABELS, SCHEDULE_LABELS, istLabel } from "./socialReels";
import { YOUTUBE_LABELS } from "./youtube";

export type CardTone = "good" | "warn" | "bad" | "info" | "neutral" | "accent";

export type CardBadge = { key: string; label: string; tone: CardTone };

const stateTone = (state: string, done: string): CardTone =>
  state === done
    ? "good"
    : state === "failed" || state === "uncertain"
      ? "bad"
      : "info";

export const postBadges = (post: SocialPost): CardBadge[] => {
  const badges: CardBadge[] = [];
  const failure = publishFailure(post);
  if (failure)
    badges.push(
      failure.uncertain
        ? {
            key: "failure",
            label: "Checking with Instagram · don't repost",
            tone: "warn",
          }
        : {
            key: "failure",
            label: "Posting failed · open to retry",
            tone: "bad",
          },
    );
  if (
    post.publishState &&
    ["queued", "processing", "publishing"].includes(post.publishState)
  )
    badges.push({
      key: "publish",
      label: PUBLISH_STATE_LABELS[post.publishState],
      tone: "info",
    });
  if (post.campaign?.slot)
    badges.push({
      key: "slot",
      label: SLOT_LABELS[post.campaign.slot] || post.campaign.slot,
      tone: "neutral",
    });
  if (post.format === "reel")
    badges.push({
      key: "reel",
      // An imported (MCP) video is never rendered here: say where it came from.
      label: `Reel${
        post.reel?.external
          ? " · Imported video"
          : post.reel?.render.status
            ? ` · ${RENDER_LABELS[post.reel.render.status]}`
            : ""
      }`,
      tone: "accent",
    });
  // Published (or about to be) by a trusted MCP client, not by a person.
  if (post.publishMode.mode !== "manual" || post.publishSchedule?.auto)
    badges.push({
      key: "auto",
      label: `Automatic${
        post.publishSchedule?.client ? ` · ${post.publishSchedule.client}` : ""
      }`,
      tone: "accent",
    });
  if (post.publishSchedule && post.publishSchedule.state !== "cancelled")
    badges.push({
      key: "schedule",
      label: `${
        SCHEDULE_LABELS[post.publishSchedule.state] ||
        post.publishSchedule.state
      }${
        post.publishSchedule.state === "scheduled" && post.publishSchedule.at
          ? ` · ${istLabel(post.publishSchedule.at)}`
          : ""
      }`,
      tone: "info",
    });
  if (post.story && post.story.state !== "skipped")
    badges.push({
      key: "story",
      label: STORY_LABELS[post.story.state] || post.story.state,
      tone: stateTone(post.story.state, "verified"),
    });
  if (post.threads && post.threads.state !== "skipped")
    badges.push({
      key: "threads",
      label: THREADS_LABELS[post.threads.state] || post.threads.state,
      tone: stateTone(post.threads.state, "published"),
    });
  if (post.youtube && post.youtube.state !== "skipped")
    badges.push({
      key: "youtube",
      label: YOUTUBE_LABELS[post.youtube.state],
      tone: stateTone(post.youtube.state, "published"),
    });
  return badges;
};

export type StageState = "done" | "current" | "working" | "failed" | "todo";
export type PostStage = { key: string; label: string; state: StageState };

/**
 * Drafted → (Video, for Reels) → Approved → Posted, from the post's real
 * status. "working" means the server is busy on that step right now (a
 * render, a publish); "current" means it waits for a person.
 */
export const postStages = (post: SocialPost): PostStage[] => {
  const isReel = post.format === "reel";
  const render = post.reel?.render.status || null;
  const failure = publishFailure(post);
  const posting =
    post.status === "publishing" ||
    post.publishSchedule?.state === "publishing" ||
    (post.publishState !== null &&
      ["queued", "processing", "publishing", "rendering"].includes(
        post.publishState,
      ));
  const approvedOrLater =
    post.status === "approved" ||
    post.status === "published" ||
    post.status === "publishing";

  const stages: PostStage[] = [
    { key: "drafted", label: "Drafted", state: "done" },
  ];
  if (isReel) {
    const ready = post.reel?.ready === true || render === "ready";
    stages.push({
      key: "video",
      label: "Video",
      state: ready
        ? "done"
        : render === "failed"
          ? "failed"
          : render === "queued" || render === "rendering"
            ? "working"
            : "current",
    });
  }
  const videoBlocks = isReel && stages[1].state !== "done";
  stages.push({
    key: "approved",
    label: post.status === "rejected" ? "Rejected" : "Approved",
    state:
      post.status === "rejected"
        ? "failed"
        : approvedOrLater
          ? "done"
          : videoBlocks
            ? "todo"
            : "current",
  });
  stages.push({
    key: "posted",
    label: "Posted",
    state:
      post.status === "published"
        ? "done"
        : !approvedOrLater
          ? "todo"
          : failure && !failure.uncertain
            ? "failed"
            : posting || failure?.uncertain
              ? "working"
              : "current",
  });
  return stages;
};

/** "2 of 3 steps done" for screen readers and the strip's title. */
export const stagesSummary = (stages: PostStage[]) => {
  const done = stages.filter((stage) => stage.state === "done").length;
  const failed = stages.find((stage) => stage.state === "failed");
  const active = stages.find(
    (stage) => stage.state === "working" || stage.state === "current",
  );
  return `${done} of ${stages.length} steps done${
    failed
      ? `; ${failed.label.toLowerCase()} failed`
      : active
        ? `; ${active.state === "working" ? "working on" : "next:"} ${active.label.toLowerCase()}`
        : ""
  }`;
};
