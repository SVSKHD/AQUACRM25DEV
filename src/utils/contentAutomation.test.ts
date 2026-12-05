import { describe, expect, it } from "vitest";
import {
  describeSecret,
  moveProvider,
  normalizeContentView,
  normalizeTestResult,
  settingsChanged,
  validateContentSettings,
  type ContentSettings,
  type SecretStatus,
} from "./contentAutomation";

const settings = (): ContentSettings => ({
  enabled: false,
  timezone: "Asia/Kolkata",
  slots: [
    { name: "morning", prepareAt: "05:00", draftBy: "08:00" },
    { name: "afternoon", prepareAt: "09:00", draftBy: "12:00" },
    { name: "evening", prepareAt: "14:00", draftBy: "17:00" },
  ],
  dedupe: {
    topicCooldownDays: 90,
    titleSimilarity: 0.5,
    embeddingSimilarity: 0.85,
    embeddingModel: "@cf/baai/bge-base-en-v1.5",
  },
  bufferTarget: 5,
  images: {
    mode: "svg",
    providerOrder: ["cloudflare", "gemini"],
    cloudflareModel: "@cf/black-forest-labs/flux-1-schnell",
    geminiModel: "gemini-2.5-flash-image",
    logo: {
      originalUrl: "https://res.cloudinary.com/x/logo.png",
      whiteUrl: "https://res.cloudinary.com/x/logo-white.png",
      widthPercent: 16,
      clearSpaceRatio: 0.25,
    },
  },
  alerts: { discordWebhookSecretKey: "discord_webhook" },
  links: { crmDraftUrl: "" },
});

describe("validateContentSettings", () => {
  it("accepts the defaults", () => {
    expect(validateContentSettings(settings())).toEqual({});
  });

  it("uses the backend's field paths", () => {
    const s = settings();
    s.slots[0].prepareAt = "09:00";
    s.slots[1].name = "morning";
    s.images.logo.widthPercent = 25;
    s.images.logo.whiteUrl = "http://insecure.test/logo.png";
    s.bufferTarget = 2.5;
    s.links.crmDraftUrl = "https://crm.test/blogs";
    expect(Object.keys(validateContentSettings(s)).sort()).toEqual(
      [
        "bufferTarget",
        "images.logo.whiteUrl",
        "images.logo.widthPercent",
        "links.crmDraftUrl",
        "slots.0.prepareAt",
        "slots.1.name",
      ].sort(),
    );
  });

  it("flags empty numbers (NaN) and empty provider lists", () => {
    const s = settings();
    s.dedupe.titleSimilarity = Number.NaN;
    s.images.providerOrder = [];
    const errors = validateContentSettings(s);
    expect(errors["dedupe.titleSimilarity"]).toBeTruthy();
    expect(errors["images.providerOrder"]).toBeTruthy();
  });
});

describe("helpers", () => {
  it("moves providers within bounds", () => {
    expect(moveProvider(["cloudflare", "gemini"], "gemini", -1)).toEqual([
      "gemini",
      "cloudflare",
    ]);
    expect(moveProvider(["cloudflare", "gemini"], "cloudflare", -1)).toEqual([
      "cloudflare",
      "gemini",
    ]);
  });

  it("detects changes", () => {
    const a = settings();
    const b = settings();
    expect(settingsChanged(a, b)).toBe(false);
    b.enabled = true;
    expect(settingsChanged(a, b)).toBe(true);
  });

  it("describes credentials without values", () => {
    const base: SecretStatus = {
      name: "anthropic_model",
      envKey: "CONTENT_ANTHROPIC_MODEL",
      label: "Anthropic model",
      provider: "anthropic",
      secret: false,
      shared: false,
      configured: false,
      readable: false,
      value: null,
      defaultValue: "claude-haiku-5-5",
      updatedAt: null,
    };
    expect(describeSecret(base)).toBe("Default: claude-haiku-5-5");
    expect(
      describeSecret({
        ...base,
        configured: true,
        readable: true,
        value: "••••abcd",
      }),
    ).toBe("••••abcd");
    expect(describeSecret({ ...base, configured: true })).toMatch(
      /not readable/,
    );
  });

  it("normalises the server view and test results", () => {
    expect(normalizeContentView(null)).toBeNull();
    const view = normalizeContentView({
      settings: settings(),
      stored: true,
      secrets: [{ name: "discord_webhook", provider: "discord" }, "junk"],
    });
    expect(view?.stored).toBe(true);
    expect(view?.secrets).toHaveLength(1);
    expect(view?.secrets[0].secret).toBe(true);
    expect(normalizeTestResult("x", "gemini").ok).toBe(false);
    expect(
      normalizeTestResult(
        { ok: true, message: "Gemini OK", durationMs: 40 },
        "gemini",
      ),
    ).toMatchObject({ ok: true, message: "Gemini OK", durationMs: 40 });
  });
});
