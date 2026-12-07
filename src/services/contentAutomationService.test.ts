import { describe, expect, it, vi } from "vitest";
import { createContentAutomationService } from "./contentAutomationService";

// Mocked transport only: nothing here reaches the real backend.
const transport = (responses: {
  get?: object;
  put?: object;
  post?: object;
  delete?: object;
}) => ({
  get: vi.fn().mockResolvedValue(responses.get ?? {}),
  put: vi.fn().mockResolvedValue(responses.put ?? {}),
  post: vi.fn().mockResolvedValue(responses.post ?? {}),
  delete: vi.fn().mockResolvedValue(responses.delete ?? {}),
});

const VIEW = {
  settings: { enabled: false, slots: [], images: { mode: "svg" } },
  stored: false,
  updatedAt: null,
  secrets: [
    {
      name: "anthropic_api_key",
      provider: "anthropic",
      secret: true,
      configured: true,
      readable: true,
      value: "••••WXYZ",
    },
  ],
};

describe("contentAutomationService", () => {
  it("loads settings and masked credentials", async () => {
    const t = transport({ get: { data: { success: true, data: VIEW } } });
    const result = await createContentAutomationService(t).get();
    expect(t.get).toHaveBeenCalledWith("/content-automation/settings");
    expect(result.data?.secrets[0].value).toBe("••••WXYZ");
  });

  it("sends a credential only in the body, never the URL", async () => {
    const t = transport({ put: { data: { success: true, data: VIEW } } });
    await createContentAutomationService(t).setSecret(
      "anthropic_api_key",
      "sk-ant-secret",
    );
    const [url, body] = t.put.mock.calls[0];
    expect(url).toBe("/content-automation/secrets/anthropic_api_key");
    expect(url).not.toContain("sk-ant-secret");
    expect(body).toEqual({ value: "sk-ant-secret" });
  });

  it("passes validation details through on a failed save", async () => {
    const t = transport({
      put: {
        error: "Invalid settings",
        status: 400,
        code: "SETTINGS_INVALID",
        details: { "slots.0.prepareAt": "prepareAt must be earlier" },
      },
    });
    const result = await createContentAutomationService(t).saveSettings(
      VIEW.settings as never,
    );
    expect(t.put).toHaveBeenCalledWith("/content-automation/settings", {
      settings: VIEW.settings,
    });
    expect(result.code).toBe("SETTINGS_INVALID");
    expect(result.details).toEqual({
      "slots.0.prepareAt": "prepareAt must be earlier",
    });
  });

  it("runs a provider test and normalises the result", async () => {
    const t = transport({
      post: {
        data: {
          success: true,
          data: {
            ok: false,
            message: "Invalid Anthropic API key",
            durationMs: 120,
          },
        },
      },
    });
    const result =
      await createContentAutomationService(t).testProvider("anthropic");
    expect(t.post).toHaveBeenCalledWith(
      "/content-automation/providers/anthropic/test",
    );
    expect(result.data).toMatchObject({ provider: "anthropic", ok: false });
  });

  it("reports an unexpected payload instead of throwing", async () => {
    const t = transport({ get: { data: { success: true, data: "nope" } } });
    const result = await createContentAutomationService(t).get();
    expect(result.error).toMatch(/unexpected/);
  });

  it("loads the slot board for a day and passes errors through", async () => {
    const t = transport({
      get: {
        data: {
          success: true,
          data: { date: "2026-12-05", jobs: [], buffer: {} },
        },
      },
    });
    const result =
      await createContentAutomationService(t).getBoard("2026-12-05");
    expect(t.get).toHaveBeenCalledWith(
      "/content-automation/jobs?date=2026-12-05",
    );
    expect(result.data?.date).toBe("2026-12-05");

    const failing = transport({
      get: { error: "Bad date", status: 400, code: "INVALID_DATE" },
    });
    const failed = await createContentAutomationService(failing).getBoard();
    expect(failing.get).toHaveBeenCalledWith("/content-automation/jobs");
    expect(failed).toMatchObject({
      error: "Bad date",
      status: 400,
      code: "INVALID_DATE",
    });
  });

  it("sends job actions with the status the board showed", async () => {
    const t = transport({
      post: {
        data: {
          success: true,
          data: {
            job: { id: "j1", key: "2026-12-06:morning", status: "planned" },
            run: { started: false, reason: "already_running" },
            deadlineMoved: true,
          },
        },
      },
    });
    const service = createContentAutomationService(t);
    const result = await service.jobAction(
      "2026-12-06:morning",
      "retry",
      "failed:image",
    );
    expect(t.post).toHaveBeenCalledWith(
      "/content-automation/jobs/2026-12-06%3Amorning/retry",
      { status: "failed:image" },
    );
    expect(result.data).toMatchObject({
      deadlineMoved: true,
      run: { started: false, reason: "already_running" },
    });
    expect(result.data?.job?.status).toBe("planned");

    const refused = transport({
      post: { error: "moved", status: 409, code: "JOB_CHANGED" },
    });
    const failed = await createContentAutomationService(refused).jobAction(
      "k",
      "skip",
      "planned",
    );
    expect(failed).toMatchObject({ status: 409, code: "JOB_CHANGED" });
  });

  it("loads one job and runs the watchdog now", async () => {
    const t = transport({
      get: {
        data: {
          success: true,
          data: {
            id: "j1",
            key: "k:1",
            status: "drafted",
            article: { html: "<p>x</p>" },
          },
        },
      },
      post: { data: { success: true, data: { started: true } } },
    });
    const service = createContentAutomationService(t);
    const detail = await service.getJob("k:1");
    expect(t.get).toHaveBeenCalledWith("/content-automation/jobs/k%3A1");
    expect(detail.data?.article?.html).toBe("<p>x</p>");
    const run = await service.runNow("watchdog");
    expect(t.post).toHaveBeenCalledWith("/content-automation/run/watchdog");
    expect(run.data).toEqual({ started: true, reason: null });
  });

  it("lists image-less drafts and queues banners", async () => {
    const t1 = transport({
      get: {
        data: {
          success: true,
          data: { page: 2, limit: 50, total: 60, drafts: [] },
        },
      },
      post: {
        data: {
          success: true,
          data: { queued: [{ blogId: "a", key: "k" }], skipped: [] },
        },
      },
    });
    const service = createContentAutomationService(t1);
    const list = await service.getBannerCandidates(2);
    expect(t1.get).toHaveBeenCalledWith(
      "/content-automation/banners/candidates?status=draft&page=2&limit=50",
    );
    expect(list.data?.total).toBe(60);
    await service.getBannerCandidates(1, "published");
    expect(t1.get).toHaveBeenLastCalledWith(
      "/content-automation/banners/candidates?status=published&page=1&limit=50",
    );
    const queued = await service.requestBanners(["a"]);
    // Drafts: allowPublished is never sent.
    expect(t1.post).toHaveBeenCalledWith("/content-automation/banners", {
      blogIds: ["a"],
    });
    expect(queued.data?.queued).toHaveLength(1);
    await service.requestBanners(["b"], { allowPublished: true });
    expect(t1.post).toHaveBeenLastCalledWith("/content-automation/banners", {
      blogIds: ["b"],
      allowPublished: true,
    });
  });
});
