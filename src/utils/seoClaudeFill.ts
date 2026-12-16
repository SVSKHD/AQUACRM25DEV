import type { SeoRecord } from "../services/seoMappingService";

// "Fill with Claude" in the SEO & Indexing Control Center. The backend
// (POST /admin/seo/claude-fill) returns suggestions only; staff review and
// approve them before anything is saved.

export const MAX_CLAUDE_FILL_PAGES = 10;

export type ClaudeFillMode = "missing" | "all";

export type ClaudeFillItem = {
  pageKey: string;
  label: string;
  entityType: string;
  exists: boolean;
  seo: SeoRecord;
  filled: string[];
  missingImage: boolean;
};

export type ClaudeFillResult = {
  mode: ClaudeFillMode;
  items: ClaudeFillItem[];
  failed: Array<{ pageKey: string; error: string }>;
  model: string;
};

export type ClaudeFillTarget = {
  pageKey: string;
  label: string;
  status: "NEEDS SEO" | "INCOMPLETE" | "COMPLETE";
};

export const SEO_FIELD_LABELS: Record<string, string> = {
  title: "title",
  description: "description",
  keywords: "keywords",
  ogTitle: "OG title",
  ogDescription: "OG description",
  twitterTitle: "Twitter title",
  twitterDescription: "Twitter description",
  canonicalUrl: "canonical",
  robots: "robots",
  ogImage: "OG image",
  twitterImage: "Twitter image",
  schemaJson: "schema",
};

export const filledText = (filled: string[]) =>
  filled.length
    ? filled.map((field) => SEO_FIELD_LABELS[field] || field).join(", ")
    : "nothing new";

type Raw = Record<string, unknown>;
const obj = (value: unknown): Raw =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Raw)
    : {};
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const text = (value: unknown) => (typeof value === "string" ? value : "");

const normalizeSeo = (value: unknown, pageKey: string): SeoRecord => {
  const raw = obj(value);
  return {
    pageKey: text(raw.pageKey) || pageKey,
    route: text(raw.route),
    title: text(raw.title),
    description: text(raw.description),
    keywords: list(raw.keywords)
      .map((item) => String(item))
      .filter(Boolean),
    canonicalUrl: text(raw.canonicalUrl),
    robots: text(raw.robots),
    ogTitle: text(raw.ogTitle),
    ogDescription: text(raw.ogDescription),
    ogImage: text(raw.ogImage),
    twitterTitle: text(raw.twitterTitle),
    twitterDescription: text(raw.twitterDescription),
    twitterImage: text(raw.twitterImage),
    schemaJson:
      raw.schemaJson && typeof raw.schemaJson === "object"
        ? (raw.schemaJson as Record<string, unknown>)
        : null,
    active: raw.active !== false,
  };
};

// Reads { success, data: {...} } or the bare data object.
export const normalizeClaudeFill = (payload: unknown): ClaudeFillResult => {
  const envelope = obj(payload);
  const data =
    envelope.data && typeof envelope.data === "object"
      ? obj(envelope.data)
      : envelope;
  const items: ClaudeFillItem[] = list(data.items)
    .map(obj)
    .filter((item) => typeof item.pageKey === "string")
    .map((item) => ({
      pageKey: item.pageKey as string,
      label: text(item.label) || (item.pageKey as string),
      entityType: text(item.entityType),
      exists: Boolean(item.exists),
      seo: normalizeSeo(item.seo, item.pageKey as string),
      filled: Array.isArray(item.filled) ? item.filled.map(String) : [],
      missingImage: Boolean(item.missingImage),
    }));
  const failed = list(data.failed)
    .map(obj)
    .map((item) => ({
      pageKey: String(item.pageKey || "(unknown)"),
      error: String(item.error || "Claude could not fill this page"),
    }));
  return {
    mode: data.mode === "all" ? "all" : "missing",
    items,
    failed,
    model: text(data?.model),
  };
};

const CLAUDE_FILL_ERRORS: Record<string, string> = {
  CLAUDE_NOT_CONFIGURED:
    "Claude isn't set up yet. Add the Anthropic API key in Blog Automation → Settings → Providers & keys.",
  CLAUDE_AUTH:
    "The saved Anthropic API key was refused. Check it in Blog Automation → Settings → Providers & keys.",
  CLAUDE_MODEL_NOT_FOUND:
    "The Claude model in Blog Automation settings doesn't exist. Check the model name there.",
  CLAUDE_RATE_LIMITED:
    "Claude is busy (rate limit). Wait a minute and try again.",
  CLAUDE_TIMEOUT:
    "Claude took too long. Try again, or fill fewer pages at once.",
  CLAUDE_REFUSED: "Claude declined to write SEO for these pages.",
  TOO_MANY_PAGES: `Claude can fill up to ${MAX_CLAUDE_FILL_PAGES} pages at a time.`,
};

export const claudeFillErrorText = (response: {
  error?: string;
  code?: string;
  status?: number;
}) => {
  if (response.code && CLAUDE_FILL_ERRORS[response.code]) {
    return CLAUDE_FILL_ERRORS[response.code];
  }
  if (response.status === 404) {
    return "Fill with Claude isn't available on the server yet (backend not deployed).";
  }
  if (response.status === 403) {
    return "Your login can't change SEO (needs seo.manage).";
  }
  if (response.code === "TIMEOUT" || response.code === "NETWORK_ERROR") {
    return "Couldn't reach the server. Check the connection and try again.";
  }
  return response.error || "Claude couldn't fill these pages.";
};

// Pages worth sending: not complete, first MAX in the order shown.
export const pickClaudeFillTargets = (targets: ClaudeFillTarget[]) =>
  targets
    .filter((target) => target.status !== "COMPLETE")
    .slice(0, MAX_CLAUDE_FILL_PAGES);
