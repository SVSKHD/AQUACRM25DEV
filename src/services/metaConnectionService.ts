import { ecomApi, type ApiResponse } from "./api";
import { normalizeMetaStatus, type MetaStatus } from "../utils/metaConnection";

// /v1/social/meta: Connect Instagram (Meta OAuth). settings.read: status;
// settings.manage: authorize and test. Calls never throw. No token ever
// reaches the browser; the CRM only navigates to Meta's authorize URL.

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

const statusFrom = (response: ApiResponse<Envelope>): Result<MetaStatus> => {
  if (response.error) return failure(response);
  const status = normalizeMetaStatus(response.data?.status);
  return status
    ? { data: status }
    : { error: "The server sent an unexpected response." };
};

export const createMetaConnectionService = (
  transport: Transport = ecomApi,
) => ({
  async status(): Promise<Result<MetaStatus>> {
    return statusFrom(
      await transport.get<Envelope>("social/meta/status?platform=instagram"),
    );
  },

  async test(): Promise<Result<MetaStatus>> {
    return statusFrom(
      await transport.post<Envelope>("social/meta/test", {
        platform: "instagram",
      }),
    );
  },

  // Meta's URL for Connect / Reconnect; the caller navigates to it.
  async authorizeUrl(returnTo: string): Promise<Result<string>> {
    const query = new URLSearchParams({
      platform: "instagram",
      format: "json",
      returnTo,
    });
    const response = await transport.get<Envelope>(
      `social/meta/authorize?${query}`,
    );
    if (response.error) return failure(response);
    const url = response.data?.authorizeUrl;
    return typeof url === "string" &&
      url.startsWith("https://www.facebook.com/")
      ? { data: url }
      : { error: "The server sent an unexpected response." };
  },
});

export const metaConnectionService = createMetaConnectionService();
