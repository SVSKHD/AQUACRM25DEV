import { describe, expect, it } from "vitest";
import {
  describeJob,
  normalizeBoardJob,
  normalizeSlotBoard,
  statusLabel,
  statusTone,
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
      watchdog: null,
    });
  });
});
