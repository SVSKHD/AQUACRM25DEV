import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Plus,
  RefreshCw,
} from "lucide-react";
import TabInnerContent from "../Layout/tabInnerlayout";
import {
  LiquidButton,
  LiquidInput,
  LiquidSelect,
  SidebarRequestBanner,
  LiquidPlainButton,
} from "../ui/liquid";
import { useToast } from "../Toast";
import { useSettingsAccess } from "../../hooks/useSettingsAccess";
import ContentViewSwitch from "../modular/content/ContentViewSwitch";
import type { ContentAutomationViewId } from "./ContentAutomationTab";
import ContentJobDrawer from "../modular/content/ContentJobDrawer";
import JobConfirmDialog from "../modular/jobs/JobConfirmDialog";
import CalendarFilterBar from "../modular/calendar/CalendarFilterBar";
import CalendarOverview from "../modular/calendar/CalendarOverview";
import CalendarBudget from "../modular/calendar/CalendarBudget";
import CalendarItemDrawer, {
  applyChange,
  describeChange,
  type PendingChange,
} from "../modular/calendar/CalendarItemDrawer";
import {
  DayTimeline,
  MonthView,
  WeekView,
} from "../modular/calendar/CalendarGrids";
import {
  AgendaView,
  HistoryView,
  PipelineView,
} from "../modular/calendar/CalendarLists";
import { ReviewDrawer } from "./SocialReviewDrawer";
import { contentCalendarService } from "../../services/contentCalendarService";
import { contentAutomationService } from "../../services/contentAutomationService";
import { socialPostsService } from "../../services/socialPostsService";
import type { SocialPost } from "../../utils/socialPosts";
import {
  CALENDAR_VIEWS,
  HORIZONS,
  MAX_RANGE_DAYS,
  TYPE_COLORS,
  TYPE_LABELS,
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
  type ItemType,
} from "../../utils/contentCalendar";

const DEFAULT_TZ = "Asia/Kolkata";
const REFRESH_MS = 60 * 1000;
const storage = typeof window !== "undefined" ? window.localStorage : null;
const pad = (n: number) => String(n).padStart(2, "0");

// Blog Automation → Calendar: one workspace over every content job, post,
// blog, festival and the image budget. Views share one filter set and one
// anchor date; every change goes through the existing backend actions.
export default function ContentCalendarTab({
  onViewChange,
}: {
  onViewChange?: (view: ContentAutomationViewId) => void;
}) {
  const { showToast } = useToast();
  const { canManage } = useSettingsAccess();
  const manage = canManage === true;

  const initial = useMemo(() => loadPrefs(storage), []);
  const [view, setView] = useState<CalendarView>(initial.view);
  const [horizon, setHorizon] = useState<number>(initial.horizon);
  const [custom, setCustom] = useState<{ from: string; to: string } | null>(
    null,
  );
  const [filters, setFilters] = useState<CalendarFilters>(initial.filters);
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
  const showNav = ["month", "week", "day", "agenda", "pipeline"].includes(view);
  const pendingText = pending ? describeChange(pending, timeZone) : null;

  return (
    <TabInnerContent
      title="Content calendar"
      description="Every blog, post, Reel, Story, Threads post and festival greeting in one place: what was made, what runs now and what the schedule will make next, with its cost. Projected items are estimates; nothing is made or paid for until its time."
    >
      <div className="mx-auto min-w-0 max-w-7xl space-y-4">
        {onViewChange && (
          <ContentViewSwitch view="calendar" onChange={onViewChange} />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Calendar views"
            className="flex max-w-full gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white/70 p-1 dark:border-white/10 dark:bg-white/[0.04]"
          >
            {CALENDAR_VIEWS.map(({ id, label }) => (
              <LiquidPlainButton
                key={id}
                type="button"
                role="tab"
                aria-selected={view === id}
                onClick={() => setView(id)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-500 ${
                  view === id
                    ? "bg-cyan-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 dark:text-white/65 dark:hover:bg-white/10"
                }`}
              >
                {label}
              </LiquidPlainButton>
            ))}
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <LiquidButton
              type="button"
              variant="soft"
              onClick={() => void load()}
              requestState={loading ? "loading" : "idle"}
              loadingLabel="Loading…"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Refresh
            </LiquidButton>
            {manage && (
              <LiquidButton
                type="button"
                variant="soft"
                onClick={() => onViewChange?.("studio")}
              >
                <Plus className="h-4 w-4" aria-hidden="true" /> New studio post
              </LiquidButton>
            )}
            {manage && enabled !== undefined && (
              <LiquidButton
                type="button"
                variant="ghost"
                onClick={() => void askToggle(!enabled)}
              >
                {enabled ? (
                  <Pause className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4" aria-hidden="true" />
                )}
                {enabled ? "Pause automation" : "Resume automation"}
              </LiquidButton>
            )}
          </div>
        </div>

        {view !== "overview" && view !== "budget" && (
          <CalendarFilterBar
            filters={filters}
            festivals={festivalNames}
            onChange={setFilters}
          />
        )}

        {showNav && (
          <div className="flex flex-wrap items-center gap-2">
            <LiquidButton
              type="button"
              variant="soft"
              aria-label="Earlier"
              onClick={() => step(-1)}
              disabled={
                Boolean(custom) && (view === "agenda" || view === "pipeline")
              }
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </LiquidButton>
            <LiquidButton
              type="button"
              variant="soft"
              onClick={() => {
                setAnchor(today);
                setCustom(null);
              }}
            >
              Today
            </LiquidButton>
            <LiquidButton
              type="button"
              variant="soft"
              aria-label="Later"
              onClick={() => step(1)}
              disabled={
                Boolean(custom) && (view === "agenda" || view === "pipeline")
              }
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </LiquidButton>
            <h2
              className="min-w-0 text-base font-bold text-slate-950 dark:text-white"
              aria-live="polite"
            >
              {navLabel}
            </h2>
            {(view === "agenda" || view === "pipeline") && (
              <div className="ml-auto flex flex-wrap items-end gap-2">
                <LiquidSelect
                  aria-label="Days ahead"
                  value={custom ? "custom" : String(horizon)}
                  onChange={(e) => {
                    if (e.target.value === "custom")
                      setCustom({
                        from: anchor,
                        to: addDays(anchor, horizon - 1),
                      });
                    else {
                      setCustom(null);
                      setHorizon(Number(e.target.value));
                    }
                  }}
                  wrapperClassName="w-40"
                >
                  {HORIZONS.map((d) => (
                    <option key={d} value={d}>
                      {d} days
                    </option>
                  ))}
                  <option value="custom">Custom</option>
                </LiquidSelect>
                {custom && (
                  <>
                    <LiquidInput
                      type="date"
                      aria-label="From"
                      value={custom.from}
                      onChange={(e) =>
                        e.target.value &&
                        setCustom({ ...custom, from: e.target.value })
                      }
                    />
                    <LiquidInput
                      type="date"
                      aria-label="To"
                      value={custom.to}
                      min={custom.from}
                      max={addDays(custom.from, MAX_RANGE_DAYS - 1)}
                      onChange={(e) =>
                        e.target.value &&
                        setCustom({ ...custom, to: e.target.value })
                      }
                    />
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {["month", "week", "day"].includes(view) && (
          <ul
            className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-white/60"
            aria-label="Colour key"
          >
            {(Object.keys(TYPE_LABELS) as ItemType[]).map((type) => (
              <li key={type} className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${TYPE_COLORS[type]}`}
                />
                {TYPE_LABELS[type]}
              </li>
            ))}
            <li className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-3 w-5 rounded border border-dashed border-slate-400"
              />
              Projected
            </li>
          </ul>
        )}

        <SidebarRequestBanner
          state={error ? "error" : "idle"}
          title="Couldn't load the calendar"
          message={error}
        />

        {view === "overview" && overview && (
          <CalendarOverview
            overview={overview}
            onOpen={setOpenItem}
            onOpenDay={openDay}
          />
        )}
        {view === "month" && range && (
          <MonthView
            anchor={anchor}
            today={today}
            items={items}
            festivals={range.festivals}
            timeZone={timeZone}
            onOpen={setOpenItem}
            onOpenDay={openDay}
          />
        )}
        {view === "week" && range && (
          <WeekView
            anchor={anchor}
            today={today}
            items={items}
            festivals={range.festivals}
            timeZone={timeZone}
            onOpen={setOpenItem}
            onOpenDay={openDay}
            onDropItem={dropItem}
          />
        )}
        {view === "day" && range && (
          <DayTimeline
            date={anchor}
            items={items}
            festivals={range.festivals}
            timeZone={timeZone}
            onOpen={setOpenItem}
          />
        )}
        {view === "agenda" && range && (
          <AgendaView items={items} timeZone={timeZone} onOpen={setOpenItem} />
        )}
        {view === "pipeline" && range && (
          <PipelineView
            items={items}
            timeZone={timeZone}
            onOpen={setOpenItem}
          />
        )}
        {view === "budget" && budget && (
          <CalendarBudget
            budget={budget}
            horizon={horizon}
            onHorizon={setHorizon}
          />
        )}
        {view === "history" && (
          <HistoryView
            items={history?.items || []}
            timeZone={timeZone}
            hasMore={history?.hasMore || false}
            page={historyPage}
            loading={loading}
            onPage={setHistoryPage}
            onOpen={setOpenItem}
          />
        )}
        {range &&
          ["month", "week", "day", "agenda", "pipeline"].includes(view) &&
          range.total > range.items.length && (
            <p className="text-xs text-slate-500 dark:text-white/45">
              Showing {range.items.length} of {range.total}; narrow the filters
              to see the rest.
            </p>
          )}
      </div>

      <CalendarItemDrawer
        item={openItem}
        timeZone={timeZone}
        canManage={manage}
        onClose={() => setOpenItem(null)}
        onChanged={() => void load(true)}
        onOpenPost={(postId) => void openPostById(postId)}
        onOpenJob={(key) => setOpenJob(key)}
        onOpenSettings={() => onViewChange?.("settings")}
      />
      <ContentJobDrawer
        jobKey={openJob}
        timeZone={timeZone}
        onClose={() => setOpenJob(null)}
      />
      <ReviewDrawer
        post={openPost}
        onClose={() => {
          setOpenPost(null);
          void load(true);
        }}
        onChanged={(post) => setOpenPost(post)}
      />
      <JobConfirmDialog
        open={Boolean(pending)}
        title={pendingText?.title || ""}
        message={pendingText?.message || ""}
        confirmLabel={busy ? "Working…" : pendingText?.confirm || "Confirm"}
        onConfirm={() => void confirmPending()}
        onCancel={() => !busy && setPending(null)}
      />
      <JobConfirmDialog
        open={Boolean(toggle)}
        title={toggle?.enable ? "Resume automation?" : "Pause automation?"}
        message={toggle?.text || ""}
        confirmLabel={busy ? "Working…" : toggle?.enable ? "Resume" : "Pause"}
        tone={toggle?.enable ? "warning" : "danger"}
        onConfirm={() => void confirmToggle()}
        onCancel={() => !busy && setToggle(null)}
      />
    </TabInnerContent>
  );
}
