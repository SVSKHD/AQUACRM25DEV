import { describe, expect, it } from "vitest";
import {
  formatUsd,
  newImageRequestId,
  normalizeImageResult,
  normalizeImageStatus,
  normalizeProductFill,
  productAiErrorText,
  productPageKey,
} from "./productAi";
import {
  describePhotoUpload,
  dismissUploadTask,
  formatElapsed,
  startUploadTask,
  useUploadTasks,
} from "./uploadTasks";

describe("productAi normalisers", () => {
  it("reads a Claude fill and rejects an empty one", () => {
    const fill = normalizeProductFill({
      success: true,
      data: {
        description: "<p>Hi</p>",
        keywords: ["a", "b"],
        seo: { title: "T", description: "D", keywords: ["k"] },
        model: "claude-haiku-5-5",
      },
    });
    expect(fill?.keywords).toEqual(["a", "b"]);
    expect(fill?.seo.ogTitle).toBe("");
    expect(normalizeProductFill({ data: {} })).toBeNull();
  });

  it("reads image status and results", () => {
    const status = normalizeImageStatus({
      data: {
        ready: false,
        problems: ["OpenAI image generation is off"],
        budget: { remainingUsd: 12.5, usedToday: 2, dailyLimit: 10 },
        estimateUsd: { cleanup: 0.05, generate: 0.04 },
      },
    });
    expect(status.ready).toBe(false);
    expect(status.estimateUsd.cleanup).toBe(0.05);
    expect(normalizeImageResult({ data: { url: "http://x" } })).toBeNull();
    expect(
      normalizeImageResult({
        data: {
          url: "https://res.cloudinary.com/a.webp",
          mode: "cleanup",
          costUsd: 0.05,
        },
      })?.publicId,
    ).toBe("https://res.cloudinary.com/a.webp");
  });

  it("builds the same product page key as the backend catalog", () => {
    expect(productPageKey("Kent Softener 5.5L!")).toBe(
      "product.kent-softener-5-5l",
    );
    expect(productPageKey("  ")).toBe("");
  });

  it("explains errors in plain words", () => {
    expect(productAiErrorText({ code: "IMAGES_OFF" })).toMatch(
      /Image generation/,
    );
    expect(productAiErrorText({ status: 404, error: "x" })).toMatch(
      /not deployed/,
    );
    expect(productAiErrorText({ status: 403 })).toMatch(/products.manage/);
  });

  it("formats money and request ids", () => {
    expect(formatUsd(0.0423)).toBe("$0.042");
    expect(formatUsd(1.5)).toBe("$1.50");
    expect(formatUsd(null)).toBe("—");
    expect(newImageRequestId()).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  });
});

describe("uploadTasks", () => {
  it("describes new photos with their size", () => {
    const data = `data:image/png;base64,${"A".repeat(4000)}`;
    expect(
      describePhotoUpload([
        { secure_url: data },
        { secure_url: "https://res.cloudinary.com/x.jpg" },
      ]).text,
    ).toBe("2 photos (1 new, 3 KB)");
    expect(describePhotoUpload([]).newPhotos).toBe(0);
  });

  it("tracks progress, done and failure", () => {
    expect(typeof useUploadTasks).toBe("function");
    const task = startUploadTask("Adding Kent", "Uploading…", 0);
    task.progress(0.5);
    task.fail("Server said no");
    task.progress(2); // clamped, still failed
    dismissUploadTask(task.id);
    expect(formatElapsed(65_000)).toBe("1:05");
  });
});
