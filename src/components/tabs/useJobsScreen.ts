import { useCallback, useEffect, useMemo, useState } from "react";
import { useToast } from "../Toast";
import { useJobRunner } from "../../hooks/useJobRunner";
import {
  MESSAGING_ACTIONS,
  jobsService,
  type JobAction,
  type JobListQuery,
  type JobStatus,
  type Pagination,
  type ScheduledJob,
} from "../../services/jobsService";

export const PAGE_SIZE = 20;
export const AUTO_REFRESH_MS = 15000;

export type Filters = {
  enabled: "" | "true" | "false";
  status: "" | JobStatus;
  action: string;
  system: "" | "true" | "false";
  q: string;
};

export const EMPTY_FILTERS: Filters = {
  enabled: "",
  status: "",
  action: "",
  system: "",
  q: "",
};

export type Confirm =
  | { kind: "delete"; job: ScheduledJob }
  | { kind: "run"; job: ScheduledJob }
  | null;

/** State, loading, filters and every job action for the Scheduled jobs screen (shared by the classic JobsTab and the new UI JobsScreen). */
export function useJobsScreen() {
  const { showToast } = useToast();
  const [actions, setActions] = useState<JobAction[]>([]);
  const [jobs, setJobs] = useState<ScheduledJob[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<{
    open: boolean;
    job: ScheduledJob | null;
  }>({ open: false, job: null });
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [togglingIds, setTogglingIds] = useState<Set<string>>(() => new Set());
  const [refreshKey, setRefreshKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const refreshAll = useCallback(() => setRefreshKey((key) => key + 1), []);
  const { run, activeJobIds } = useJobRunner(refreshAll);

  const actionLabel = useCallback(
    (key: string) => actions.find((action) => action.key === key)?.label || key,
    [actions],
  );

  useEffect(() => {
    jobsService.listActions().then(({ data, error: actionsError }) => {
      if (data) setActions(data);
      else if (actionsError) showToast(actionsError, "error");
    });
  }, [showToast]);

  // Debounce the name search.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((current) =>
        current.q === search.trim()
          ? current
          : { ...current, q: search.trim() },
      );
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadJobs = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      const query: JobListQuery = {
        page,
        limit: PAGE_SIZE,
        q: filters.q || undefined,
        action: filters.action || undefined,
        status: filters.status || undefined,
        enabled: filters.enabled ? filters.enabled === "true" : undefined,
        system: filters.system ? filters.system === "true" : undefined,
      };
      const { data, error: listError } = await jobsService.list(query);
      setLoading(false);
      if (listError || !data) {
        setError(listError || "Failed to load jobs");
        return;
      }
      setError("");
      setJobs(data.items);
      setPagination(data.pagination);
      setNow(Date.now());
    },
    [filters, page],
  );

  useEffect(() => {
    loadJobs(refreshKey > 0);
  }, [loadJobs, refreshKey]);

  const anyRunning =
    jobs.some((job) => job.lastStatus === "running") || activeJobIds.size > 0;

  useEffect(() => {
    if (!anyRunning || selectedJobId) return;
    const timer = window.setInterval(() => loadJobs(true), AUTO_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [anyRunning, loadJobs, selectedJobId]);

  // Keep relative times ("in 3 min", "due") fresh between refreshes.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const setFilter = (patch: Partial<Filters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  };

  const toggleEnabled = async (job: ScheduledJob) => {
    const enabled = !job.enabled;
    setTogglingIds((current) => new Set(current).add(job._id));
    setJobs((current) =>
      current.map((item) =>
        item._id === job._id ? { ...item, enabled } : item,
      ),
    );
    const { data, error: updateError } = await jobsService.update(job._id, {
      enabled,
    });
    setTogglingIds((current) => {
      const next = new Set(current);
      next.delete(job._id);
      return next;
    });
    if (updateError || !data) {
      setJobs((current) =>
        current.map((item) => (item._id === job._id ? job : item)),
      );
      showToast(updateError || "Failed to update job", "error");
      return;
    }
    setJobs((current) =>
      current.map((item) =>
        item._id === job._id ? { ...item, ...data } : item,
      ),
    );
    showToast(
      enabled ? `"${job.name}" resumed` : `"${job.name}" paused`,
      "success",
    );
  };

  const requestRun = (job: ScheduledJob) => {
    if (MESSAGING_ACTIONS.has(job.action)) setConfirm({ kind: "run", job });
    else run(job);
  };

  const handleConfirm = async () => {
    if (!confirm) return;
    const { kind, job } = confirm;
    setConfirm(null);
    if (kind === "run") {
      run(job);
      return;
    }
    const { error: deleteError } = await jobsService.remove(job._id);
    if (deleteError) {
      showToast(deleteError, "error");
      return;
    }
    showToast(`"${job.name}" deleted`, "success");
    if (selectedJobId === job._id) setSelectedJobId(null);
    refreshAll();
  };

  const handleSaved = (job: ScheduledJob, created: boolean) => {
    setDrawer({ open: false, job: null });
    showToast(
      created ? `"${job.name}" created` : `"${job.name}" saved`,
      "success",
    );
    refreshAll();
  };

  const actionOptions = useMemo(
    () =>
      [...actions].sort(
        (a, b) =>
          Number(a.systemOnly) - Number(b.systemOnly) ||
          a.label.localeCompare(b.label),
      ),
    [actions],
  );

  return {
    showToast,
    actions,
    setActions,
    jobs,
    setJobs,
    pagination,
    setPagination,
    page,
    setPage,
    filters,
    setFilters,
    search,
    setSearch,
    loading,
    setLoading,
    error,
    setError,
    selectedJobId,
    setSelectedJobId,
    drawer,
    setDrawer,
    confirm,
    setConfirm,
    togglingIds,
    setTogglingIds,
    refreshKey,
    setRefreshKey,
    now,
    setNow,
    refreshAll,
    run,
    activeJobIds,
    actionLabel,
    loadJobs,
    anyRunning,
    setFilter,
    toggleEnabled,
    requestRun,
    handleConfirm,
    handleSaved,
    actionOptions,
  };
}

export type JobsScreenState = ReturnType<typeof useJobsScreen>;
