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
  /** The products the picture must show, with how each looks (newer
   *  concepts; empty on older ones). */
  subjects: { name: string; look: string }[];
  /** Who is in the picture and what they do. */
  people: string | null;
  caption: string | null;
  altText: string | null;
  model: string | null;
  /** Creative system version (2 = editorial layout with Claude's creative
   *  direction); null on older concepts. */
  creativeVersion: number | null;
  direction: StudioDirection | null;
};

/** Claude's creative direction (creative system v2). */
export type StudioDirection = {
  message: string | null;
  composition: string | null;
  compositionReason: string | null;
  peopleNeeded: boolean;
  peopleReason: string | null;
  detail: { subject: string; why: string } | null;
  motion: string | null;
  lighting: string | null;
  background: string | null;
  subjects: {
    name: string;
    look: string;
    role: "hero" | "secondary";
    catalogueId: string | null;
  }[];
};

/** The check Claude made of the GPT photo before it was used. */
export type StudioVisualCheck = {
  passed: boolean | null;
  skipped: boolean;
  score: number | null;
  summary: string | null;
  warnings: string[];
  rejected: { url: string | null; score: number | null; failures: string[] }[];
};

export const COMPOSITION_LABELS: Record<string, string> = {
  product_showcase: "Product showcase",
  technical_spotlight: "Technical spotlight",
  problem_solution: "Problem and solution",
  comparison: "Product comparison",
  installation: "Installation showcase",
  human_interaction: "Human interaction",
  maintenance_education: "Maintenance and education",
  seasonal_festival: "Seasonal and festival",
};

export const MOTION_LABELS: Record<string, string> = {
  still: "Still",
  slow_zoom_in: "Slow zoom in",
  slow_zoom_out: "Slow zoom out",
};

export const compositionLabel = (id: string | null) =>
  id ? COMPOSITION_LABELS[id] || id.replace(/_/g, " ") : null;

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
  visualCheck: StudioVisualCheck | null;
  /** Catalogue products whose real photo GPT Image was given as a reference. */
  catalogueReferences: string[];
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
        subjects: (Array.isArray(raw.subjects) ? raw.subjects : [])
          .filter(isObject)
          .map((s) => ({ name: str(s.name) || "", look: str(s.look) || "" }))
          .filter((s) => s.name),
        people: str(raw.people),
        caption: str(raw.caption),
        altText: str(raw.altText),
        model: str(raw.model),
        creativeVersion:
          typeof raw.creativeVersion === "number" ? raw.creativeVersion : null,
        direction: direction(raw.direction),
      }
    : null;

const strings = (value: unknown) =>
  (Array.isArray(value) ? value : []).filter(
    (v): v is string => typeof v === "string" && Boolean(v),
  );

const direction = (raw: unknown): StudioDirection | null => {
  if (!isObject(raw)) return null;
  const human = isObject(raw.humanPresence) ? raw.humanPresence : {};
  const detail = isObject(raw.detail) ? raw.detail : null;
  return {
    message: str(raw.message),
    composition: str(raw.composition),
    compositionReason: str(raw.compositionReason),
    peopleNeeded: human.needed === true,
    peopleReason: str(human.reason),
    detail:
      detail && str(detail.subject)
        ? { subject: str(detail.subject) || "", why: str(detail.why) || "" }
        : null,
    motion: str(raw.motion),
    lighting: str(raw.lighting),
    background: str(raw.background),
    subjects: (Array.isArray(raw.subjects) ? raw.subjects : [])
      .filter(isObject)
      .map((s) => ({
        name: str(s.name) || "",
        look: str(s.look) || "",
        role: s.role === "hero" ? ("hero" as const) : ("secondary" as const),
        catalogueId: str(s.catalogueId),
      }))
      .filter((s) => s.name),
  };
};

const visualCheck = (raw: unknown): StudioVisualCheck | null =>
  isObject(raw)
    ? {
        passed: typeof raw.passed === "boolean" ? raw.passed : null,
        skipped: raw.skipped === true,
        score: typeof raw.score === "number" ? raw.score : null,
        summary: str(raw.summary),
        warnings: strings(raw.warnings),
        rejected: (Array.isArray(raw.rejected) ? raw.rejected : [])
          .filter(isObject)
          .map((r) => ({
            url: str(r.url),
            score: typeof r.score === "number" ? r.score : null,
            failures: strings(r.failures),
          })),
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
    visualCheck: visualCheck(raw.visualCheck),
    catalogueReferences: (Array.isArray(raw.catalogueReferences)
      ? raw.catalogueReferences
      : []
    )
      .map((r) => (isObject(r) ? str(r.title) : str(r)))
      .filter((t): t is string => Boolean(t)),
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

// --- what a running post is doing, in plain words ----------------------------

// Server stage → the step staff see (STUDIO_STEPS).
export const STUDIO_STAGE_LABELS: Record<string, string> = {
  plan: "Queued",
  write: "Concept",
  image: "GPT photo",
  brand: "Logo",
  validate: "Checked",
  draft: "Draft",
};

// What happens in each step after the one done (index = progress + 1).
const STEP_ACTIVITY = [
  { text: "Waiting in the queue", hint: null },
  { text: "Claude is writing the concept", hint: "usually under a minute" },
  { text: "GPT Image is making the photo", hint: "usually 30–90 seconds" },
  { text: "Adding the Aquakart logo", hint: "a few seconds" },
  { text: "Checking the picture", hint: "a few seconds" },
  { text: "Saving the draft for approval", hint: "a few seconds" },
];

const clockOf = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

export type StudioActivity = {
  /** "Claude is writing the concept…" */
  text: string;
  /** "running 0:42 · usually under a minute" */
  detail: string | null;
  /** Waiting (queue or retry), not working right now. */
  waiting: boolean;
};

// null when the post isn't active (finished, failed, cancelled).
export const studioActivity = (
  job: Pick<
    StudioJob,
    | "active"
    | "running"
    | "progress"
    | "startedAt"
    | "nextAttemptAt"
    | "attempts"
    | "maxAttempts"
  >,
  now: number,
): StudioActivity | null => {
  if (!job.active) return null;
  const next = Math.min(
    Math.max(job.progress + 1, 1),
    STEP_ACTIVITY.length - 1,
  );
  const step = STEP_ACTIVITY[next];
  const retryAt = job.nextAttemptAt ? Date.parse(job.nextAttemptAt) : NaN;
  if (!job.running && Number.isFinite(retryAt) && retryAt > now)
    return {
      text: `Trying again in ${clockOf(retryAt - now)}`,
      detail: `${step.text.toLowerCase()} · attempt ${job.attempts + 1} of ${job.maxAttempts}`,
      waiting: true,
    };
  if (!job.running)
    return {
      text:
        job.progress <= 0 ? "Waiting in the queue" : `Up next: ${step.text}`,
      detail: "starts within a minute",
      waiting: true,
    };
  const started = job.startedAt ? Date.parse(job.startedAt) : NaN;
  return {
    text: `${step.text}…`,
    detail:
      [
        Number.isFinite(started) ? `running ${clockOf(now - started)}` : null,
        step.hint,
      ]
        .filter(Boolean)
        .join(" · ") || null,
    waiting: false,
  };
};

// A job error in plain words, with the server's text kept as technical
// detail (it can be long and cryptic, e.g. a structured-output failure).
export const studioErrorText = (
  error: StudioJob["lastError"],
): {
  step: string | null;
  message: string;
  technical: string | null;
} | null => {
  if (!error) return null;
  const raw = (error.message || error.code || "").trim();
  const step = error.stage
    ? STUDIO_STAGE_LABELS[error.stage] || error.stage
    : null;
  let message: string;
  if (error.code === "INVALID_OUTPUT" || /structured output/i.test(raw))
    message = /too big|too long/i.test(raw)
      ? "Claude's concept came back longer than allowed."
      : "Claude's concept came back in the wrong shape.";
  else if (error.code && STUDIO_ERRORS[error.code])
    message = STUDIO_ERRORS[error.code];
  else if (/timeout|timed out/i.test(raw))
    message = "The AI service took too long to answer.";
  else message = raw || "Something went wrong.";
  return { step, message, technical: raw && raw !== message ? raw : null };
};
