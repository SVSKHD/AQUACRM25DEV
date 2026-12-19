// Paid image generation (backend /v1/crm/content-automation/images):
// OpenAI GPT Image 2.6 settings, status, budget and the request ledger.
// The budget figures are the backend's own estimates, never the OpenAI
// account balance. The API key never reaches the browser.

export type OpenAIImageModel = "gpt-image-2.6-flare" | "gpt-image-2.6-sunburst";
export type ImageQuality = "low" | "medium" | "high";

export type ImageGenerationSettings = {
  provider: "openai" | "gemini";
  openai: {
    enabled: boolean;
    model: OpenAIImageModel;
    premiumModel: OpenAIImageModel;
    premiumEnabled: boolean;
    quality: ImageQuality;
    complexity: ImageQuality;
    outputFormat: "webp" | "jpeg" | "png";
    maxSizeKb: number;
    useFor: { blogBanners: boolean; instagram: boolean; festivals: boolean };
  };
  geminiImagesEnabled: boolean;
  budget: {
    totalUsd: number;
    capUsd: number;
    warnBelowUsd: number;
    dailyLimit: number;
    /** Optional period limits (null = none); older servers don't send them. */
    weeklyUsd?: number | null;
    monthlyUsd?: number | null;
  };
};

export const OPENAI_IMAGE_MODELS: { id: OpenAIImageModel; label: string }[] = [
  { id: "gpt-image-2.6-flare", label: "GPT Image 2.6 Flare" },
  { id: "gpt-image-2.6-sunburst", label: "GPT Image 2.6 Sunburst (premium)" },
];

export const IMAGE_QUALITIES: ImageQuality[] = ["low", "medium", "high"];

const num = (value: number) =>
  typeof value === "number" && Number.isFinite(value);

/** Same rules as the backend schema, keyed by its field paths. */
export const validateImageGeneration = (
  gen: ImageGenerationSettings,
): Record<string, string> => {
  const errors: Record<string, string> = {};
  const { budget, openai } = gen;
  if (!num(budget.totalUsd) || budget.totalUsd < 1 || budget.totalUsd > 10000)
    errors["imageGeneration.budget.totalUsd"] = "Between 1 and 10000";
  if (!num(budget.capUsd) || budget.capUsd < 0)
    errors["imageGeneration.budget.capUsd"] = "0 or more";
  else if (num(budget.totalUsd) && budget.capUsd > budget.totalUsd)
    errors["imageGeneration.budget.capUsd"] =
      "The spending cap cannot be above the total budget";
  if (!num(budget.warnBelowUsd) || budget.warnBelowUsd < 0)
    errors["imageGeneration.budget.warnBelowUsd"] = "0 or more";
  else if (num(budget.capUsd) && budget.warnBelowUsd > budget.capUsd)
    errors["imageGeneration.budget.warnBelowUsd"] =
      "The warning level cannot be above the spending cap";
  if (
    !Number.isInteger(budget.dailyLimit) ||
    budget.dailyLimit < 0 ||
    budget.dailyLimit > 100
  )
    errors["imageGeneration.budget.dailyLimit"] = "Whole number, 0–100";
  for (const field of ["weeklyUsd", "monthlyUsd"] as const) {
    const value = budget[field];
    if (value === null || value === undefined) continue;
    if (!num(value) || value < 0)
      errors[`imageGeneration.budget.${field}`] = "0 or more, or leave empty";
  }
  if (
    !Number.isInteger(openai.maxSizeKb) ||
    openai.maxSizeKb < 200 ||
    openai.maxSizeKb > 4096
  )
    errors["imageGeneration.openai.maxSizeKb"] = "Whole KB, 200–4096";
  return errors;
};

export type ImageRequestStatus =
  | "reserved"
  | "succeeded"
  | "failed"
  | "refused"
  | "uncertain"
  | "abandoned";

export type ImageRequest = {
  key: string;
  model: string;
  purpose: string | null;
  jobKey: string | null;
  status: ImageRequestStatus;
  quality: string | null;
  size: string | null;
  estimatedUsd: number;
  costUsd: number;
  costSource: "usage" | "estimate" | "none";
  error: { code: string; message: string | null; billed: string | null } | null;
  imageUrl: string | null;
  createdAt: string | null;
};

export type ImageBudget = {
  spentUsd: number;
  reservedUsd: number;
  remainingUsd: number;
  totalUsd: number;
  capUsd: number;
  warnBelowUsd: number;
  dailyLimit: number;
  usedToday: number;
  low: boolean;
};

export type ImageStatus = {
  provider: string;
  enabled: boolean;
  keySet: boolean;
  model: string;
  modelLabel: string | null;
  ready: boolean;
  problems: string[];
  approvalRequired: boolean;
  autoPublish: boolean;
  budget: ImageBudget;
  usage: ImageRequest[];
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const str = (value: unknown) => (typeof value === "string" ? value : null);
const money = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const STATUSES: ImageRequestStatus[] = [
  "reserved",
  "succeeded",
  "failed",
  "refused",
  "uncertain",
  "abandoned",
];

export const normalizeImageRequest = (raw: unknown): ImageRequest | null => {
  if (!isObject(raw) || typeof raw.key !== "string") return null;
  const status = STATUSES.includes(raw.status as ImageRequestStatus)
    ? (raw.status as ImageRequestStatus)
    : "failed";
  const error =
    isObject(raw.error) && typeof raw.error.code === "string"
      ? {
          code: raw.error.code,
          message: str(raw.error.message),
          billed: str(raw.error.billed),
        }
      : null;
  return {
    key: raw.key,
    model: str(raw.model) || "",
    purpose: str(raw.purpose),
    jobKey: str(raw.jobKey),
    status,
    quality: str(raw.quality),
    size: str(raw.size),
    estimatedUsd: money(raw.estimatedUsd),
    costUsd: money(raw.costUsd),
    costSource:
      raw.costSource === "usage" || raw.costSource === "estimate"
        ? raw.costSource
        : "none",
    error,
    imageUrl: str(raw.imageUrl),
    createdAt: str(raw.createdAt),
  };
};

export const normalizeImageStatus = (raw: unknown): ImageStatus | null => {
  if (!isObject(raw) || !isObject(raw.budget)) return null;
  const b = raw.budget;
  return {
    provider: str(raw.provider) || "openai",
    enabled: raw.enabled === true,
    keySet: raw.keySet === true,
    model: str(raw.model) || "",
    modelLabel: str(raw.modelLabel),
    ready: raw.ready === true,
    problems: Array.isArray(raw.problems)
      ? raw.problems.filter((p): p is string => typeof p === "string")
      : [],
    approvalRequired: raw.approvalRequired !== false,
    autoPublish: raw.autoPublish === true,
    budget: {
      spentUsd: money(b.spentUsd),
      reservedUsd: money(b.reservedUsd),
      remainingUsd: money(b.remainingUsd),
      totalUsd: money(b.totalUsd),
      capUsd: money(b.capUsd),
      warnBelowUsd: money(b.warnBelowUsd),
      dailyLimit: money(b.dailyLimit),
      usedToday: money(b.usedToday),
      low: b.low === true,
    },
    usage: (Array.isArray(raw.usage) ? raw.usage : [])
      .map(normalizeImageRequest)
      .filter((item): item is ImageRequest => item !== null),
  };
};

export const usd = (value: number, digits = 2) =>
  `$${(Number.isFinite(value) ? value : 0).toFixed(digits)}`;

export const IMAGE_STATUS_LABEL: Record<ImageRequestStatus, string> = {
  reserved: "In progress",
  succeeded: "Made",
  failed: "Failed",
  refused: "Stopped (budget)",
  uncertain: "Unknown: check OpenAI",
  abandoned: "Resolved",
};

/** Requests staff must look at before the same key can run again. */
export const needsResolving = (request: ImageRequest) =>
  request.status === "uncertain" ||
  (request.status === "succeeded" && !request.imageUrl);

export const PURPOSE_LABEL: Record<string, string> = {
  blog_banner: "Blog banner",
  instagram_square: "Instagram post",
  instagram_festival: "Festival greeting",
  smoke_test: "Smoke test",
};
