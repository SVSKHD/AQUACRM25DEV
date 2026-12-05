// Content automation slot board (GET /v1/crm/content-automation/jobs):
// types, a defensive response normaliser and display helpers. Read-only.

export type BoardJob = {
  id: string;
  key: string;
  kind: "slot" | "buffer";
  date: string | null;
  slot: string | null;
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
  title: string | null;
  slug: string | null;
  wordCount: number | null;
  warnings: string[];
  imageProvider: string | null;
  rawImageUrl: string | null;
  bannerUrl: string | null;
  blogId: string | null;
  adminUrl: string | null;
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

export type BoardHealth = {
  dispatcher: {
    enabled: boolean;
    lastRunAt: string | null;
    lastStatus: string | null;
    lastError: string | null;
    nextRunAt: string | null;
  } | null;
  watchdog: { checkedAt: string | null; findings: WatchdogFinding[] } | null;
};

export type SlotBoard = {
  date: string;
  health: BoardHealth;
  timezone: string;
  enabled: boolean;
  slots: { name: string; prepareAt: string; draftBy: string }[];
  jobs: BoardJob[];
  buffer: { target: number; ready: number; jobs: BoardJob[] };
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
    kind: raw.kind === "buffer" ? "buffer" : "slot",
    date: str(raw.date),
    slot: str(raw.slot),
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

export const normalizeHealth = (raw: unknown): BoardHealth => {
  const health = isObject(raw) ? raw : {};
  const dispatcher = isObject(health.dispatcher) ? health.dispatcher : null;
  const watchdog = isObject(health.watchdog) ? health.watchdog : null;
  return {
    dispatcher: dispatcher
      ? {
          enabled: dispatcher.enabled === true,
          lastRunAt: str(dispatcher.lastRunAt),
          lastStatus: str(dispatcher.lastStatus),
          lastError: str(dispatcher.lastError),
          nextRunAt: str(dispatcher.nextRunAt),
        }
      : null,
    watchdog: watchdog
      ? {
          checkedAt: str(watchdog.checkedAt),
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
    jobs: jobs(raw.jobs),
    buffer: {
      target: num(buffer.target),
      ready: num(buffer.ready),
      jobs: jobs(buffer.jobs),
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
  if (job.status === "buffer") return "Finished and waiting to fill a slot.";
  if (job.running) return "Working on it now…";
  if (job.nextAttemptAt && new Date(job.nextAttemptAt).getTime() > now)
    return `Retry ${job.attempts + 1} of ${job.maxAttempts} at ${formatTime(job.nextAttemptAt, timeZone)} (${job.lastError?.message || "previous attempt failed"}).`;
  if (job.prepareAt && new Date(job.prepareAt).getTime() > now)
    return `Starts at ${formatTime(job.prepareAt, timeZone)}.`;
  return "Waiting for the next run (every 5 minutes).";
};
