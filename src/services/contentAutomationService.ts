import { api, type ApiResponse } from "./api";
import {
  normalizeContentView,
  normalizeTestResult,
  type ContentAutomationView,
  type ContentSettings,
  type ProviderName,
  type ProviderTestResult,
} from "../utils/contentAutomation";
import { normalizeSlotBoard, type SlotBoard } from "../utils/contentBoard";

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
