import { api, type ApiResponse } from "./api";
import {
  filterQuery,
  normalizeBudget,
  normalizeHistory,
  normalizeOverview,
  normalizeRange,
  normalizeUpcomingFestivals,
  type BudgetSummary,
  type CalendarFilters,
  type CalendarHistory,
  type CalendarOverview,
  type CalendarRange,
  type UpcomingFestival,
} from "../utils/contentCalendar";

// /v1/crm/content-automation/calendar — the Content Calendar read model plus
// the three occurrence actions (skip / restore / move one occurrence).
// Everything else (approve, publish, schedule, retry) uses the existing
// social-post and content-job services. Calls never throw.

type Transport = Pick<typeof api, "get" | "post">;
type Envelope = { success?: boolean; data?: unknown };
export type Result<T> = Pick<
  ApiResponse<T>,
  "data" | "error" | "status" | "code" | "details"
>;

const BASE = "/content-automation/calendar";

const read = async <T>(
  transport: Transport,
  path: string,
  normalize: (raw: unknown) => T | null,
): Promise<Result<T>> => {
  const response = await transport.get<Envelope>(path);
  if (response.error)
    return {
      error:
        response.status === 404
          ? "The Content Calendar isn't available on the server yet."
          : response.error,
      status: response.status,
      code: response.code,
      details: response.details,
    };
  const data = normalize(response.data?.data);
  return data ? { data } : { error: "The server sent an unexpected response." };
};

export type ForecastSummary = {
  count: number;
  expectedUsd: number;
  maxUsd: number;
};

export type OccurrenceResult = { key: string; status?: string };

export const createContentCalendarService = (transport: Transport = api) => {
  const act = async (
    path: string,
    body: Record<string, string>,
  ): Promise<Result<OccurrenceResult>> => {
    const response = await transport.post<Envelope>(`${BASE}${path}`, body);
    if (response.error)
      return {
        error: response.error,
        status: response.status,
        code: response.code,
        details: response.details,
      };
    const data = (response.data?.data || {}) as OccurrenceResult;
    return { data: { key: String(data.key || ""), status: data.status } };
  };

  return {
    items(range: { from: string; to: string }, filters: CalendarFilters) {
      const params = filterQuery(filters);
      params.set("from", range.from);
      params.set("to", range.to);
      return read<CalendarRange>(
        transport,
        `${BASE}?${params.toString()}`,
        normalizeRange,
      );
    },

    overview() {
      return read<CalendarOverview>(
        transport,
        `${BASE}/overview`,
        normalizeOverview,
      );
    },

    budget(query: { from?: string; to?: string; horizonDays?: number }) {
      const params = new URLSearchParams();
      if (query.from) params.set("from", query.from);
      if (query.to) params.set("to", query.to);
      if (query.horizonDays)
        params.set("horizonDays", String(query.horizonDays));
      return read<BudgetSummary>(
        transport,
        `${BASE}/budget?${params.toString()}`,
        normalizeBudget,
      );
    },

    history(page: number, filters: CalendarFilters, limit = 25) {
      const params = filterQuery(filters);
      params.set("page", String(page));
      params.set("limit", String(limit));
      return read<CalendarHistory>(
        transport,
        `${BASE}/history?${params.toString()}`,
        normalizeHistory,
      );
    },

    // What the schedule would make and cost (assumeEnabled: as if
    // automation were switched on). Nothing is saved.
    forecast(days: number, assumeEnabled = false) {
      return read<ForecastSummary>(
        transport,
        `${BASE}/forecast?days=${days}${assumeEnabled ? "&assumeEnabled=1" : ""}`,
        (raw) => {
          const value = (raw || {}) as Record<string, unknown>;
          const projected = (value.projected || {}) as Record<string, unknown>;
          if (typeof projected.count !== "number") return null;
          return {
            count: projected.count,
            expectedUsd: Number(projected.expectedUsd) || 0,
            maxUsd: Number(projected.maxUsd) || 0,
          };
        },
      );
    },

    festivals(days = 120) {
      return read<{ list: UpcomingFestival[]; needsDate: string[] }>(
        transport,
        `${BASE}/festivals?days=${days}`,
        normalizeUpcomingFestivals,
      );
    },

    skipOccurrence(date: string, slot: string) {
      return act("/occurrences/skip", { date, slot });
    },
    restoreOccurrence(date: string, slot: string) {
      return act("/occurrences/restore", { date, slot });
    },
    moveOccurrence(
      date: string,
      slot: string,
      prepareAt: string,
      draftBy: string,
    ) {
      return act("/occurrences/move", { date, slot, prepareAt, draftBy });
    },
  };
};

export const contentCalendarService = createContentCalendarService();
