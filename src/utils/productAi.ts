// Add/Edit Product: "Fill with Claude" (copy + SEO) and "Create with GPT
// Image". Backend: POST /crm/ai/product-fill, GET|POST /crm/ai/product-image,
// POST /admin/seo/claude-apply. Nothing changes a product until it is saved.

export type ProductSeoCopy = {
  title: string;
  description: string;
  keywords: string[];
  ogTitle: string;
  ogDescription: string;
};

export type ProductFill = {
  description: string;
  keywords: string[];
  seo: ProductSeoCopy;
  model: string;
};

export type ProductImageMode = "cleanup" | "generate";

export type ProductImageStatus = {
  ready: boolean;
  problems: string[];
  model: string;
  remainingUsd: number;
  usedToday: number;
  dailyLimit: number;
  low: boolean;
  estimateUsd: Record<ProductImageMode, number>;
};

export type ProductImageResult = {
  mode: ProductImageMode;
  url: string;
  publicId: string;
  model: string;
  costUsd: number | null;
  reused: boolean;
};

type Raw = Record<string, unknown>;
const obj = (value: unknown): Raw =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Raw)
    : {};
const text = (value: unknown) => (typeof value === "string" ? value : "");
const num = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;
const strings = (value: unknown) =>
  Array.isArray(value) ? value.map(String).filter(Boolean) : [];
const unwrap = (payload: unknown) => {
  const envelope = obj(payload);
  return envelope.data && typeof envelope.data === "object"
    ? obj(envelope.data)
    : envelope;
};

export const normalizeSeoCopy = (value: unknown): ProductSeoCopy => {
  const raw = obj(value);
  return {
    title: text(raw.title),
    description: text(raw.description),
    keywords: strings(raw.keywords),
    ogTitle: text(raw.ogTitle),
    ogDescription: text(raw.ogDescription),
  };
};

export const normalizeProductFill = (payload: unknown): ProductFill | null => {
  const data = unwrap(payload);
  const description = text(data.description);
  if (!description) return null;
  return {
    description,
    keywords: strings(data.keywords),
    seo: normalizeSeoCopy(data.seo),
    model: text(data.model),
  };
};

export const normalizeImageStatus = (payload: unknown): ProductImageStatus => {
  const data = unwrap(payload);
  const budget = obj(data.budget);
  const estimate = obj(data.estimateUsd);
  return {
    ready: data.ready === true,
    problems: strings(data.problems),
    model: text(data.model) || "GPT Image",
    remainingUsd: num(budget.remainingUsd),
    usedToday: num(budget.usedToday),
    dailyLimit: num(budget.dailyLimit),
    low: budget.low === true,
    estimateUsd: {
      cleanup: num(estimate.cleanup),
      generate: num(estimate.generate),
    },
  };
};

export const normalizeImageResult = (
  payload: unknown,
): ProductImageResult | null => {
  const data = unwrap(payload);
  const url = text(data.url);
  if (!/^https:\/\//.test(url)) return null;
  return {
    mode: data.mode === "cleanup" ? "cleanup" : "generate",
    url,
    publicId: text(data.publicId) || url,
    model: text(data.model),
    costUsd:
      typeof data.costUsd === "number" && Number.isFinite(data.costUsd)
        ? data.costUsd
        : null,
    reused: data.reused === true,
  };
};

export const formatUsd = (value: number | null | undefined) =>
  typeof value === "number" && Number.isFinite(value)
    ? `$${value < 0.1 ? value.toFixed(3) : value.toFixed(2)}`
    : "—";

/** One id per press; reused only when the same request is sent again. */
export const newImageRequestId = () =>
  `prod_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

// Same rule as the backend catalog (seoReadiness normalizeKeyPart).
export const productPageKey = (slugOrTitle: string) => {
  const part = String(slugOrTitle || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return part ? `product.${part}` : "";
};

const AI_ERRORS: Record<string, string> = {
  CLAUDE_NOT_CONFIGURED:
    "Claude isn't set up yet. Add the Anthropic API key in Blog Automation → Settings → Providers & keys.",
  CLAUDE_AUTH:
    "The saved Anthropic API key was refused. Check it in Blog Automation → Settings → Providers & keys.",
  CLAUDE_MODEL_NOT_FOUND:
    "The Claude model in Blog Automation settings doesn't exist. Check the model name there.",
  CLAUDE_RATE_LIMITED:
    "Claude is busy (rate limit). Wait a minute and try again.",
  CLAUDE_TIMEOUT: "Claude took too long. Try again.",
  CLAUDE_REFUSED: "Claude declined to write this product.",
  CLAUDE_FAILED: "Claude couldn't write this product. Try again.",
  TITLE_REQUIRED: "Type the product name first.",
  IMAGES_OFF:
    "GPT Image is switched off or has no key. Turn it on in Blog Automation → Settings → Image generation.",
  IMAGE_BUDGET_CAP:
    "The image budget is used up. Raise the cap or reconcile in Blog Automation → Settings → Image generation.",
  IMAGE_DAILY_LIMIT:
    "Today's picture limit is reached. Try again tomorrow or raise the daily limit in settings.",
  PHOTO_REQUIRED: "Add a product photo first, then clean it up.",
  BAD_PHOTO: "That photo can't be used. Use a PNG, JPEG or WebP under 10 MB.",
  IMAGE_FAILED: "GPT Image couldn't make the picture. Try again.",
};

export const productAiErrorText = (response: {
  error?: string;
  code?: string;
  status?: number;
  details?: Record<string, unknown>;
}) => {
  if (response.code && AI_ERRORS[response.code])
    return AI_ERRORS[response.code];
  if (response.status === 404)
    return "This isn't available on the server yet (backend not deployed).";
  if (response.status === 403)
    return "Your login can't do this (needs products.manage).";
  if (response.code === "TIMEOUT" || response.code === "NETWORK_ERROR")
    return "Couldn't reach the server. Check the connection and try again.";
  return response.error || "Something went wrong. Try again.";
};
