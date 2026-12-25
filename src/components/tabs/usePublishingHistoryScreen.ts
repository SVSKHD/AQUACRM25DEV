import { useCallback, useEffect, useRef, useState } from "react";
import { publishingHistoryService } from "../../services/publishingHistoryService";
import {
  defaultHistoryFilters,
  periodDates,
  todayIn,
  type HistoryFilters,
  type HistoryGroup,
  type HistoryRecord,
  type PublishingHistory,
} from "../../utils/publishingHistory";

const TIME_ZONE = "Asia/Kolkata";
const SEARCH_WAIT_MS = 300;

// State of Social → Publishing history: filters, the chart's grouping,
// server pages and the open record. Reads only.
export function usePublishingHistoryScreen() {
  const [filters, setFilters] = useState<HistoryFilters>(() =>
    defaultHistoryFilters(todayIn(TIME_ZONE)),
  );
  const [groupBy, setGroupBy] = useState<HistoryGroup>("day");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PublishingHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<HistoryRecord | null>(null);
  const requestId = useRef(0);

  // Typing waits a moment; every other filter answers at once.
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(filters.q), SEARCH_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [filters.q]);

  const { from, to, platform, topic, source, status } = filters;
  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    const result = await publishingHistoryService.list(
      { period: "", from, to, platform, topic, source, status, q: query },
      groupBy,
      page,
    );
    if (id !== requestId.current) return;
    setLoading(false);
    if (!result.data) {
      setError(result.error || "Couldn't load the publishing history.");
      return;
    }
    setError(null);
    setData(result.data);
  }, [from, to, platform, topic, source, status, query, groupBy, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const change = (patch: Partial<HistoryFilters>) => {
    setPage(1);
    setFilters((current) => {
      const next = { ...current, ...patch };
      if (patch.period !== undefined)
        Object.assign(
          next,
          periodDates(patch.period, todayIn(TIME_ZONE), current),
        );
      else if (patch.from !== undefined || patch.to !== undefined) {
        next.period = "custom";
        // The other end follows, so the range is never upside down.
        if (next.from && next.to && next.from > next.to) {
          if (patch.from !== undefined) next.to = next.from;
          else next.from = next.to;
        }
      }
      return next;
    });
  };
  const reset = () => {
    setPage(1);
    setFilters(defaultHistoryFilters(todayIn(TIME_ZONE)));
  };
  const narrowed = Boolean(
    platform ||
    topic ||
    source ||
    status ||
    filters.q ||
    filters.period !== "30",
  );

  return {
    filters,
    change,
    reset,
    narrowed,
    groupBy,
    setGroupBy,
    page: data?.page ?? page,
    setPage,
    data,
    loading,
    error,
    load,
    open,
    setOpen,
    timeZone: data?.timezone || TIME_ZONE,
    // Changes when the results do for another reason than a refresh.
    filterKey: [from, to, platform, topic, source, status, query, page].join(
      "|",
    ),
  };
}

export type PublishingHistoryScreenState = ReturnType<
  typeof usePublishingHistoryScreen
>;
