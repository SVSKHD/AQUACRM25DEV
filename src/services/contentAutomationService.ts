import { api, type ApiResponse } from "./api";
import {
  normalizeContentView,
  normalizeTestResult,
  type ContentAutomationView,
  type ContentSettings,
  type ProviderName,
  type ProviderTestResult,
} from "../utils/contentAutomation";
import {
  normalizeBannerCandidates,
  normalizeBannerRequest,
  normalizeBoardJob,
  normalizeJobDetail,
  normalizeSlotBoard,
  type BannerCandidates,
  type BannerListStatus,
  type BannerRequestResult,
  type BoardJob,
  type JobDetail,
  type SlotBoard,
} from "../utils/contentBoard";

export type JobActionName = "retry" | "skip" | "run-now";
export type RunResult = { started: boolean; reason: string | null };
export type JobActionResult = {
  job: BoardJob | null;
  run: RunResult | null;
  deadlineMoved: boolean;
};

const runResult = (raw: unknown): RunResult => {
  const value =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    started: value.started === true,
    reason: typeof value.reason === "string" ? value.reason : null,
  };
};

const actionResult = (raw: unknown): JobActionResult => {
  const value =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    job: normalizeBoardJob(value.job),
    run: value.run ? runResult(value.run) : null,
    deadlineMoved: value.deadlineMoved === true,
  };
};

// /v1/crm/content-automation — settings and provider credentials for the
// automated blog-draft pipeline. settings.read: get; settings.manage: the
// rest. Calls never throw. Credential values travel only in request bodies
// (never URLs) and are never logged or stored in the browser.

type Transport = Pick<typeof api, "get" | "put" | "post" | "delete">;
type Envelope = { success?: boolean; data?: unknown };
export type Result<T> = Pick<
  ApiResponse<T>,
  "data" | "error" | "status" | "code" | "details"
>;

const failure = <T>(response: ApiResponse<unknown>): Result<T> => ({
  error: response.error,
  status: response.status,
  code: response.code,
  details: response.details,
});

const viewFrom = (response: ApiResponse<Envelope>) => {
  if (response.error) return failure<ContentAutomationView>(response);
  const view = normalizeContentView(response.data?.data);
  return view
    ? { data: view }
    : { error: "The server sent an unexpected response." };
};

export const createContentAutomationService = (transport: Transport = api) => ({
  async get(): Promise<Result<ContentAutomationView>> {
    return viewFrom(
      await transport.get<Envelope>("/content-automation/settings"),
    );
  },

  async saveSettings(
    settings: ContentSettings,
  ): Promise<Result<ContentAutomationView>> {
    return viewFrom(
      await transport.put<Envelope>("/content-automation/settings", {
        settings,
      }),
    );
  },

  async setSecret(
    name: string,
    value: string,
  ): Promise<Result<ContentAutomationView>> {
    return viewFrom(
      await transport.put<Envelope>(
        `/content-automation/secrets/${encodeURIComponent(name)}`,
        { value },
      ),
    );
  },

  async removeSecret(name: string): Promise<Result<ContentAutomationView>> {
    return viewFrom(
      await transport.delete<Envelope>(
        `/content-automation/secrets/${encodeURIComponent(name)}`,
      ),
    );
  },

  // Slot board (read-only): one day's jobs, default today on the server.
  async getBoard(date?: string): Promise<Result<SlotBoard>> {
    const query = date ? `?date=${encodeURIComponent(date)}` : "";
    const response = await transport.get<Envelope>(
      `/content-automation/jobs${query}`,
    );
    if (response.error) return failure(response);
    const board = normalizeSlotBoard(response.data?.data);
    return board
      ? { data: board }
      : { error: "The server sent an unexpected response." };
  },

  // One job in full (plan, article, image, banner, checks, draft, history).
  async getJob(key: string): Promise<Result<JobDetail>> {
    const response = await transport.get<Envelope>(
      `/content-automation/jobs/${encodeURIComponent(key)}`,
    );
    if (response.error) return failure(response);
    const detail = normalizeJobDetail(response.data?.data);
    return detail
      ? { data: detail }
      : { error: "The server sent an unexpected response." };
  },

  // Retry / skip / run now. `status` is what the board showed; the server
  // refuses with JOB_CHANGED if the job has moved on since.
  async jobAction(
    key: string,
    action: JobActionName,
    status: string,
  ): Promise<Result<JobActionResult>> {
    const response = await transport.post<Envelope>(
      `/content-automation/jobs/${encodeURIComponent(key)}/${action}`,
      { status },
    );
    if (response.error) return failure(response);
    return { data: actionResult(response.data?.data) };
  },

  // Drafts without a title image, newest first.
  async getBannerCandidates(
    page = 1,
    status: BannerListStatus = "draft",
  ): Promise<Result<BannerCandidates>> {
    const response = await transport.get<Envelope>(
      `/content-automation/banners/candidates?status=${status}&page=${page}&limit=50`,
    );
    if (response.error) return failure(response);
    return { data: normalizeBannerCandidates(response.data?.data) };
  },

  // Queue a Claude banner for each chosen blog (at most 50). Published
  // blogs need allowPublished: true (the staff member confirmed they are live).
  async requestBanners(
    blogIds: string[],
    { allowPublished = false }: { allowPublished?: boolean } = {},
  ): Promise<Result<BannerRequestResult>> {
    const response = await transport.post<Envelope>(
      "/content-automation/banners",
      allowPublished ? { blogIds, allowPublished: true } : { blogIds },
    );
    if (response.error) return failure(response);
    return { data: normalizeBannerRequest(response.data?.data) };
  },

  // "Check now" (watchdog) or "Run blog job now" (dispatcher).
  async runNow(name: "watchdog" | "dispatcher"): Promise<Result<RunResult>> {
    const response = await transport.post<Envelope>(
      `/content-automation/run/${name}`,
    );
    if (response.error) return failure(response);
    return { data: runResult(response.data?.data) };
  },

  async testProvider(
    provider: ProviderName,
  ): Promise<Result<ProviderTestResult>> {
    const response = await transport.post<Envelope>(
      `/content-automation/providers/${encodeURIComponent(provider)}/test`,
    );
    if (response.error) return failure(response);
    return { data: normalizeTestResult(response.data?.data, provider) };
  },
});

export const contentAutomationService = createContentAutomationService();
