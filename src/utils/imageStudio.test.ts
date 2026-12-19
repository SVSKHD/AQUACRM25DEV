import { describe, expect, it, vi } from "vitest";
import {
  compositionLabel,
  normalizeStudioBlogs,
  normalizeStudioList,
  normalizeStudioResult,
  studioActivity,
  studioErrorText,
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

describe("Image studio progress and errors in plain words", () => {
  const now = Date.parse("2026-12-15T10:00:00.000Z");
  const base = {
    active: true,
    running: true,
    progress: 1,
    startedAt: "2026-12-15T09:59:18.000Z",
    nextAttemptAt: null,
    attempts: 0,
    maxAttempts: 3,
  };

  it("says what is running and for how long", () => {
    expect(studioActivity(base, now)).toEqual({
      text: "GPT Image is making the photo…",
      detail: "running 0:42 · usually 30–90 seconds",
      waiting: false,
    });
    expect(studioActivity({ ...base, progress: 0 }, now)?.text).toBe(
      "Claude is writing the concept…",
    );
  });

  it("shows a queue wait and a retry countdown", () => {
    expect(
      studioActivity({ ...base, running: false, progress: 0 }, now),
    ).toMatchObject({ text: "Waiting in the queue", waiting: true });
    expect(
      studioActivity(
        {
          ...base,
          running: false,
          progress: 0,
          attempts: 1,
          nextAttemptAt: "2026-12-15T10:01:05.000Z",
        },
        now,
      ),
    ).toEqual({
      text: "Trying again in 1:05",
      detail: "claude is writing the concept · attempt 2 of 3",
      waiting: true,
    });
    expect(studioActivity({ ...base, active: false }, now)).toBeNull();
  });

  it("turns the structured-output error into plain words", () => {
    const error = studioErrorText({
      stage: "write",
      code: "INVALID_OUTPUT",
      message:
        "Failed to parse structured output: Error: Failed to parse structured output: scene: Too big: expected string to have <=400 characters",
      at: null,
    })!;
    expect(error.step).toBe("Concept");
    expect(error.message).toBe(
      "Claude's concept came back longer than allowed.",
    );
    expect(error.technical).toMatch(/<=400 characters/);
    expect(
      studioErrorText({
        stage: "image",
        code: "DAILY_LIMIT",
        message: "x",
        at: null,
      })?.message,
    ).toMatch(/limit is used up/);
    expect(studioErrorText(null)).toBeNull();
  });
});

describe("Image studio concept subjects", () => {
  it("reads the products and people, and tolerates older concepts", () => {
    const list = normalizeStudioList({
      jobs: [
        {
          ...JOB,
          concept: {
            headline: "Softener and sand filter",
            scene: "A terrace utility corner",
            subjects: [
              { name: "water softener", look: "tall blue vessel" },
              { look: "no name" },
            ],
            people: "A technician fitting pipes",
          },
        },
        { ...JOB, id: "j2", key: "k2", concept: { headline: "Old" } },
      ],
    });
    expect(list.jobs[0].concept?.subjects).toEqual([
      { name: "water softener", look: "tall blue vessel" },
    ]);
    expect(list.jobs[0].concept?.people).toBe("A technician fitting pipes");
    expect(list.jobs[1].concept?.subjects).toEqual([]);
    expect(list.jobs[1].concept?.people).toBeNull();
  });
});

describe("Image studio creative direction (v2)", () => {
  it("reads the direction, the visual check and the catalogue references", () => {
    const list = normalizeStudioList({
      jobs: [
        {
          ...JOB,
          concept: {
            headline: "Soft water, lower bills",
            creativeVersion: 2,
            direction: {
              message: "Soft water keeps the heater efficient",
              composition: "problem_solution",
              compositionReason: "Scale versus clean element",
              humanPresence: { needed: false, reason: "The product tells it" },
              detail: { subject: "control valve", why: "shows the timer" },
              motion: "slow_zoom_in",
              subjects: [
                {
                  name: "automatic softener",
                  look: "blue vessel",
                  role: "hero",
                  catalogueId: "p1",
                },
                { name: "brine tank", look: "white tank", role: "other" },
              ],
            },
          },
          visualCheck: {
            passed: true,
            score: 8,
            summary: "Softener is clear",
            warnings: ["brand fit doubtful", 3],
            rejected: [
              { url: "https://x/1.jpg", score: 3, failures: ["no product"] },
            ],
          },
          catalogueReferences: [
            { productId: "p1", title: "Auto softener 25 L" },
          ],
        },
        { ...JOB, id: "j2", key: "k2", concept: { headline: "Old" } },
      ],
    });
    const [v2, old] = list.jobs;
    expect(v2.concept?.creativeVersion).toBe(2);
    expect(v2.concept?.direction).toMatchObject({
      composition: "problem_solution",
      peopleNeeded: false,
      peopleReason: "The product tells it",
      detail: { subject: "control valve", why: "shows the timer" },
      motion: "slow_zoom_in",
    });
    expect(v2.concept?.direction?.subjects.map((s) => s.role)).toEqual([
      "hero",
      "secondary",
    ]);
    expect(v2.concept?.direction?.subjects[1].catalogueId).toBeNull();
    expect(v2.visualCheck).toMatchObject({
      passed: true,
      skipped: false,
      score: 8,
    });
    expect(v2.visualCheck?.warnings).toEqual(["brand fit doubtful"]);
    expect(v2.visualCheck?.rejected[0].failures).toEqual(["no product"]);
    expect(v2.catalogueReferences).toEqual(["Auto softener 25 L"]);
    expect(compositionLabel("problem_solution")).toBe("Problem and solution");
    expect(compositionLabel("new_style")).toBe("new style");
    expect(old.concept?.direction).toBeNull();
    expect(old.concept?.creativeVersion).toBeNull();
    expect(old.visualCheck).toBeNull();
    expect(old.catalogueReferences).toEqual([]);
  });
});
