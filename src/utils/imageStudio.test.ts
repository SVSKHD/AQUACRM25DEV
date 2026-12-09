import { describe, expect, it, vi } from "vitest";
import {
  normalizeStudioBlogs,
  normalizeStudioList,
  normalizeStudioResult,
  studioStatusLabel,
  validateStudioForm,
} from "./imageStudio";
import { createContentAutomationService } from "../services/contentAutomationService";

const JOB = {
  id: "j1",
  key: "2026-12-09:studio-abc12345",
  kind: "studio",
  status: "drafted",
  progress: 5,
  active: false,
  topic: "Hard water stains",
  requestedBy: "Ravi",
  sameConcept: false,
  concept: {
    eyebrow: "Water tip",
    headline: "Say goodbye to white spots",
    scene: "A woman wiping a steel tap",
    caption: "Caption",
  },
  photoUrl: "https://res.cloudinary.com/x/raw.webp",
  finalUrl: "https://res.cloudinary.com/x/final.jpg",
  costUsd: 0.042,
  socialPostId: "p1",
  actions: { requeue: true, sameConcept: true, retry: false },
  history: [],
};

describe("image studio", () => {
  it("reads the queue: concept, GPT photo, final post, cost and actions", () => {
    const list = normalizeStudioList({
      jobs: [JOB, { bad: true }],
      maxQueued: 5,
    });
    expect(list.jobs).toHaveLength(1);
    const job = list.jobs[0];
    expect(job.studioTopic).toBe("Hard water stains");
    expect(job.concept?.headline).toBe("Say goodbye to white spots");
    expect(job.photoUrl).toContain("raw.webp");
    expect(job.finalUrl).toContain("final.jpg");
    expect(job.costUsd).toBe(0.042);
    expect(job.socialPostId).toBe("p1");
    expect(job.actions).toEqual({
      retry: false,
      cancel: false,
      runNow: false,
      requeue: true,
      sameConcept: true,
    });
    expect(studioStatusLabel(job)).toBe("Ready for approval");
    expect(studioStatusLabel({ status: "skipped" })).toBe("Cancelled");
    expect(studioStatusLabel({ status: "failed:image" })).toBe(
      "Failed (image)",
    );
  });

  it("checks the form like the server", () => {
    expect(validateStudioForm({ topic: "", blogId: "", note: "" }).topic).toBe(
      "Enter a topic or pick a blog",
    );
    expect(
      validateStudioForm({ topic: "", blogId: "a".repeat(24), note: "" }),
    ).toEqual({});
    expect(
      validateStudioForm({ topic: "x".repeat(301), blogId: "", note: "" })
        .topic,
    ).toMatch(/300/);
    expect(
      validateStudioForm({ topic: "ok", blogId: "", note: "n".repeat(501) })
        .note,
    ).toMatch(/500/);
  });

  it("sends Generate and Requeue with the request id; results are normalised", async () => {
    const t = {
      get: vi.fn().mockResolvedValue({
        data: { success: true, data: { jobs: [JOB] } },
      }),
      put: vi.fn(),
      delete: vi.fn(),
      post: vi.fn().mockResolvedValue({
        data: {
          success: true,
          data: {
            created: true,
            job: JOB,
            estimateUsd: 0.05,
            run: { started: true },
          },
        },
      }),
    };
    const service = createContentAutomationService(t);
    const queue = await service.getStudio();
    expect(t.get).toHaveBeenCalledWith("/content-automation/studio?limit=30");
    expect(queue.data?.jobs[0].key).toBe(JOB.key);

    const made = await service.generateStudio({
      requestId: "abc12345",
      topic: "  Hard water  ",
      note: "",
    });
    expect(t.post).toHaveBeenCalledWith("/content-automation/studio", {
      requestId: "abc12345",
      topic: "Hard water",
    });
    expect(made.data?.created).toBe(true);
    expect(made.data?.estimateUsd).toBe(0.05);
    expect(made.data?.runStarted).toBe(true);

    await service.requeueStudio(JOB.key, "same_concept", "req99999");
    expect(t.post).toHaveBeenLastCalledWith(
      "/content-automation/studio/2026-12-09%3Astudio-abc12345/requeue",
      { mode: "same_concept", requestId: "req99999" },
    );
    expect(normalizeStudioResult({}).job).toBeNull();
  });
});

describe("normalizeStudioBlogs", () => {
  it("reads the { success, data } shape GET /all-blogs sends, and older shapes", () => {
    const rows = [
      { _id: "b1", title: " Hard water guide ", status: "published" },
      { _id: "b2", title: "Draft post", status: "draft" },
      { _id: "b3", title: "Old blog" },
      { _id: "b4", title: "" },
      { title: "No id" },
    ];
    const expected = [
      { id: "b1", title: "Hard water guide", status: "published" },
      { id: "b2", title: "Draft post", status: "draft" },
      { id: "b3", title: "Old blog", status: "published" },
    ];
    expect(normalizeStudioBlogs({ success: true, data: rows })).toEqual(
      expected,
    );
    expect(normalizeStudioBlogs({ blogs: rows })).toEqual(expected);
    expect(normalizeStudioBlogs(rows)).toEqual(expected);
    expect(normalizeStudioBlogs(null)).toEqual([]);
  });
});
