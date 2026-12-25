import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "../Toast";
import { useSettingsAccess } from "../../hooks/useSettingsAccess";
import {
  applyChange,
  type PendingChange,
} from "../modular/calendar/CalendarItemDrawer";
import { contentCalendarService } from "../../services/contentCalendarService";
import { contentAutomationService } from "../../services/contentAutomationService";
import { socialPostsService } from "../../services/socialPostsService";
import type { SocialPost } from "../../utils/socialPosts";
import {
  addDays,
  dayLabel,
  itemActions,
  loadPrefs,
  localDateOf,
  localMinutesOf,
  rangeFor,
  savePrefs,
  shiftMonth,
  usd,
  zonedInstant,
  type BudgetSummary,
  type CalendarFilters,
  type CalendarHistory,
  type CalendarItem,
  type CalendarOverview as Overview,
  type CalendarRange,
  type CalendarView,
} from "../../utils/contentCalendar";

const DEFAULT_TZ = "Asia/Kolkata";
const REFRESH_MS = 60 * 1000;
const storage = typeof window !== "undefined" ? window.localStorage : null;
const pad = (n: number) => String(n).padStart(2, "0");

/** The views that show a date range and have Earlier / Today / Later. */
const DATED_VIEWS: CalendarView[] = [
  "month",
  "week",
  "day",
  "agenda",
  "pipeline",
];

// Content → Calendar state: one workspace over every content job, post, blog,
// festival and the image budget. Views share one filter set and one anchor
// date; every change goes through the existing backend actions. Drawn by
// newui/content/ContentCalendarScreen, drawers in ContentCalendarDialogs.
export function useContentCalendarScreen() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { canManage } = useSettingsAccess();
  const manage = canManage === true;

  const initial = useMemo(() => loadPrefs(storage), []);
  const [view, setView] = useState<CalendarView>(initial.view);
  const [horizon, setHorizon] = useState<number>(initial.horizon);
  const [custom, setCustom] = useState<{ from: string; to: string } | null>(
    null,
  );
  const [filters, setFilterValues] = useState<CalendarFilters>(initial.filters);
  const [query, setQuery] = useState<CalendarFilters>(initial.filters);
  const [today, setToday] = useState(() =>
    localDateOf(new Date().toISOString(), DEFAULT_TZ),
  );
  const [anchor, setAnchor] = useState(today);
  const [timeZone, setTimeZone] = useState(DEFAULT_TZ);

  const [range, setRange] = useState<CalendarRange | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [budget, setBudget] = useState<BudgetSummary | null>(null);
  const [history, setHistory] = useState<CalendarHistory | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [openItem, setOpenItem] = useState<CalendarItem | null>(null);
  const [openJob, setOpenJob] = useState<string | null>(null);
  const [openPost, setOpenPost] = useState<SocialPost | null>(null);
  const [pending, setPending] = useState<PendingChange | null>(null);
  const [toggle, setToggle] = useState<{
    enable: boolean;
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const request = useRef(0);

  useEffect(() => {
    savePrefs(storage, { view, horizon, filters });
  }, [view, horizon, filters]);

  // Another filter starts History again from its first page.
  const setFilters = (next: CalendarFilters) => {
    setHistoryPage(1);
    setFilterValues(next);
  };

  // Typing in search waits a moment before asking the server.
  useEffect(() => {
    const id = window.setTimeout(
      () => setQuery(filters),
      filters.q === query.q ? 0 : 300,
    );
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const currentRange = useMemo(
    () =>
      (view === "agenda" || view === "pipeline") && custom
        ? custom
        : rangeFor(view, anchor, horizon),
    [view, anchor, horizon, custom],
  );

  const load = useCallback(
    async (quiet = false) => {
      const id = ++request.current;
      if (!quiet) setLoading(true);
      let result: { error?: string } = {};
      if (view === "overview") {
        const r = await contentCalendarService.overview();
        if (id !== request.current) return;
        if (r.data) {
          setOverview(r.data);
          setTimeZone(r.data.timezone);
          setToday(r.data.today);
        }
        result = r;
      } else if (view === "budget") {
        const r = await contentCalendarService.budget({
          horizonDays: horizon,
          from: addDays(today, -29),
          to: today,
        });
        if (id !== request.current) return;
        if (r.data) setBudget(r.data);
        result = r;
      } else if (view === "history") {
        const r = await contentCalendarService.history(historyPage, query);
        if (id !== request.current) return;
        if (r.data) setHistory(r.data);
        result = r;
      } else {
        const r = await contentCalendarService.items(currentRange, query);
        if (id !== request.current) return;
        if (r.data) {
          setRange(r.data);
          setTimeZone(r.data.timezone);
        }
        result = r;
      }
      setError(result.error || null);
      setLoading(false);
    },
    [view, horizon, today, historyPage, query, currentRange],
  );

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(true), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const openDay = (date: string) => {
    setAnchor(date);
    setView("day");
  };

  const openPostById = async (postId: string) => {
    const result = await socialPostsService.get(postId);
    if (result.error || !result.data) {
      showToast(result.error || "The post could not be loaded.", "error");
      return;
    }
    setOpenItem(null);
    setOpenPost(result.data);
  };

  // Drag and drop in the week view: a confirmed change of the real time.
  const dropItem = (item: CalendarItem, date: string, hour: number) => {
    const actions = itemActions(item);
    if (actions.includes("reschedule-post") && item.publishAt) {
      const minutes = localMinutesOf(item.publishAt, timeZone) % 60;
      const at = zonedInstant(date, `${pad(hour)}:${pad(minutes)}`, timeZone);
      if (new Date(at).getTime() <= Date.now()) {
        showToast("That time has already passed.", "error");
        return;
      }
      setPending({ kind: "reschedule-post", item, at });
      return;
    }
    if (
      actions.includes("move-occurrence") &&
      item.generateAt &&
      item.deadlineAt
    ) {
      if (!manage) {
        showToast(
          "Moving a slot needs the settings.manage permission.",
          "error",
        );
        return;
      }
      if (date !== item.date) {
        showToast(
          "A blog slot can only move within its own day. Skip it and use another day's slot instead.",
          "error",
        );
        return;
      }
      const start = localMinutesOf(item.generateAt, timeZone);
      const length =
        new Date(item.deadlineAt).getTime() -
        new Date(item.generateAt).getTime();
      const newStart = hour * 60 + (start % 60);
      const newEnd = newStart + Math.round(length / 60000);
      if (newEnd >= 24 * 60) {
        showToast(
          "The draft deadline would pass midnight; pick an earlier hour.",
          "error",
        );
        return;
      }
      const t = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
      setPending({
        kind: "move-occurrence",
        item,
        prepareAt: t(newStart),
        draftBy: t(newEnd),
      });
      return;
    }
    showToast(
      "This item can't be moved by dragging. Open it to see what can change.",
      "error",
    );
  };

  const confirmPending = async () => {
    if (!pending) return;
    setBusy(true);
    const result = await applyChange(pending);
    setBusy(false);
    setPending(null);
    showToast(result.message, result.ok ? "success" : "error");
    void load(true);
  };

  // Pause / resume the whole recurring automation, with its cost first.
  const askToggle = async (enable: boolean) => {
    if (!enable) {
      setToggle({
        enable,
        text: "Future blog, Instagram and festival jobs stop being planned and nothing new is generated. Jobs already made and posts already scheduled are not changed.",
      });
      return;
    }
    const forecast = await contentCalendarService.forecast(30, true);
    setToggle({
      enable,
      text: forecast.data
        ? `The schedule makes about ${forecast.data.count} items in the next 30 days. Paid pictures: about ${usd(forecast.data.expectedUsd)} (up to ${usd(forecast.data.maxUsd)} with retries), within the image budget. Claude and rendering costs are not recorded. Every post still needs approval.`
        : "The schedule starts planning blog, Instagram and festival jobs again. Every post still needs approval.",
    });
  };
  const confirmToggle = async () => {
    if (!toggle) return;
    setBusy(true);
    const result = await contentAutomationService.patchSettings({
      enabled: toggle.enable,
    });
    setBusy(false);
    setToggle(null);
    if (result.error) showToast(result.error, "error");
    else
      showToast(
        toggle.enable ? "Automation is on." : "Automation is paused.",
        "success",
      );
    void load(true);
  };

  const enabled =
    (view === "overview" ? overview?.enabled : range?.enabled) ??
    overview?.enabled ??
    range?.enabled;
  const items = range?.items || [];
  const festivalNames = useMemo(
    () =>
      [
        ...new Set(
          (range?.festivals || overview?.festivals.list || []).map(
            (f) => f.name,
          ),
        ),
      ].sort(),
    [range, overview],
  );

  const step = (direction: number) => {
    if (view === "month") setAnchor(shiftMonth(anchor, direction));
    else if (view === "week") setAnchor(addDays(anchor, 7 * direction));
    else if (view === "day") setAnchor(addDays(anchor, direction));
    else setAnchor(addDays(anchor, horizon * direction));
  };
  const navLabel =
    view === "month"
      ? new Date(`${anchor.slice(0, 7)}-01T12:00:00Z`).toLocaleDateString(
          "en-IN",
          { month: "long", year: "numeric", timeZone: "UTC" },
        )
      : view === "day"
        ? dayLabel(anchor, { weekday: "long", year: "numeric" })
        : `${dayLabel(currentRange.from)} – ${dayLabel(currentRange.to)}`;

  const isDated = DATED_VIEWS.includes(view);
  const hasHorizon = view === "agenda" || view === "pipeline";
  const goToday = () => {
    setAnchor(today);
    setCustom(null);
  };
  // Days ahead for Agenda and Pipeline: a preset, or two dates.
  const pickHorizon = (value: string) => {
    if (value === "custom")
      setCustom({ from: anchor, to: addDays(anchor, horizon - 1) });
    else {
      setCustom(null);
      setHorizon(Number(value));
    }
  };

  return {
    // View, period and filters
    view,
    setView,
    isDated,
    hasHorizon,
    horizon,
    setHorizon,
    custom: hasHorizon ? custom : null,
    setCustom,
    pickHorizon,
    filters,
    setFilters,
    festivalNames,
    anchor,
    today,
    step,
    goToday,
    navLabel,
    timeZone,
    /** Changes when other results are asked for (not on a refresh). */
    resultKey: JSON.stringify([query, currentRange, historyPage, horizon]),
    // Results
    range,
    items,
    overview,
    budget,
    history,
    historyPage,
    setHistoryPage,
    loading,
    error,
    load,
    // Actions
    manage,
    enabled,
    askToggle,
    toggle,
    setToggle,
    confirmToggle,
    openDay,
    dropItem,
    pending,
    setPending,
    confirmPending,
    busy,
    openStudio: () => navigate("/app/social/studio"),
    openSettings: () => navigate("/app/content/automation-settings"),
    // Drawers
    openItem,
    setOpenItem,
    openJob,
    setOpenJob,
    openPost,
    setOpenPost,
    openPostById,
  };
}

export type ContentCalendarScreenState = ReturnType<
  typeof useContentCalendarScreen
>;
