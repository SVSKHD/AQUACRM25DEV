import { ecomApi, type ApiResponse } from "./api";
import { normalizeMetaStatus, type MetaStatus } from "../utils/metaConnection";

// /v1/social/meta: Connect Instagram and Threads (Meta OAuth).
// settings.read: status; settings.manage: authorize, test and (Threads)
// renew. Calls never throw. No token ever reaches the browser; the CRM only
// navigates to Meta's authorize URL.

export type MetaPlatform = "instagram" | "threads";

// Where Connect may send the admin, per platform.
const AUTHORIZE_ORIGINS: Record<MetaPlatform, string> = {
  instagram: "https://www.facebook.com/",
  threads: "https://threads.net/",
};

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
  async status(
    platform: MetaPlatform = "instagram",
  ): Promise<Result<MetaStatus>> {
    return statusFrom(
      await transport.get<Envelope>(`social/meta/status?platform=${platform}`),
    );
  },

  async test(
    platform: MetaPlatform = "instagram",
  ): Promise<Result<MetaStatus>> {
    return statusFrom(
      await transport.post<Envelope>("social/meta/test", { platform }),
    );
  },

  // Threads only: renew the long-lived token now (the server also does it
  // automatically before expiry). renewed=false carries the reason.
  async renew(): Promise<
    Result<{ status: MetaStatus; renewed: boolean; reason: string | null }>
  > {
    const response = await transport.post<Envelope>("social/meta/renew", {
      platform: "threads",
    });
    if (response.error) return failure(response);
    const status = normalizeMetaStatus(response.data?.status);
    const result = (response.data?.result || {}) as Envelope;
    return status
      ? {
          data: {
            status,
            renewed: result.renewed === true,
            reason: typeof result.reason === "string" ? result.reason : null,
          },
        }
      : { error: "The server sent an unexpected response." };
  },

  // Meta's URL for Connect / Reconnect; the caller navigates to it.
  async authorizeUrl(
    returnTo: string,
    platform: MetaPlatform = "instagram",
  ): Promise<Result<string>> {
    const query = new URLSearchParams({
      platform,
      format: "json",
      returnTo,
    });
    const response = await transport.get<Envelope>(
      `social/meta/authorize?${query}`,
    );
    if (response.error) return failure(response);
    const url = response.data?.authorizeUrl;
    return typeof url === "string" &&
      url.startsWith(AUTHORIZE_ORIGINS[platform])
      ? { data: url }
      : { error: "The server sent an unexpected response." };
  },
});

export const metaConnectionService = createMetaConnectionService();
