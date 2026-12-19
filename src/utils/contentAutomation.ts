// Content automation (backend /v1/crm/content-automation): types, response
// normalisers and form checks for the Settings view. Secret values never
// pass through here except as the one-off input the user typed.

import {
  validateImageGeneration,
  type ImageGenerationSettings,
} from "./imageGeneration";
import { validateSocialSettings, type SocialSettings } from "./socialV2";
import { validateTopicMix, type TopicMixSettings } from "./topicMix";

export type ContentSlot = { name: string; prepareAt: string; draftBy: string };

export type ImageProvider = "cloudflare" | "gemini";
export type ProviderName =
  | "anthropic"
  | "cloudflare"
  | "gemini"
  | "openai"
  | "aureon"
  | "discord";

export type ContentSettings = {
  enabled: boolean;
  timezone: string;
  slots: ContentSlot[];
  dedupe: {
    topicCooldownDays: number;
    titleSimilarity: number;
    embeddingSimilarity: number;
    embeddingModel: string;
  };
  bufferTarget: number;
  /** Share of daily blogs per product focus; missing on older servers. */
  topicMix?: TopicMixSettings;
  images: {
    mode: "svg" | "illustration";
    providerOrder: ImageProvider[];
    cloudflareModel: string;
    geminiModel: string;
    logo: {
      originalUrl: string;
      whiteUrl: string;
      widthPercent: number;
      clearSpaceRatio: number;
    };
  };
  alerts: { discordWebhookSecretKey: string };
  links: { crmDraftUrl: string };
  /** Missing on servers older than the Instagram square drafts. */
  instagram?: {
    squareDrafts: boolean;
    /** Missing on servers older than the Gemini photo squares. */
    imageSource?: InstagramImageSource;
    photoModel?: string;
  };
  /** Festival greeting posts; missing on older servers. */
  festivals?: FestivalSettings;
  /** Paid image generation (OpenAI); missing on older servers. */
  imageGeneration?: ImageGenerationSettings;
  /** Social media V2 (Reels, Stories, audio, cleanup, SEO); missing on older servers. */
  social?: SocialSettings;
};

/** "gemini_photo" is what servers before the OpenAI switch send. */
export type InstagramImageSource =
  | "photo"
  | "gemini_photo"
  | "blog_illustration";

export type Festival = {
  name: string;
  date: string;
  enabled: boolean;
  note?: string;
  /** Optional per-festival fields (Content Calendar); older servers drop them. */
  category?: string;
  /** "fixed": same day every year (Gregorian). "once": only the stored date (lunar festivals). */
  recurrence?: "once" | "fixed";
  leadDays?: number;
  postAt?: string;
  style?: string;
  dateSource?: string;
};

export type FestivalSettings = {
  enabled: boolean;
  leadDays: number;
  postAt: string;
  list: Festival[];
};

export const MAX_FESTIVALS = 80;
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const realDate = (value: string) => {
  const at = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === value;
};
/** Same rule as the backend's job slot: one greeting per festival and date. */
export const festivalKey = (festival: Pick<Festival, "name" | "date">) =>
  `${festival.date}:${festival.name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)}`;
export type SecretStatus = {
  name: string;
  envKey: string;
  label: string;
  provider: ProviderName;
  secret: boolean;
  shared: boolean;
  configured: boolean;
  readable: boolean;
  value: string | null;
  defaultValue: string | null;
  updatedAt: string | null;
};

export type ContentAutomationView = {
  settings: ContentSettings;
  stored: boolean;
  updatedAt: string | null;
  secrets: SecretStatus[];
};

export type ProviderTestResult = {
  provider: ProviderName;
  ok: boolean;
  message: string;
  durationMs: number;
  detail?: { code?: string; status?: number; model?: string };
};

export const PROVIDERS: { id: ProviderName; label: string; usedFor: string }[] =
  [
    {
      id: "anthropic",
      label: "Claude (Anthropic)",
      usedFor: "Writes the blog, SEO fields, banner text and SVG icon",
    },
    {
      id: "cloudflare",
      label: "Cloudflare Workers AI",
      usedFor: "Illustrations (Flux) and duplicate checks (embeddings)",
    },
    {
      id: "openai",
      label: "OpenAI (images)",
      usedFor:
        "Pictures only: blog banner artwork, Instagram and festival photos (GPT Image 2.6). The Test reads the model record and makes no image.",
    },
    {
      id: "gemini",
      label: "Gemini",
      usedFor:
        "Image generation is off unless switched on under Image generation (uses the existing GEMINI_KEY; Gemini text features are not affected)",
    },
    {
      id: "aureon",
      label: "Aureon Music",
      usedFor:
        "Licensed music mixed into Reels (base URL, application key, optional Cloudflare Access token, timeout). The key stays on the server. The Test checks health and counts tracks; it renders nothing.",
    },
    {
      id: "discord",
      label: "Discord alerts",
      usedFor: "Draft-ready, failure and daily summary alerts",
    },
  ];

/** Providers that only show when the server knows them (older servers send no keys for them). */
const OPTIONAL_PROVIDERS: ProviderName[] = ["aureon"];

export const visibleProviders = (secrets: SecretStatus[]) =>
  PROVIDERS.filter(
    (provider) =>
      !OPTIONAL_PROVIDERS.includes(provider.id) ||
      secrets.some((secret) => secret.provider === provider.id),
  );

export const MAX_SLOTS = 6;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const SLOT_NAME = /^[a-z][a-z0-9-]{0,23}$/;

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const str = (value: unknown) => (typeof value === "string" ? value : "");
const nullableStr = (value: unknown) =>
  typeof value === "string" ? value : null;

export const normalizeSecretStatus = (raw: unknown): SecretStatus | null => {
  if (!isObject(raw) || typeof raw.name !== "string") return null;
  return {
    name: raw.name,
    envKey: str(raw.envKey),
    label: str(raw.label) || raw.name,
    provider: str(raw.provider) as ProviderName,
    secret: raw.secret !== false,
    shared: raw.shared === true,
    configured: raw.configured === true,
    readable: raw.readable === true,
    value: nullableStr(raw.value),
    defaultValue: nullableStr(raw.defaultValue),
    updatedAt: nullableStr(raw.updatedAt),
  };
};

/** The backend validates settings; the CRM only checks the envelope. */
export const normalizeContentView = (
  raw: unknown,
): ContentAutomationView | null => {
  if (!isObject(raw) || !isObject(raw.settings)) return null;
  const settings = raw.settings as ContentSettings;
  if (!Array.isArray(settings.slots) || !isObject(settings.images)) return null;
  return {
    settings,
    stored: raw.stored === true,
    updatedAt: nullableStr(raw.updatedAt),
    secrets: (Array.isArray(raw.secrets) ? raw.secrets : [])
      .map(normalizeSecretStatus)
      .filter((item): item is SecretStatus => item !== null),
  };
};

export const normalizeTestResult = (
  raw: unknown,
  provider: ProviderName,
): ProviderTestResult => {
  if (!isObject(raw))
    return {
      provider,
      ok: false,
      message: "The server sent an unexpected response.",
      durationMs: 0,
    };
  return {
    provider,
    ok: raw.ok === true,
    message: str(raw.message) || (raw.ok ? "OK" : "Test failed"),
    durationMs: Number(raw.durationMs) || 0,
    ...(isObject(raw.detail)
      ? { detail: raw.detail as ProviderTestResult["detail"] }
      : {}),
  };
};

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/**
 * Client-side checks mirroring the backend, keyed by the same field paths
 * the backend returns in error.details (e.g. "slots.0.prepareAt").
 */
export const validateContentSettings = (
  settings: ContentSettings,
): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!settings.slots.length) errors.slots = "Add at least one slot";
  if (settings.slots.length > MAX_SLOTS)
    errors.slots = `At most ${MAX_SLOTS} slots`;
  const seen = new Set<string>();
  settings.slots.forEach((slot, index) => {
    if (!SLOT_NAME.test(slot.name))
      errors[`slots.${index}.name`] =
        "Lowercase letters, digits and hyphens, starting with a letter";
    else if (seen.has(slot.name))
      errors[`slots.${index}.name`] = `"${slot.name}" is used twice`;
    seen.add(slot.name);
    if (!TIME.test(slot.prepareAt))
      errors[`slots.${index}.prepareAt`] = "Use HH:MM";
    if (!TIME.test(slot.draftBy))
      errors[`slots.${index}.draftBy`] = "Use HH:MM";
    if (
      TIME.test(slot.prepareAt) &&
      TIME.test(slot.draftBy) &&
      minutes(slot.prepareAt) >= minutes(slot.draftBy)
    )
      errors[`slots.${index}.prepareAt`] =
        "Prepare time must be before the draft time";
  });
  const { logo } = settings.images;
  if (!(logo.widthPercent >= 15 && logo.widthPercent <= 20))
    errors["images.logo.widthPercent"] =
      "Brand rule: 15–20% of the image width";
  if (!(logo.clearSpaceRatio >= 0.25 && logo.clearSpaceRatio <= 1))
    errors["images.logo.clearSpaceRatio"] =
      "Brand rule: at least 0.25 of the logo height";
  for (const field of ["originalUrl", "whiteUrl"] as const) {
    if (!/^https:\/\/\S+$/.test(logo[field]))
      errors[`images.logo.${field}`] = "Must be an https URL";
  }
  if (!settings.images.providerOrder.length)
    errors["images.providerOrder"] = "Pick at least one provider";
  const { dedupe } = settings;
  if (
    !Number.isInteger(dedupe.topicCooldownDays) ||
    dedupe.topicCooldownDays < 0 ||
    dedupe.topicCooldownDays > 365
  )
    errors["dedupe.topicCooldownDays"] = "Whole days, 0–365";
  if (!(dedupe.titleSimilarity >= 0.1 && dedupe.titleSimilarity <= 1))
    errors["dedupe.titleSimilarity"] = "Between 0.1 and 1";
  if (!(dedupe.embeddingSimilarity >= 0.5 && dedupe.embeddingSimilarity <= 1))
    errors["dedupe.embeddingSimilarity"] = "Between 0.5 and 1";
  if (
    !Number.isInteger(settings.bufferTarget) ||
    settings.bufferTarget < 0 ||
    settings.bufferTarget > 20
  )
    errors.bufferTarget = "Whole number, 0–20";
  const photoModel = settings.instagram?.photoModel;
  if (photoModel !== undefined && photoModel.trim().length < 3)
    errors["instagram.photoModel"] = "Enter the Gemini image model id";
  const festivals = settings.festivals;
  if (festivals) {
    if (
      !Number.isInteger(festivals.leadDays) ||
      festivals.leadDays < 1 ||
      festivals.leadDays > 7
    )
      errors["festivals.leadDays"] = "Whole days, 1–7";
    if (!TIME.test(festivals.postAt)) errors["festivals.postAt"] = "Use HH:MM";
    if (festivals.list.length > MAX_FESTIVALS)
      errors["festivals.list"] = `At most ${MAX_FESTIVALS} festivals`;
    const keys = new Set<string>();
    festivals.list.forEach((festival, index) => {
      const name = festival.name.trim();
      if (name.length < 2 || name.length > 60 || !/[a-z0-9]/i.test(name))
        errors[`festivals.list.${index}.name`] = "2–60 characters";
      if (!DATE.test(festival.date) || !realDate(festival.date))
        errors[`festivals.list.${index}.date`] = "Pick a real date";
      const key = festivalKey({ name, date: festival.date });
      if (keys.has(key))
        errors[`festivals.list.${index}.name`] =
          `"${name}" is listed twice on ${festival.date}`;
      keys.add(key);
      if ((festival.note || "").length > 200)
        errors[`festivals.list.${index}.note`] = "At most 200 characters";
      if (
        festival.leadDays !== undefined &&
        (!Number.isInteger(festival.leadDays) ||
          festival.leadDays < 1 ||
          festival.leadDays > 7)
      )
        errors[`festivals.list.${index}.leadDays`] = "Whole days, 1–7";
      if (festival.postAt !== undefined && !TIME.test(festival.postAt))
        errors[`festivals.list.${index}.postAt`] = "Use HH:MM";
      if ((festival.style || "").trim().length > 120)
        errors[`festivals.list.${index}.style`] = "At most 120 characters";
      if ((festival.dateSource || "").trim().length > 200)
        errors[`festivals.list.${index}.dateSource`] = "At most 200 characters";
    });
  }
  if (settings.imageGeneration)
    Object.assign(errors, validateImageGeneration(settings.imageGeneration));
  if (settings.social)
    Object.assign(errors, validateSocialSettings(settings.social));
  if (settings.topicMix)
    Object.assign(errors, validateTopicMix(settings.topicMix));
  const link = settings.links.crmDraftUrl.trim();
  if (link && (!/^https:\/\/\S+$/.test(link) || !link.includes("{id}")))
    errors["links.crmDraftUrl"] =
      "An https link containing {id}, or leave empty";
  return errors;
};

export const settingsChanged = (a: ContentSettings, b: ContentSettings) =>
  JSON.stringify(a) !== JSON.stringify(b);

/** Order a provider list: picked ones first in the given order. */
export const moveProvider = (
  order: ImageProvider[],
  provider: ImageProvider,
  direction: -1 | 1,
): ImageProvider[] => {
  const index = order.indexOf(provider);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= order.length) return order;
  const next = [...order];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
};

export const secretsFor = (secrets: SecretStatus[], provider: ProviderName) =>
  secrets.filter((secret) => secret.provider === provider);

/** "Not set" / masked value / "Not readable" for a credential row. */
export const describeSecret = (secret: SecretStatus): string => {
  if (!secret.configured)
    return secret.defaultValue ? `Default: ${secret.defaultValue}` : "Not set";
  if (!secret.readable) return "Stored, but not readable on the server";
  return secret.value || "Set";
};
