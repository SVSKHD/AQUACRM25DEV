import { ecomApi, type ApiResponse } from "./api";
import { normalizeYoutubeStatus, type YoutubeStatus } from "../utils/youtube";

// /v1/social/youtube: Connect YouTube (Google OAuth). settings.read: status;
// settings.manage: authorize, test, disconnect. Calls never throw. No token
// ever reaches the browser; the CRM only navigates to Google's consent URL.

const AUTHORIZE_ORIGIN = "https://accounts.google.com/";

type Transport = Pick<typeof ecomApi, "get" | "post">;
type Envelope = Record<string, unknown>;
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

const statusFrom = (response: ApiResponse<Envelope>): Result<YoutubeStatus> => {
  if (response.error) return failure(response);
  const status = normalizeYoutubeStatus(response.data?.status);
  return status
    ? { data: status }
    : { error: "The server sent an unexpected response." };
};

export const createYoutubeConnectionService = (
  transport: Transport = ecomApi,
) => ({
  async status(): Promise<Result<YoutubeStatus>> {
    return statusFrom(await transport.get<Envelope>("social/youtube/status"));
  },

  async test(): Promise<Result<YoutubeStatus>> {
    return statusFrom(
      await transport.post<Envelope>("social/youtube/test", {}),
    );
  },

  async disconnect(): Promise<Result<YoutubeStatus>> {
    return statusFrom(
      await transport.post<Envelope>("social/youtube/disconnect", {}),
    );
  },

  // Google's consent URL for Connect / Reconnect; the caller navigates to it.
  async authorizeUrl(returnTo: string): Promise<Result<string>> {
    const query = new URLSearchParams({ format: "json", returnTo });
    const response = await transport.get<Envelope>(
      `social/youtube/authorize?${query}`,
    );
    if (response.error) return failure(response);
    const url = response.data?.authorizeUrl;
    return typeof url === "string" && url.startsWith(AUTHORIZE_ORIGIN)
      ? { data: url }
      : { error: "The server sent an unexpected response." };
  },
});

export const youtubeConnectionService = createYoutubeConnectionService();
