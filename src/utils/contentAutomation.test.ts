import { describe, expect, it } from "vitest";
import {
  describeSecret,
  moveProvider,
  normalizeContentView,
  normalizeTestResult,
  settingsChanged,
  festivalKey,
  validateContentSettings,
  type Festival,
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

describe("festival and Instagram photo settings", () => {
  const withFestivals = (list: Festival[], extra = {}) => ({
    ...settings(),
    instagram: {
      squareDrafts: true,
      imageSource: "gemini_photo" as const,
      photoModel: "gemini-2.5-flash-image",
    },
    festivals: { enabled: true, leadDays: 2, postAt: "08:00", list, ...extra },
  });

  it("accepts a valid calendar and refuses repeats, bad dates and ranges", () => {
    expect(
      validateContentSettings(
        withFestivals([
          { name: "Diwali", date: "2027-10-29", enabled: true },
          { name: "Holi", date: "2027-03-22", enabled: true },
        ]),
      ),
    ).toEqual({});
    const errors = validateContentSettings(
      withFestivals(
        [
          { name: "Diwali", date: "2027-10-29", enabled: true },
          { name: "diwali ", date: "2027-10-29", enabled: true },
          { name: "Holi", date: "2027-02-30", enabled: true },
          { name: "", date: "", enabled: true },
        ],
        { leadDays: 9, postAt: "8am" },
      ),
    );
    expect(errors["festivals.list.1.name"]).toMatch(/listed twice/);
    expect(errors["festivals.list.2.date"]).toMatch(/real date/);
    expect(errors["festivals.list.3.name"]).toBeTruthy();
    expect(errors["festivals.leadDays"]).toBeTruthy();
    expect(errors["festivals.postAt"]).toBeTruthy();
  });

  it("checks the optional per-festival calendar fields", () => {
    const errors = validateContentSettings(
      withFestivals([
        {
          name: "Diwali",
          date: "2027-10-29",
          enabled: true,
          leadDays: 9,
          postAt: "25:00",
          style: "x".repeat(121),
        },
        {
          name: "Sankranti",
          date: "2027-01-14",
          enabled: true,
          leadDays: 3,
          postAt: "07:30",
          recurrence: "fixed",
          category: "telangana",
        },
      ]),
    );
    expect(errors["festivals.list.0.leadDays"]).toBeTruthy();
    expect(errors["festivals.list.0.postAt"]).toBeTruthy();
    expect(errors["festivals.list.0.style"]).toBeTruthy();
    expect(
      Object.keys(errors).some((k) => k.startsWith("festivals.list.1")),
    ).toBe(false);
  });

  it("matches the backend's one-greeting-per-festival-and-date key", () => {
    expect(festivalKey({ name: "Makar Sankranti", date: "2027-01-14" })).toBe(
      "2027-01-14:makar-sankranti",
    );
    const noModel = withFestivals([]);
    noModel.instagram.photoModel = " ";
    expect(
      validateContentSettings(noModel)["instagram.photoModel"],
    ).toBeTruthy();
  });
});
