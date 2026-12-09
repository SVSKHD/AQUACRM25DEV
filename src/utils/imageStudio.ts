import { extractArrayPayload } from "./apiPayload";
import { normalizeBoardJob, statusLabel, type BoardJob } from "./contentBoard";

// Blog Automation → Image studio. "Generate" queues one post: Claude writes
// the concept (headline, scene, caption), OpenAI GPT Image makes the photo
// from that same scene, the real Aquakart logo goes on top and it waits in
// Social Posts for approval. Server: /content-automation/studio
// (AQUAKARTBACKEND feat/image-studio).

type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);
const str = (value: unknown) =>
  typeof value === "string" && value ? value : null;

export type StudioConcept = {
  eyebrow: string | null;
  headline: string | null;
  subline: string | null;
  scene: string | null;
  caption: string | null;
  altText: string | null;
  model: string | null;
};

export type StudioActions = {
  retry: boolean;
  cancel: boolean;
  runNow: boolean;
  requeue: boolean;
  sameConcept: boolean;
};

export type StudioJob = BoardJob & {
  studioTopic: string | null;
  blogTitle: string | null;
  note: string | null;
  requestedBy: string | null;
  fromJob: string | null;
  sameConcept: boolean;
  concept: StudioConcept | null;
  photoUrl: string | null;
  imageModel: string | null;
  costUsd: number | null;
  finalUrl: string | null;
  createdAt: string | null;
  actions: StudioActions;
};

export type StudioList = { jobs: StudioJob[]; maxQueued: number; size: string };

export type StudioRequestResult = {
  created: boolean;
  job: StudioJob | null;
  estimateUsd: number | null;
  runStarted: boolean | null;
};

export type RequeueMode = "same_concept" | "new_concept";

export type StudioForm = { topic: string; blogId: string; note: string };

export const MAX_TOPIC = 300;
export const MAX_NOTE = 500;

const concept = (raw: unknown): StudioConcept | null =>
  isObject(raw)
    ? {
        eyebrow: str(raw.eyebrow),
        headline: str(raw.headline),
        subline: str(raw.subline),
        scene: str(raw.scene),
        caption: str(raw.caption),
        altText: str(raw.altText),
        model: str(raw.model),
      }
    : null;

export const normalizeStudioJob = (raw: unknown): StudioJob | null => {
  const base = normalizeBoardJob(raw);
  if (!base || !isObject(raw)) return null;
  const actions = isObject(raw.actions) ? raw.actions : {};
  return {
    ...base,
    studioTopic: str(raw.topic),
    blogTitle: str(raw.blogTitle),
    note: str(raw.note),
    requestedBy: str(raw.requestedBy),
    fromJob: str(raw.fromJob),
    sameConcept: raw.sameConcept === true,
    concept: concept(raw.concept),
    photoUrl: str(raw.photoUrl),
    imageModel: str(raw.imageModel),
    costUsd: typeof raw.costUsd === "number" ? raw.costUsd : null,
    finalUrl: str(raw.finalUrl),
    createdAt: str(raw.createdAt),
    actions: {
      retry: actions.retry === true,
      cancel: actions.cancel === true,
      runNow: actions.runNow === true,
      requeue: actions.requeue === true,
      sameConcept: actions.sameConcept === true,
    },
  };
};

export const normalizeStudioList = (raw: unknown): StudioList => {
  const value = isObject(raw) ? raw : {};
  return {
    jobs: (Array.isArray(value.jobs) ? value.jobs : [])
      .map(normalizeStudioJob)
      .filter((job): job is StudioJob => job !== null),
    maxQueued: typeof value.maxQueued === "number" ? value.maxQueued : 5,
    size: str(value.size) || "1024x1024",
  };
};

export const normalizeStudioResult = (raw: unknown): StudioRequestResult => {
  const value = isObject(raw) ? raw : {};
  const run = isObject(value.run) ? value.run : null;
  return {
    created: value.created === true,
    job: normalizeStudioJob(value.job),
    estimateUsd:
      typeof value.estimateUsd === "number" ? value.estimateUsd : null,
    runStarted: run ? run.started === true : null,
  };
};

// Checks mirroring the server (field names match its `details`).
export const validateStudioForm = (form: StudioForm) => {
  const errors: Partial<Record<keyof StudioForm, string>> = {};
  const topic = form.topic.trim();
  if (!topic && !form.blogId) errors.topic = "Enter a topic or pick a blog";
  if (topic.length > MAX_TOPIC)
    errors.topic = `At most ${MAX_TOPIC} characters`;
  if (form.note.trim().length > MAX_NOTE)
    errors.note = `At most ${MAX_NOTE} characters`;
  return errors;
};

// One id per Generate press: sending it twice never queues twice.
export const newRequestId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

export const studioStatusLabel = (job: Pick<StudioJob, "status">) =>
  job.status === "drafted"
    ? "Ready for approval"
    : job.status === "skipped"
      ? "Cancelled"
      : job.status === "text_ready"
        ? "Concept ready"
        : job.status === "image_raw"
          ? "Photo made"
          : job.status === "image_branded"
            ? "Logo added"
            : statusLabel(job.status);

export const STUDIO_STEPS = [
  "Queued",
  "Concept",
  "GPT photo",
  "Logo",
  "Checked",
  "Draft",
] as const;

export const STUDIO_ERRORS: Record<string, string> = {
  AUTOMATION_OFF:
    "Automation is off. Turn it on in Blog Automation → Settings first.",
  PENDING_CONFIGURATION:
    "GPT Image isn't ready. Check Settings → Image generation.",
  BUDGET_EXCEEDED: "Not enough image budget left for another picture.",
  DAILY_LIMIT: "Today's picture limit is used up. Try again tomorrow.",
  QUEUE_FULL: "Too many studio posts are waiting. Let them finish first.",
  STILL_QUEUED: "This post is still in the queue.",
  NO_CONCEPT: "This post has no concept yet. Use New concept instead.",
  JOB_NOT_FOUND: "This post no longer exists.",
  INVALID_REQUEST: "Check the form.",
};

export type StudioBlogOption = { id: string; title: string; status: string };

// Blogs for the "From a blog" picker. GET /all-blogs answers
// { success, data: [...] }; older shapes ({ blogs }, a bare list) still work.
export const normalizeStudioBlogs = (raw: unknown): StudioBlogOption[] => {
  const body = raw as { blogs?: unknown } | null;
  const rows: unknown[] = Array.isArray(body?.blogs)
    ? (body.blogs as unknown[])
    : extractArrayPayload(raw);
  return rows
    .map((row) => (row || {}) as Record<string, unknown>)
    .filter(
      (row) =>
        typeof row._id === "string" &&
        typeof row.title === "string" &&
        row.title.trim(),
    )
    .map((row) => ({
      id: String(row._id),
      title: String(row.title).trim(),
      status: row.status === "draft" ? "draft" : "published",
    }));
};
