import { describe, expect, it, vi } from "vitest";
import {
  needsResolving,
  normalizeImageStatus,
  validateImageGeneration,
  type ImageGenerationSettings,
} from "./imageGeneration";
import { createContentAutomationService } from "../services/contentAutomationService";

const GEN: ImageGenerationSettings = {
  provider: "openai",
  openai: {
    enabled: false,
    model: "gpt-image-2.6-flare",
    premiumModel: "gpt-image-2.6-sunburst",
    premiumEnabled: false,
    quality: "medium",
    complexity: "medium",
    outputFormat: "webp",
    maxSizeKb: 1024,
    useFor: { blogBanners: true, instagram: true, festivals: true },
  },
  geminiImagesEnabled: false,
  budget: { totalUsd: 50, capUsd: 48, warnBelowUsd: 5, dailyLimit: 10 },
};

describe("image generation settings", () => {
  it("accepts the defaults and mirrors the backend budget rules", () => {
    expect(validateImageGeneration(GEN)).toEqual({});
    const bad = structuredClone(GEN);
    bad.budget.capUsd = 60;
    bad.budget.dailyLimit = 1.5;
    bad.openai.maxSizeKb = Number.NaN;
    expect(validateImageGeneration(bad)).toMatchObject({
      "imageGeneration.budget.capUsd":
        "The spending cap cannot be above the total budget",
      "imageGeneration.budget.dailyLimit": "Whole number, 0–100",
      "imageGeneration.openai.maxSizeKb": "Whole KB, 200–4096",
    });
    const warn = structuredClone(GEN);
    warn.budget.warnBelowUsd = 49;
    expect(Object.keys(validateImageGeneration(warn))).toEqual([
      "imageGeneration.budget.warnBelowUsd",
    ]);
  });

  it("reads the status, budget and requests; uncertain ones need resolving", () => {
    const status = normalizeImageStatus({
      provider: "openai",
      enabled: false,
      keySet: false,
      model: "gpt-image-2.6-flare",
      ready: false,
      problems: ["OpenAI API key is not set", 3],
      budget: {
        spentUsd: 1.2,
        reservedUsd: 0.05,
        remainingUsd: 46.75,
        capUsd: 48,
      },
      usage: [
        {
          key: "a",
          status: "uncertain",
          costUsd: 0.07,
          costSource: "estimate",
        },
        { key: "b", status: "succeeded", imageUrl: "https://x/y.webp" },
        { key: "c", status: "weird" },
        { nope: true },
      ],
    });
    expect(status?.problems).toEqual(["OpenAI API key is not set"]);
    expect(status?.budget.remainingUsd).toBe(46.75);
    expect(status?.approvalRequired).toBe(true);
    expect(status?.autoPublish).toBe(false);
    expect(status?.usage.map((u) => u.key)).toEqual(["a", "b", "c"]);
    expect(status?.usage[2].status).toBe("failed");
    expect(status?.usage.map(needsResolving)).toEqual([true, false, false]);
    expect(normalizeImageStatus({})).toBeNull();
  });

  it("calls the image endpoints with encoded keys and never sends a key", async () => {
    const t = {
      get: vi.fn().mockResolvedValue({
        data: { data: { model: "gpt-image-2.6-flare", usd: 0.0479 } },
      }),
      put: vi.fn(),
      post: vi.fn().mockResolvedValue({
        data: {
          data: { key: "2026-12-10:morning:image:v0", status: "abandoned" },
        },
      }),
      delete: vi.fn(),
    };
    const service = createContentAutomationService(t);
    const estimate = await service.estimateImage("high", "1536x1024");
    expect(t.get).toHaveBeenCalledWith(
      "/content-automation/images/estimate?quality=high&size=1536x1024",
    );
    expect(estimate.data?.usd).toBe(0.0479);
    const resolved = await service.resolveImage("2026-12-10:morning:image:v0");
    expect(t.post).toHaveBeenCalledWith(
      "/content-automation/images/2026-12-10%3Amorning%3Aimage%3Av0/resolve",
    );
    expect(resolved.data?.status).toBe("abandoned");
    await service.reconcileImages(3.42, "usage page");
    expect(t.post).toHaveBeenLastCalledWith(
      "/content-automation/images/budget/reconcile",
      { spentUsd: 3.42, note: "usage page" },
    );
  });
});
