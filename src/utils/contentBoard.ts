// Content automation slot board (GET /v1/crm/content-automation/jobs) and
// one job's detail (GET .../jobs/:key): types, defensive response
// normalisers, display helpers, and which staff actions fit a job.

import { normalizeBoardTopicMix, type BoardTopicMix } from "./topicMix";

export type BoardJob = {
  id: string;
  key: string;
  /** banner: a Claude banner for an existing image-less blog.
   *  social: the slot's banner as an Instagram draft awaiting approval. */
  kind: "slot" | "buffer" | "banner" | "social";
  date: string | null;
  slot: string | null;
  /** Festival greeting posts: the festival's name. */
  festival: string | null;
  status: string;
  progress: number;
  steps: number;
  active: boolean;
  running: boolean;
  prepareAt: string | null;
  draftBy: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: string | null;
  lastError: {
    stage: string | null;
    code: string | null;
    message: string;
    at: string | null;
  } | null;
  topic: string | null;
  /** Topic mix focus the plan used (null: no mix or fallback). */
  focus: string | null;
  title: string | null;
  slug: string | null;
  wordCount: number | null;
  warnings: string[];
  imageProvider: string | null;
  rawImageUrl: string | null;
  bannerUrl: string | null;
  blogId: string | null;
  adminUrl: string | null;
  /** Instagram jobs: the Social Posts draft and the slot it came from. */
  socialPostId: string | null;
  sourceJob: string | null;
  fillsSlot: string | null;
  filledBy: string | null;
  history: {
    status: string;
    from: string | null;
    stage: string | null;
    note: string | null;
    at: string | null;
  }[];
};

export type WatchdogFinding = {
  key: string;
  level: "critical" | "warning" | "info";
  message: string;
};

export type ScheduledJobHealth = {
  enabled: boolean;
  lastRunAt: string | null;
  lastStatus: string | null;
  lastError: string | null;
  nextRunAt: string | null;
};

export type BoardHealth = {
  /** The blog job (dispatcher), every 5 minutes. */
  dispatcher: ScheduledJobHealth | null;
  /** The watchdog's own scheduled job, every 10 minutes. */
  watchdogJob: ScheduledJobHealth | null;
  watchdog: {
    checkedAt: string | null;
    findings: WatchdogFinding[];
    storage: {
      checkedAt: string | null;
      cloudinaryPercent: number | null;
      diskFreeBytes: number | null;
    } | null;
  } | null;
};

export type SlotBoard = {
  date: string;
  health: BoardHealth;
  timezone: string;
  enabled: boolean;
  slots: { name: string; prepareAt: string; draftBy: string }[];
  /** Topic mix shares and the focus per slot; null when off/older server. */
  topicMix: BoardTopicMix | null;
  jobs: BoardJob[];
  buffer: { target: number; ready: number; jobs: BoardJob[] };
  /** Banner jobs for existing drafts (today's and any still running). */
  banners: { jobs: BoardJob[] };
  /** Instagram square drafts for today's slots. */
  social: { jobs: BoardJob[] };
  generatedAt: string | null;
};

type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);
const str = (value: unknown) =>
  typeof value === "string" && value ? value : null;
const num = (value: unknown, fallback = 0) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;
const list = (value: unknown) => (Array.isArray(value) ? value : []);

export const normalizeBoardJob = (raw: unknown): BoardJob | null => {
  if (!isObject(raw) || !str(raw.id) || !str(raw.key) || !str(raw.status))
    return null;
  const error = isObject(raw.lastError) ? raw.lastError : null;
  return {
    id: str(raw.id)!,
    key: str(raw.key)!,
    kind:
      raw.kind === "buffer" || raw.kind === "banner" || raw.kind === "social"
        ? raw.kind
        : "slot",
    date: str(raw.date),
    slot: str(raw.slot),
    festival: str(raw.festival),
    status: str(raw.status)!,
    progress: num(raw.progress),
    steps: num(raw.steps, 5),
    active: raw.active === true,
    running: raw.running === true,
    prepareAt: str(raw.prepareAt),
    draftBy: str(raw.draftBy),
    startedAt: str(raw.startedAt),
    finishedAt: str(raw.finishedAt),
    attempts: num(raw.attempts),
    maxAttempts: num(raw.maxAttempts, 3),
    nextAttemptAt: str(raw.nextAttemptAt),
    lastError: error
      ? {
          stage: str(error.stage),
          code: str(error.code),
          message: typeof error.message === "string" ? error.message : "",
          at: str(error.at),
        }
      : null,
    topic: str(raw.topic),
    focus: str(raw.focus),
    title: str(raw.title),
    slug: str(raw.slug),
    wordCount: typeof raw.wordCount === "number" ? raw.wordCount : null,
    warnings: list(raw.warnings).filter(
      (w): w is string => typeof w === "string",
    ),
    imageProvider: str(raw.imageProvider),
    rawImageUrl: str(raw.rawImageUrl),
    bannerUrl: str(raw.bannerUrl),
    blogId: str(raw.blogId),
    adminUrl: str(raw.adminUrl),
    socialPostId: str(raw.socialPostId),
    sourceJob: str(raw.sourceJob),
    fillsSlot: str(raw.fillsSlot),
    filledBy: str(raw.filledBy),
    history: list(raw.history)
      .filter(isObject)
      .map((entry) => ({
        status: str(entry.status) || "",
        from: str(entry.from),
        stage: str(entry.stage),
        note: str(entry.note),
        at: str(entry.at),
      })),
  };
};

const jobs = (value: unknown) =>
  list(value)
    .map(normalizeBoardJob)
    .filter((job): job is BoardJob => job !== null);

const LEVELS = ["critical", "warning", "info"] as const;

const scheduledHealth = (raw: unknown): ScheduledJobHealth | null =>
  isObject(raw)
    ? {
        enabled: raw.enabled === true,
        lastRunAt: str(raw.lastRunAt),
        lastStatus: str(raw.lastStatus),
        lastError: str(raw.lastError),
        nextRunAt: str(raw.nextRunAt),
      }
    : null;

const optionalNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

export const normalizeHealth = (raw: unknown): BoardHealth => {
  const health = isObject(raw) ? raw : {};
  const watchdog = isObject(health.watchdog) ? health.watchdog : null;
  const storage =
    watchdog && isObject(watchdog.storage) ? watchdog.storage : null;
  return {
    dispatcher: scheduledHealth(health.dispatcher),
    watchdogJob: scheduledHealth(health.watchdogJob),
    watchdog: watchdog
      ? {
          checkedAt: str(watchdog.checkedAt),
          storage: storage
            ? {
                checkedAt: str(storage.checkedAt),
                cloudinaryPercent: optionalNumber(storage.cloudinaryPercent),
                diskFreeBytes: optionalNumber(storage.diskFreeBytes),
              }
            : null,
          findings: list(watchdog.findings)
            .filter(isObject)
            .filter((f) => str(f.key) && str(f.message))
            .map((f) => ({
              key: str(f.key)!,
              level: (LEVELS as readonly string[]).includes(String(f.level))
                ? (f.level as WatchdogFinding["level"])
                : "warning",
              message: str(f.message)!,
            })),
        }
      : null,
  };
};

export const normalizeSlotBoard = (raw: unknown): SlotBoard | null => {
  if (!isObject(raw) || !str(raw.date)) return null;
  const buffer = isObject(raw.buffer) ? raw.buffer : {};
  return {
    date: str(raw.date)!,
    health: normalizeHealth(raw.health),
    timezone: str(raw.timezone) || "Asia/Kolkata",
    enabled: raw.enabled === true,
    slots: list(raw.slots)
      .filter(isObject)
      .map((slot) => ({
        name: str(slot.name) || "",
        prepareAt: str(slot.prepareAt) || "",
        draftBy: str(slot.draftBy) || "",
      })),
    topicMix: normalizeBoardTopicMix(raw.topicMix),
    jobs: jobs(raw.jobs),
    buffer: {
      target: num(buffer.target),
      ready: num(buffer.ready),
      jobs: jobs(buffer.jobs),
    },
    banners: {
      jobs: jobs(isObject(raw.banners) ? raw.banners.jobs : []),
    },
    social: {
      jobs: jobs(isObject(raw.social) ? raw.social.jobs : []),
    },
    generatedAt: str(raw.generatedAt),
  };
};

// Steps shown on each card, in order (progress 0-5 points into this).
export const STEP_LABELS = [
  "Planned",
  "Written",
  "Image",
  "Banner",
  "Checked",
  "Draft",
] as const;

const STATUS_LABELS: Record<string, string> = {
  planned: "Planned",
  text_ready: "Article written",
  image_raw: "Image made",
  image_branded: "Banner made",
  ready: "Checked, saving draft",
  drafted: "Draft ready",
  buffer: "Spare post",
  missed: "Missed deadline",
  skipped: "Skipped",
};

const STAGE_LABELS: Record<string, string> = {
  plan: "picking a topic",
  write: "writing",
  image: "image",
  brand: "banner",
  validate: "checks",
  draft: "saving the draft",
};

export const statusLabel = (status: string) => {
  if (status.startsWith("failed:"))
    return `Failed (${STAGE_LABELS[status.slice(7)] || status.slice(7)})`;
  return STATUS_LABELS[status] || status;
};

export type StatusTone = "neutral" | "working" | "done" | "warning" | "error";

export const statusTone = (
  job: Pick<BoardJob, "status" | "running" | "attempts">,
): StatusTone => {
  if (job.status === "drafted") return "done";
  if (job.status.startsWith("failed:")) return "error";
  if (job.status === "missed") return "warning";
  if (job.status === "skipped") return "neutral";
  if (job.running) return "working";
  if (job.attempts > 0) return "warning";
  return "neutral";
};

export const formatTime = (iso: string | null, timeZone: string) =>
  iso
    ? new Date(iso).toLocaleTimeString("en-IN", {
        timeZone,
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

export const formatDateTime = (iso: string | null, timeZone: string) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        timeZone,
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

// What the card should say is happening now.
export const describeJob = (
  job: BoardJob,
  timeZone: string,
  now = Date.now(),
) => {
  if (job.kind === "social" && job.status === "drafted")
    return "Instagram draft saved. Approve and publish it in Social Posts.";
  if (job.kind === "banner" && job.status === "drafted")
    return "Banner added as the title image. See it in Products → Blogs.";
  if (job.kind === "banner" && job.status === "missed")
    return "Ran out of time. Retry to try again.";
  if (job.status === "drafted")
    return job.fillsSlot
      ? `Draft saved (spare post for ${job.fillsSlot}). Review it in Products → Blogs.`
      : "Draft saved. Review and publish it in Products → Blogs.";
  if (job.status === "missed")
    return job.filledBy
      ? `Missed its deadline; spare post ${job.filledBy} was used instead.`
      : "Missed its deadline; no spare post was available.";
  if (job.status.startsWith("failed:"))
    return `${job.lastError?.message || "Failed."}${job.filledBy ? ` Spare post ${job.filledBy} was used instead.` : ""}`;
  if (job.status === "skipped")
    return "Skipped: no draft and no spare post for this slot. Resume brings it back.";
  if (job.status === "buffer") return "Finished and waiting to fill a slot.";
  if (job.running) return "Working on it now…";
  if (job.nextAttemptAt && new Date(job.nextAttemptAt).getTime() > now)
    return `Retry ${job.attempts + 1} of ${job.maxAttempts} at ${formatTime(job.nextAttemptAt, timeZone)} (${job.lastError?.message || "previous attempt failed"}).`;
  if (job.prepareAt && new Date(job.prepareAt).getTime() > now)
    return `Starts at ${formatTime(job.prepareAt, timeZone)}.`;
  return "Waiting for the next run (every 5 minutes).";
};

// True once the job may be worked on (its prepare time has come).
export const isDue = (job: Pick<BoardJob, "prepareAt">, now = Date.now()) =>
  !job.prepareAt || new Date(job.prepareAt).getTime() <= now;

// Staff actions that fit a job; the server checks the same rules again.
export type JobActions = { retry: boolean; skip: boolean; runNow: boolean };

// Run now fits any unfinished job that isn't being worked on: one waiting
// for its prepare time, for a retry, or just for the next 5-minute run.
export const jobActions = (job: BoardJob): JobActions => {
  const failedOrStopped =
    job.status.startsWith("failed:") ||
    job.status === "missed" ||
    job.status === "skipped";
  return {
    retry: failedOrStopped && !job.filledBy,
    skip: job.kind === "slot" && job.active && !job.running,
    runNow: job.active && !job.running,
  };
};

export const ACTION_ERRORS: Record<string, string> = {
  JOB_CHANGED:
    "The job moved on since the board loaded. It has been refreshed.",
  ALREADY_FILLED: "A spare post already took this slot's place.",
  NOT_RETRYABLE: "This job can't be retried.",
  NOT_SKIPPABLE: "This job can't be skipped.",
  NOT_RUNNABLE: "This job has nothing left to run.",
  JOB_RUNNING: "The job is running right now. Try again in a few minutes.",
  AUTOMATION_OFF:
    "Automation is off. Turn it on in Blog Automation → Settings first.",
  JOB_NOT_FOUND: "This job no longer exists.",
};

export type JobDetail = BoardJob & {
  actions: JobActions;
  plan: {
    title: string | null;
    keyword: string | null;
    cluster: string | null;
    avoidTitles: string[];
    notes: string[];
  } | null;
  article: {
    title: string | null;
    slug: string | null;
    shortDescription: string | null;
    summary: string | null;
    html: string;
    keywords: string[];
    keyphrases: string[];
    tags: string[];
    keyHighlights: string[];
    imageAlt: string | null;
    primaryKeyword: string | null;
    model: string | null;
    wordCount: number | null;
    inputTokens: number | null;
    outputTokens: number | null;
    notes: string[];
  } | null;
  image: {
    provider: string | null;
    model: string | null;
    tried: string[];
    url: string | null;
  } | null;
  banner: {
    url: string | null;
    width: number | null;
    height: number | null;
    bytes: number | null;
  } | null;
  checks: {
    checks: { id: string; ok: boolean; detail: string }[];
    warnings: string[];
  } | null;
  draft: {
    blogId: string | null;
    slug: string | null;
    status: string | null;
    adminUrl: string | null;
  } | null;
};

const strings = (value: unknown) =>
  list(value).filter((v): v is string => typeof v === "string" && v !== "");

// tried holds strings or { provider, ... } objects depending on the stage.
const triedNames = (value: unknown) =>
  list(value)
    .map((v) =>
      typeof v === "string"
        ? v
        : isObject(v)
          ? str(v.provider) || str(v.name)
          : null,
    )
    .filter((v): v is string => Boolean(v));

export const normalizeJobDetail = (raw: unknown): JobDetail | null => {
  const base = normalizeBoardJob(raw);
  if (!base || !isObject(raw)) return null;
  const actions = isObject(raw.actions) ? raw.actions : {};
  const plan = isObject(raw.plan) ? raw.plan : null;
  const article = isObject(raw.article) ? raw.article : null;
  const usage = article && isObject(article.usage) ? article.usage : {};
  const image = isObject(raw.image) ? raw.image : null;
  const banner = isObject(raw.banner) ? raw.banner : null;
  const checks = isObject(raw.checks) ? raw.checks : null;
  const draft = isObject(raw.draft) ? raw.draft : null;
  return {
    ...base,
    actions: {
      retry: actions.retry === true,
      skip: actions.skip === true,
      runNow: actions.runNow === true,
    },
    plan: plan
      ? {
          title: str(plan.title),
          keyword: str(plan.keyword),
          cluster: str(plan.cluster),
          avoidTitles: strings(plan.avoidTitles),
          notes: strings(plan.notes),
        }
      : null,
    article: article
      ? {
          title: str(article.title),
          slug: str(article.slug),
          shortDescription: str(article.shortDescription),
          summary: str(article.summary),
          html: typeof article.html === "string" ? article.html : "",
          keywords: strings(article.keywords),
          keyphrases: strings(article.keyphrases),
          tags: strings(article.tags),
          keyHighlights: strings(article.keyHighlights),
          imageAlt: str(article.imageAlt),
          primaryKeyword: str(article.primaryKeyword),
          model: str(article.model),
          wordCount: optionalNumber(article.wordCount),
          inputTokens: optionalNumber(usage.inputTokens),
          outputTokens: optionalNumber(usage.outputTokens),
          notes: strings(article.notes),
        }
      : null,
    image: image
      ? {
          provider: str(image.provider),
          model: str(image.model),
          tried: triedNames(image.tried),
          url: str(image.url),
        }
      : null,
    banner: banner
      ? {
          url: str(banner.url),
          width: optionalNumber(banner.width),
          height: optionalNumber(banner.height),
          bytes: optionalNumber(banner.bytes),
        }
      : null,
    checks: checks
      ? {
          checks: list(checks.checks)
            .filter(isObject)
            .map((c) => ({
              id: str(c.id) || "",
              ok: c.ok === true,
              detail: str(c.detail) || str(c.id) || "",
            })),
          warnings: strings(checks.warnings),
        }
      : null,
    draft: draft
      ? {
          blogId: str(draft.blogId),
          slug: str(draft.slug),
          status: str(draft.status),
          adminUrl: str(draft.adminUrl),
        }
      : null,
  };
};

// Banner card label: "Banner added" instead of "Draft ready".
export const jobStatusLabel = (job: Pick<BoardJob, "kind" | "status">) =>
  job.kind === "banner" && job.status === "drafted"
    ? "Banner added"
    : job.kind === "social" && job.status === "drafted"
      ? "Ready for approval"
      : statusLabel(job.status);

// GET /content-automation/banners/candidates
export type BannerListStatus = "draft" | "published";

export type BannerCandidate = {
  blogId: string;
  title: string;
  slug: string | null;
  /** draft or published (old blogs without a status count as published) */
  status: string;
  createdAt: string | null;
  bannerJob: { key: string; status: string } | null;
};

export type BannerCandidates = {
  page: number;
  limit: number;
  total: number;
  drafts: BannerCandidate[];
};

export const normalizeBannerCandidates = (raw: unknown): BannerCandidates => {
  const value = isObject(raw) ? raw : {};
  return {
    page: num(value.page, 1),
    limit: num(value.limit, 50),
    total: num(value.total),
    drafts: list(value.drafts)
      .filter(isObject)
      .filter((d) => str(d.blogId))
      .map((d) => {
        const job = isObject(d.bannerJob) ? d.bannerJob : null;
        return {
          blogId: str(d.blogId)!,
          title: str(d.title) || "(untitled)",
          slug: str(d.slug),
          status: str(d.status) || "draft",
          createdAt: str(d.createdAt),
          bannerJob:
            job && str(job.key)
              ? { key: str(job.key)!, status: str(job.status) || "" }
              : null,
        };
      }),
  };
};

export type BannerRequestResult = {
  queued: { blogId: string; key: string }[];
  skipped: { blogId: string; reason: string }[];
};

export const normalizeBannerRequest = (raw: unknown): BannerRequestResult => {
  const value = isObject(raw) ? raw : {};
  return {
    queued: list(value.queued)
      .filter(isObject)
      .map((q) => ({ blogId: str(q.blogId) || "", key: str(q.key) || "" })),
    skipped: list(value.skipped)
      .filter(isObject)
      .map((q) => ({
        blogId: str(q.blogId) || "",
        reason: str(q.reason) || "",
      })),
  };
};

export const SKIP_REASONS: Record<string, string> = {
  not_found: "no longer exists",
  not_a_draft: "isn't a draft or a published blog",
  is_published: "is live (choose it from the Published list)",
  has_image: "already has an image",
  already_queued: "is already queued",
  done_today: "already had a banner job today (retry it on the board)",
};
