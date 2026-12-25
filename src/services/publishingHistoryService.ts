import { api } from "./api";
import type { Result } from "./socialPostsService";
import {
  historyQuery,
  normalizePublishingHistory,
  type HistoryFilters,
  type HistoryGroup,
  type PublishingHistory,
} from "../utils/publishingHistory";

// GET /v1/crm/social-posts/publishing-history (social.read). Read-only;
// never throws.

type Transport = Pick<typeof api, "get">;

export const createPublishingHistoryService = (transport: Transport = api) => ({
  async list(
    filters: HistoryFilters,
    groupBy: HistoryGroup,
    page: number,
  ): Promise<Result<PublishingHistory>> {
    const response = await transport.get<Record<string, unknown>>(
      `/social-posts/publishing-history?${historyQuery(filters, groupBy, page)}`,
    );
    if (response.error)
      return {
        // Older servers read "publishing-history" as a post id.
        error:
          response.status === 404 || response.code === "SOCIAL_POST_NOT_FOUND"
            ? "The server doesn't have the publishing history yet. It needs the latest backend."
            : response.status === 403
              ? "You need the social.read permission to see the publishing history."
              : response.error,
        status: response.status,
        code: response.code,
        details: response.details,
      };
    const data = normalizePublishingHistory(response.data?.data);
    return data
      ? { data }
      : { error: "The server sent an unexpected response." };
  },
});

export const publishingHistoryService = createPublishingHistoryService();
