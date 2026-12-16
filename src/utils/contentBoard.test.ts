import { describe, expect, it } from "vitest";
import {
  describeJob,
  normalizeBoardJob,
  normalizeSlotBoard,
  statusLabel,
  statusTone,
  isDue,
  jobActions,
  normalizeJobDetail,
  jobStatusLabel,
  normalizeBannerCandidates,
  normalizeBannerRequest,
} from "./contentBoard";

const JOB = {
  id: "j1",
  key: "2026-12-05:afternoon",
  kind: "slot",
  date: "2026-12-05",
  slot: "afternoon",
  status: "image_raw",
  progress: 2,
  steps: 5,
  active: true,
  running: false,
  prepareAt: "2026-12-05T03:30:00.000Z",
  draftBy: "2026-12-05T06:30:00.000Z",
  attempts: 0,
  maxAttempts: 3,
  warnings: ["Title is 48 characters", 5],
  history: [{ status: "planned", at: "2026-12-05T03:31:00.000Z" }, "junk"],
};

describe("slot board helpers", () => {
  it("normalises a board and drops malformed jobs", () => {
    const board = normalizeSlotBoard({
      date: "2026-12-05",
      timezone: "Asia/Kolkata",
      enabled: true,
      slots: [{ name: "afternoon", prepareAt: "09:00", draftBy: "12:00" }],
      jobs: [JOB, { id: "broken" }],
      buffer: {
        target: 5,
        ready: 1,
        jobs: [
          {
            ...JOB,
            id: "b1",
            key: "buffer:1",
            kind: "buffer",
            status: "buffer",
          },
        ],
      },
    });
    expect(board?.jobs).toHaveLength(1);
    expect(board?.jobs[0].warnings).toEqual(["Title is 48 characters"]);
    expect(board?.jobs[0].history).toHaveLength(1);
    expect(board?.buffer.jobs[0].kind).toBe("buffer");
    expect(normalizeSlotBoard({})).toBeNull();
    expect(normalizeSlotBoard(null)).toBeNull();
  });

  it("labels statuses and picks a tone", () => {
    expect(statusLabel("failed:brand")).toBe("Failed (banner)");
    expect(statusLabel("drafted")).toBe("Draft ready");
    const job = normalizeBoardJob(JOB)!;
    expect(statusTone(job)).toBe("neutral");
    expect(statusTone({ ...job, running: true })).toBe("working");
    expect(statusTone({ ...job, status: "failed:write" })).toBe("error");
    expect(statusTone({ ...job, status: "drafted" })).toBe("done");
  });

  it("describes what a job is doing", () => {
    const job = normalizeBoardJob(JOB)!;
    const now = Date.parse("2026-12-05T04:00:00.000Z");
    expect(describeJob(job, "Asia/Kolkata", now)).toMatch(/next run/);
    expect(
      describeJob(
        {
          ...job,
          attempts: 1,
          nextAttemptAt: "2026-12-05T04:01:00.000Z",
          lastError: {
            stage: "image",
            code: "TIMEOUT",
            message: "Gemini timed out",
            at: null,
          },
        },
        "Asia/Kolkata",
        now,
      ),
    ).toMatch(/^Retry 2 of 3 at .*Gemini timed out/);
    expect(
      describeJob(
        { ...job, status: "missed", filledBy: "buffer:1" },
        "Asia/Kolkata",
        now,
      ),
    ).toMatch(/spare post buffer:1/);
    expect(
      describeJob({ ...job, status: "drafted" }, "Asia/Kolkata", now),
    ).toMatch(/Review and publish it in Products → Blogs/);
  });

  it("reads the health strip and tolerates a missing one", () => {
    const board = normalizeSlotBoard({
      date: "2026-12-05",
      jobs: [],
      buffer: {},
      health: {
        dispatcher: {
          enabled: true,
          lastRunAt: "2026-12-05T06:05:00.000Z",
          lastStatus: "success",
        },
        watchdog: {
          checkedAt: "2026-12-05T06:10:00.000Z",
          findings: [
            { key: "at_risk:x", level: "warning", message: "x is at risk" },
            { key: "odd", level: "weird", message: "kept as a warning" },
            { key: "broken" },
          ],
        },
      },
    });
    expect(board?.health.dispatcher?.lastStatus).toBe("success");
    expect(board?.health.watchdog?.findings.map((f) => f.level)).toEqual([
      "warning",
      "warning",
    ]);
    expect(normalizeSlotBoard({ date: "2026-12-05" })?.health).toEqual({
      dispatcher: null,
      watchdogJob: null,
      watchdog: null,
    });
  });

  it("offers only the actions that fit the job", () => {
    const now = Date.parse("2026-12-05T04:00:00.000Z");
    const base = normalizeBoardJob(JOB)!;
    expect(jobActions(base)).toEqual({
      retry: false,
      skip: true,
      runNow: true,
    });
    const later = {
      ...base,
      status: "planned",
      progress: 0,
      prepareAt: "2026-12-05T05:00:00.000Z",
    };
    expect(isDue(later, now)).toBe(false);
    expect(jobActions(later).runNow).toBe(true);
    const failed = { ...base, status: "failed:image", active: false };
    expect(jobActions(failed)).toEqual({
      retry: true,
      skip: false,
      runNow: false,
    });
    expect(
      jobActions({ ...failed, filledBy: "2026-12-05:buffer-1" }).retry,
    ).toBe(false);
    expect(jobActions({ ...base, running: true })).toEqual({
      retry: false,
      skip: false,
      runNow: false,
    });
    expect(jobActions({ ...base, kind: "buffer" }).skip).toBe(false);
    expect(statusLabel("skipped")).toBe("Skipped");
    expect(
      describeJob(
        { ...base, status: "skipped", active: false },
        "Asia/Kolkata",
      ),
    ).toMatch(/Resume/);
  });

  it("normalises a job detail and keeps only usable parts", () => {
    const detail = normalizeJobDetail({
      ...JOB,
      actions: { retry: true, skip: "yes" },
      article: {
        title: "Hard water",
        html: "<p>Hi</p>",
        keywords: ["hard water", 3],
        usage: { inputTokens: 1200, outputTokens: 3400 },
      },
      image: { provider: "svg", tried: [{ provider: "cloudflare" }, "svg"] },
      checks: {
        checks: [{ id: "words", ok: true, detail: "1,200 words" }, "x"],
      },
    });
    expect(detail?.actions).toEqual({
      retry: true,
      skip: false,
      runNow: false,
    });
    expect(detail?.article?.keywords).toEqual(["hard water"]);
    expect(detail?.article?.outputTokens).toBe(3400);
    expect(detail?.image?.tried).toEqual(["cloudflare", "svg"]);
    expect(detail?.checks?.checks).toHaveLength(1);
    expect(detail?.plan).toBeNull();
    expect(normalizeJobDetail({ id: "x" })).toBeNull();
  });

  it("handles banner jobs for existing drafts", () => {
    const board = normalizeSlotBoard({
      date: "2026-12-06",
      jobs: [JOB],
      banners: {
        jobs: [
          {
            ...JOB,
            id: "b1",
            key: "2026-12-06:banner-x",
            kind: "banner",
            status: "drafted",
          },
        ],
      },
    });
    const banner = board!.banners.jobs[0];
    expect(banner.kind).toBe("banner");
    expect(jobStatusLabel(banner)).toBe("Banner added");
    expect(jobStatusLabel({ kind: "slot", status: "drafted" })).toBe(
      "Draft ready",
    );
    expect(describeJob(banner, "Asia/Kolkata")).toMatch(/Banner added/);
    expect(jobActions(banner).skip).toBe(false);
    expect(normalizeSlotBoard({ date: "2026-12-06" })!.banners.jobs).toEqual(
      [],
    );
  });

  it("normalises banner candidates and request results", () => {
    const list = normalizeBannerCandidates({
      total: 2,
      drafts: [
        {
          blogId: "a1",
          title: "Hard water",
          bannerJob: { key: "k", status: "planned" },
        },
        { title: "no id" },
      ],
    });
    expect(list.total).toBe(2);
    expect(list.drafts).toHaveLength(1);
    expect(list.drafts[0].bannerJob).toEqual({ key: "k", status: "planned" });
    expect(
      normalizeBannerRequest({
        queued: [{ blogId: "a1", key: "k" }],
        skipped: [{ blogId: "b2", reason: "has_image" }],
      }),
    ).toEqual({
      queued: [{ blogId: "a1", key: "k" }],
      skipped: [{ blogId: "b2", reason: "has_image" }],
    });
  });

  it("shows Instagram jobs separately with their own labels", () => {
    const board = normalizeSlotBoard({
      date: "2026-12-05",
      social: {
        jobs: [
          {
            ...JOB,
            id: "s1",
            key: "2026-12-05:ig-afternoon",
            kind: "social",
            status: "drafted",
            socialPostId: "p1",
            sourceJob: "2026-12-05:afternoon",
          },
        ],
      },
    });
    const job = board!.social.jobs[0];
    expect(job.kind).toBe("social");
    expect(job.socialPostId).toBe("p1");
    expect(jobStatusLabel(job)).toBe("Ready for approval");
    expect(describeJob(job, "Asia/Kolkata")).toMatch(/Social Posts/);
    expect(normalizeSlotBoard({ date: "2026-12-05" })!.social.jobs).toEqual([]);
  });
});
