// Content Calendar (Blog Automation → Calendar): types, normalisers and
// date helpers for the backend's /content-automation/calendar read model.
// Every figure comes from the server; the browser only lays it out.

export type CalendarView =
  | "overview"
  | "month"
  | "week"
  | "day"
  | "agenda"
  | "pipeline"
  | "budget"
  | "history";

export const CALENDAR_VIEWS: { id: CalendarView; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "month", label: "Month" },
  { id: "week", label: "Week" },
  { id: "day", label: "Day" },
  { id: "agenda", label: "Agenda" },
  { id: "pipeline", label: "Pipeline" },
  { id: "budget", label: "Budget" },
  { id: "history", label: "History" },
];

export type ItemType =
  | "blog"
  | "manual_blog"
  | "banner"
  | "instagram_post"
  | "instagram_reel"
  | "festival"
  | "studio";

export type Platform =
  | "website"
  | "instagram"
  | "instagram_story"
  | "threads"
  | "facebook";

export type Stage =
  | "planned"
  | "scheduled"
  | "generating"
  | "rendering"
  | "validating"
  | "awaiting_approval"
  | "approved"
  | "publishing"
  | "published"
  | "failed"
  | "cancelled";

export type Certainty =
  | "projected"
  | "confirmed"
  | "queued"
  | "pending_approval"
  | "unscheduled"
  | "done";

export const TYPE_LABELS: Record<ItemType, string> = {
  blog: "Automated blog",
  manual_blog: "Manual blog",
  banner: "Blog banner",
  instagram_post: "Instagram post",
  instagram_reel: "Instagram Reel",
  festival: "Festival greeting",
  studio: "Studio post",
};

// Colour per content type (dot / left edge). Cyan family for website work,
// blue for Instagram pictures, amber for Reels, rose for festivals.
export const TYPE_COLORS: Record<ItemType, string> = {
  blog: "bg-cyan-500",
  manual_blog: "bg-slate-400",
  banner: "bg-teal-500",
  instagram_post: "bg-sky-500",
  instagram_reel: "bg-amber-500",
  festival: "bg-rose-500",
  studio: "bg-emerald-500",
};

export const PLATFORM_LABELS: Record<Platform, string> = {
  website: "Website",
  instagram: "Instagram",
  instagram_story: "Story",
  threads: "Threads",
  facebook: "Facebook",
};

export const STAGE_LABELS: Record<Stage, string> = {
  planned: "Planned",
  scheduled: "Scheduled",
  generating: "Generating",
  rendering: "Rendering",
  validating: "Validating",
  awaiting_approval: "Awaiting approval",
  approved: "Approved",
  publishing: "Publishing",
  published: "Published",
  failed: "Failed",
  cancelled: "Cancelled",
};
export const STAGES = Object.keys(STAGE_LABELS) as Stage[];

// Theme-aware status chips (aqua-tone-* in liquidControls.css; they override
// the .liquid-badge colours).
export const STAGE_TONES: Record<Stage, string> = {
  planned: "aqua-tone-muted",
  scheduled: "aqua-tone-muted",
  generating: "aqua-tone-info",
  rendering: "aqua-tone-info",
  validating: "aqua-tone-info",
  awaiting_approval: "aqua-tone-warn",
  approved: "aqua-tone-info",
  publishing: "aqua-tone-info",
  published: "aqua-tone-good",
  failed: "aqua-tone-bad",
  cancelled: "aqua-tone-muted line-through",
};

export const CERTAINTY_LABELS: Record<Certainty, string> = {
  projected: "Projected",
  confirmed: "Confirmed",
  queued: "Being made",
  pending_approval: "Pending approval",
  unscheduled: "Not scheduled",
  done: "Finished",
};

export const FESTIVAL_CATEGORIES = [
  ["national", "National holiday"],
  ["hindu", "Hindu festival"],
  ["telangana", "Telangana"],
  ["andhra_pradesh", "Andhra Pradesh"],
  ["religious", "Other religious / cultural"],
  ["international", "International occasion"],
  ["business", "Business anniversary"],
  ["custom", "Aquakart event"],
] as const;
export type FestivalCategory = (typeof FESTIVAL_CATEGORIES)[number][0];
export const categoryLabel = (id: string | null | undefined) =>
  FESTIVAL_CATEGORIES.find(([key]) => key === id)?.[1] || "Aquakart event";

export type CostLine = {
  provider: string;
  model?: string | null;
  item: string;
  basis: string;
  usd?: number;
  maxUsd?: number;
  reason?: string;
  note?: string | null;
};

export type ItemCost = {
  currency: string;
  basis: "actual" | "mixed" | "estimate" | "unavailable" | "none";
  actualUsd: number | null;
  settledEstimateUsd?: number;
  reservedUsd?: number;
  estimatedUsd: number | null;
  maxUsd: number | null;
  pictures?: number;
  uncertain?: number;
  unavailable: string[];
  lines?: CostLine[];
};

export type CalendarEvent = {
  kind: "generate" | "deadline" | "publish" | "review" | "render";
  at: string;
  label: string;
};

export type CalendarItem = {
  id: string;
  source: "job" | "post" | "blog" | "projected";
  type: ItemType;
  format?: string;
  certainty: Certainty;
  stage: Stage;
  rawStatus: string | null;
  title: string;
  date: string | null;
  at: string | null;
  generateAt: string | null;
  deadlineAt: string | null;
  publishAt: string | null;
  publishBasis: "suggested" | "scheduled" | "published" | null;
  platforms: Platform[];
  festival: string | null;
  festivalCategory?: string | null;
  campaign: string | null;
  provider: string | null;
  model: string | null;
  composition: string | null;
  slides: number | null;
  audioMode?: string | null;
  imageUrl?: string | null;
  approval: "pending" | "approved" | "rejected" | "not_yet" | null;
  attempts: number;
  retries: number;
  failure: {
    stage: string | null;
    code: string | null;
    message: string;
    at: string | null;
  } | null;
  cost: ItemCost;
  refs: {
    jobKey: string | null;
    postId: string | null;
    blogId: string | null;
    slot?: string;
    channel?: string;
    slug?: string | null;
    timesPinned?: boolean;
  };
  running: boolean;
  events: CalendarEvent[];
  finishedAt?: string | null;
  history?: { status: string; note: string | null; at: string | null }[];
};

export type FestivalMarker = {
  name: string;
  date: string;
  category: string;
  enabled: boolean;
};

export type CalendarRange = {
  from: string;
  to: string;
  timezone: string;
  enabled: boolean;
  total: number;
  items: CalendarItem[];
  counts: {
    stage: Record<string, number>;
    type: Record<string, number>;
    certainty: Record<string, number>;
  };
  festivals: FestivalMarker[];
  projectedNote: string;
};

export type UpcomingFestival = {
  name: string;
  date: string;
  category: string;
  recurrence: "once" | "fixed";
  enabled: boolean;
  leadDays: number;
  postAt: string;
  generateFrom: string;
  dateSource: string | null;
  note: string | null;
  style: string | null;
  key: string;
  job: { key: string; status: string } | null;
};

export type BudgetTotals = {
  actualUsd: number;
  settledEstimateUsd: number;
  reservedUsd: number;
  spentUsd: number;
  pictures: number;
  uncertain: number;
};

export type BudgetLimit = {
  id: string;
  label: string;
  limitUsd: number;
  usedUsd: number;
  percent: number;
  projectedUsd: number;
  projectedPercent: number;
};

export type BudgetAlert = {
  level: "warning" | "critical";
  code: string;
  message: string;
};

export type Breakdown = BudgetTotals & { key: string };

export type BudgetSummary = {
  currency: string;
  inr: number | null;
  inrNote: string;
  today: string;
  provider: {
    id: string;
    enabled: boolean;
    model: string | null;
    quality: string | null;
  };
  totals: {
    totalUsd: number | null;
    capUsd: number | null;
    spentUsd: number;
    reservedUsd: number;
    remainingUsd: number;
    dailyLimit: number | null;
    usedToday: number;
    weeklyUsd: number | null;
    monthlyUsd: number | null;
  };
  periods: {
    today: BudgetTotals;
    week: BudgetTotals & { from: string; to: string };
    month: BudgetTotals & { from: string; to: string };
    range: BudgetTotals & { from: string; to: string };
  };
  limits: BudgetLimit[];
  daily: (BudgetTotals & { day: string })[];
  byPurpose: Breakdown[];
  byModel: Breakdown[];
  byProvider: Breakdown[];
  forecast: {
    from: string;
    to: string;
    days: number;
    expectedUsd: number;
    maxUsd: number;
    items: number;
    byType: {
      type: string;
      items: number;
      expectedUsd: number;
      maxUsd: number;
    }[];
    daily: {
      day: string;
      expectedUsd: number;
      maxUsd: number;
      items: number;
      cumulativeUsd: number;
    }[];
    exhaustsOn: string | null;
    monthEndUsd: number;
    remainingAfterUsd: number;
  };
  notTracked: { provider: string; label: string; reason: string }[];
  alerts: BudgetAlert[];
};

export type CalendarOverview = {
  today: string;
  timezone: string;
  enabled: boolean;
  todayItems: CalendarItem[];
  running: CalendarItem[];
  upcomingPublishing: CalendarItem[];
  awaitingApproval: { posts: number; blogs: number; items: CalendarItem[] };
  failed: CalendarItem[];
  festivals: { list: UpcomingFestival[]; needsDate: string[] };
  budget: Pick<BudgetSummary, "totals" | "limits" | "alerts"> & {
    periods: Pick<BudgetSummary["periods"], "today" | "week" | "month">;
    forecast: Pick<
      BudgetSummary["forecast"],
      "days" | "expectedUsd" | "maxUsd" | "monthEndUsd" | "exhaustsOn"
    >;
  };
};

export type CalendarHistory = {
  page: number;
  limit: number;
  items: CalendarItem[];
  hasMore: boolean;
};

// ---------------------------------------------------------------------------
// Normalisers: the server is trusted for shape, but missing lists become
// empty and unknown values fall back, so an older or partial response never
// breaks the screen.

type Raw = Record<string, unknown>;
const obj = (value: unknown): Raw =>
  value && typeof value === "object" ? (value as Raw) : {};
const arr = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const str = (value: unknown): string | null =>
  typeof value === "string" ? value : null;
const num = (value: unknown, fallback = 0) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;
const numOrNull = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const ITEM_TYPES = Object.keys(TYPE_LABELS) as ItemType[];
const PLATFORMS = Object.keys(PLATFORM_LABELS) as Platform[];

export const normalizeItem = (raw: unknown): CalendarItem | null => {
  const value = obj(raw);
  const id = str(value.id);
  if (!id) return null;
  const cost = obj(value.cost);
  const refs = obj(value.refs);
  const failure = value.failure ? obj(value.failure) : null;
  const type = ITEM_TYPES.includes(value.type as ItemType)
    ? (value.type as ItemType)
    : "instagram_post";
  const stage = STAGES.includes(value.stage as Stage)
    ? (value.stage as Stage)
    : "planned";
  return {
    id,
    source: (["job", "post", "blog", "projected"].includes(String(value.source))
      ? value.source
      : "job") as CalendarItem["source"],
    type,
    format: str(value.format) || undefined,
    certainty: (Object.keys(CERTAINTY_LABELS).includes(String(value.certainty))
      ? value.certainty
      : "projected") as Certainty,
    stage,
    rawStatus: str(value.rawStatus),
    title: str(value.title) || "Untitled",
    date: str(value.date),
    at: str(value.at),
    generateAt: str(value.generateAt),
    deadlineAt: str(value.deadlineAt),
    publishAt: str(value.publishAt),
    publishBasis: (["suggested", "scheduled", "published"].includes(
      String(value.publishBasis),
    )
      ? value.publishBasis
      : null) as CalendarItem["publishBasis"],
    platforms: arr(value.platforms).filter((p): p is Platform =>
      PLATFORMS.includes(p as Platform),
    ),
    festival: str(value.festival),
    festivalCategory: str(value.festivalCategory),
    campaign: str(value.campaign),
    provider: str(value.provider),
    model: str(value.model),
    composition: str(value.composition),
    slides: numOrNull(value.slides),
    audioMode: str(value.audioMode),
    imageUrl: str(value.imageUrl),
    approval: (["pending", "approved", "rejected", "not_yet"].includes(
      String(value.approval),
    )
      ? value.approval
      : null) as CalendarItem["approval"],
    attempts: num(value.attempts),
    retries: num(value.retries),
    failure: failure
      ? {
          stage: str(failure.stage),
          code: str(failure.code),
          message: str(failure.message) || "",
          at: str(failure.at),
        }
      : null,
    cost: {
      currency: str(cost.currency) || "USD",
      basis: (["actual", "mixed", "estimate", "unavailable", "none"].includes(
        String(cost.basis),
      )
        ? cost.basis
        : "unavailable") as ItemCost["basis"],
      actualUsd: numOrNull(cost.actualUsd),
      settledEstimateUsd: numOrNull(cost.settledEstimateUsd) ?? undefined,
      reservedUsd: numOrNull(cost.reservedUsd) ?? undefined,
      estimatedUsd: numOrNull(cost.estimatedUsd),
      maxUsd: numOrNull(cost.maxUsd),
      pictures: numOrNull(cost.pictures) ?? undefined,
      uncertain: numOrNull(cost.uncertain) ?? undefined,
      unavailable: arr(cost.unavailable).map(String),
      lines: arr(cost.lines).map((line) => obj(line) as unknown as CostLine),
    },
    refs: {
      jobKey: str(refs.jobKey),
      postId: str(refs.postId),
      blogId: str(refs.blogId),
      slot: str(refs.slot) || undefined,
      channel: str(refs.channel) || undefined,
      slug: str(refs.slug),
      timesPinned: refs.timesPinned === true,
    },
    running: value.running === true,
    events: arr(value.events)
      .map(obj)
      .filter((event) => str(event.at))
      .map((event) => ({
        kind: (str(event.kind) || "generate") as CalendarEvent["kind"],
        at: str(event.at) as string,
        label: str(event.label) || "",
      })),
    finishedAt: str(value.finishedAt),
    history: arr(value.history).map((entry) => {
      const h = obj(entry);
      return { status: str(h.status) || "", note: str(h.note), at: str(h.at) };
    }),
  };
};

export const normalizeItems = (raw: unknown): CalendarItem[] =>
  arr(raw)
    .map(normalizeItem)
    .filter((item): item is CalendarItem => item !== null);

const counts = (raw: unknown): Record<string, number> =>
  Object.fromEntries(
    Object.entries(obj(raw)).filter(([, v]) => typeof v === "number"),
  ) as Record<string, number>;

export const normalizeRange = (raw: unknown): CalendarRange | null => {
  const value = obj(raw);
  if (!str(value.from) || !str(value.to)) return null;
  const c = obj(value.counts);
  return {
    from: value.from as string,
    to: value.to as string,
    timezone: str(value.timezone) || "Asia/Kolkata",
    enabled: value.enabled === true,
    total: num(value.total),
    items: normalizeItems(value.items),
    counts: {
      stage: counts(c.stage),
      type: counts(c.type),
      certainty: counts(c.certainty),
    },
    festivals: arr(value.festivals).map((f) => {
      const v = obj(f);
      return {
        name: str(v.name) || "",
        date: str(v.date) || "",
        category: str(v.category) || "custom",
        enabled: v.enabled === true,
      };
    }),
    projectedNote: str(value.projectedNote) || "",
  };
};

const totals = (raw: unknown): BudgetTotals => {
  const v = obj(raw);
  return {
    actualUsd: num(v.actualUsd),
    settledEstimateUsd: num(v.settledEstimateUsd),
    reservedUsd: num(v.reservedUsd),
    spentUsd: num(v.spentUsd),
    pictures: num(v.pictures),
    uncertain: num(v.uncertain),
  };
};

const breakdown = (raw: unknown): Breakdown[] =>
  arr(raw).map((row) => ({
    key: str(obj(row).key) || "other",
    ...totals(row),
  }));

export const normalizeBudget = (raw: unknown): BudgetSummary | null => {
  const value = obj(raw);
  if (!str(value.today)) return null;
  const t = obj(value.totals);
  const p = obj(value.periods);
  const f = obj(value.forecast);
  const provider = obj(value.provider);
  const period = (key: string) => {
    const v = obj(p[key]);
    return { from: str(v.from) || "", to: str(v.to) || "", ...totals(v) };
  };
  return {
    currency: str(value.currency) || "USD",
    inr: numOrNull(value.inr),
    inrNote: str(value.inrNote) || "",
    today: value.today as string,
    provider: {
      id: str(provider.id) || "openai",
      enabled: provider.enabled === true,
      model: str(provider.model),
      quality: str(provider.quality),
    },
    totals: {
      totalUsd: numOrNull(t.totalUsd),
      capUsd: numOrNull(t.capUsd),
      spentUsd: num(t.spentUsd),
      reservedUsd: num(t.reservedUsd),
      remainingUsd: num(t.remainingUsd),
      dailyLimit: numOrNull(t.dailyLimit),
      usedToday: num(t.usedToday),
      weeklyUsd: numOrNull(t.weeklyUsd),
      monthlyUsd: numOrNull(t.monthlyUsd),
    },
    periods: {
      today: totals(p.today),
      week: period("week"),
      month: period("month"),
      range: period("range"),
    },
    limits: arr(value.limits).map((row) => {
      const v = obj(row);
      return {
        id: str(v.id) || "",
        label: str(v.label) || "",
        limitUsd: num(v.limitUsd),
        usedUsd: num(v.usedUsd),
        percent: num(v.percent),
        projectedUsd: num(v.projectedUsd),
        projectedPercent: num(v.projectedPercent),
      };
    }),
    daily: arr(value.daily).map((row) => ({
      day: str(obj(row).day) || "",
      ...totals(row),
    })),
    byPurpose: breakdown(value.byPurpose),
    byModel: breakdown(value.byModel),
    byProvider: breakdown(value.byProvider),
    forecast: {
      from: str(f.from) || "",
      to: str(f.to) || "",
      days: num(f.days),
      expectedUsd: num(f.expectedUsd),
      maxUsd: num(f.maxUsd),
      items: num(f.items),
      byType: arr(f.byType).map((row) => {
        const v = obj(row);
        return {
          type: str(v.type) || "",
          items: num(v.items),
          expectedUsd: num(v.expectedUsd),
          maxUsd: num(v.maxUsd),
        };
      }),
      daily: arr(f.daily).map((row) => {
        const v = obj(row);
        return {
          day: str(v.day) || "",
          expectedUsd: num(v.expectedUsd),
          maxUsd: num(v.maxUsd),
          items: num(v.items),
          cumulativeUsd: num(v.cumulativeUsd),
        };
      }),
      exhaustsOn: str(f.exhaustsOn),
      monthEndUsd: num(f.monthEndUsd),
      remainingAfterUsd: num(f.remainingAfterUsd),
    },
    notTracked: arr(value.notTracked).map((row) => {
      const v = obj(row);
      return {
        provider: str(v.provider) || "",
        label: str(v.label) || "",
        reason: str(v.reason) || "",
      };
    }),
    alerts: normalizeAlerts(value.alerts),
  };
};

const normalizeAlerts = (raw: unknown): BudgetAlert[] =>
  arr(raw).map((row) => {
    const v = obj(row);
    return {
      level: v.level === "critical" ? "critical" : "warning",
      code: str(v.code) || "",
      message: str(v.message) || "",
    };
  });

export const normalizeUpcomingFestivals = (
  raw: unknown,
): { list: UpcomingFestival[]; needsDate: string[] } => {
  const value = obj(raw);
  return {
    list: arr(value.list).map((row) => {
      const v = obj(row);
      const job = v.job ? obj(v.job) : null;
      return {
        name: str(v.name) || "",
        date: str(v.date) || "",
        category: str(v.category) || "custom",
        recurrence: v.recurrence === "fixed" ? "fixed" : "once",
        enabled: v.enabled === true,
        leadDays: num(v.leadDays, 2),
        postAt: str(v.postAt) || "",
        generateFrom: str(v.generateFrom) || "",
        dateSource: str(v.dateSource),
        note: str(v.note),
        style: str(v.style),
        key: str(v.key) || "",
        job: job
          ? { key: str(job.key) || "", status: str(job.status) || "" }
          : null,
      };
    }),
    needsDate: arr(value.needsDate).map(String),
  };
};

export const normalizeOverview = (raw: unknown): CalendarOverview | null => {
  const value = obj(raw);
  if (!str(value.today)) return null;
  const awaiting = obj(value.awaitingApproval);
  const budget = obj(value.budget);
  const forecast = obj(budget.forecast);
  const periods = obj(budget.periods);
  const fullBudget = normalizeBudget({
    today: value.today,
    totals: budget.totals,
    limits: budget.limits,
    alerts: budget.alerts,
    periods,
    forecast,
  });
  return {
    today: value.today as string,
    timezone: str(value.timezone) || "Asia/Kolkata",
    enabled: value.enabled === true,
    todayItems: normalizeItems(value.todayItems),
    running: normalizeItems(value.running),
    upcomingPublishing: normalizeItems(value.upcomingPublishing),
    awaitingApproval: {
      posts: num(awaiting.posts),
      blogs: num(awaiting.blogs),
      items: normalizeItems(awaiting.items),
    },
    failed: normalizeItems(value.failed),
    festivals: normalizeUpcomingFestivals(value.festivals),
    budget: {
      totals: fullBudget!.totals,
      limits: fullBudget!.limits,
      alerts: fullBudget!.alerts,
      periods: {
        today: fullBudget!.periods.today,
        week: fullBudget!.periods.week,
        month: fullBudget!.periods.month,
      },
      forecast: {
        days: fullBudget!.forecast.days,
        expectedUsd: fullBudget!.forecast.expectedUsd,
        maxUsd: fullBudget!.forecast.maxUsd,
        monthEndUsd: fullBudget!.forecast.monthEndUsd,
        exhaustsOn: fullBudget!.forecast.exhaustsOn,
      },
    },
  };
};

export const normalizeHistory = (raw: unknown): CalendarHistory => {
  const value = obj(raw);
  return {
    page: num(value.page, 1),
    limit: num(value.limit, 25),
    items: normalizeItems(value.items),
    hasMore: value.hasMore === true,
  };
};

// ---------------------------------------------------------------------------
// Dates in the business time zone. Calendar dates are "YYYY-MM-DD" strings;
// arithmetic is done on UTC midnights so a browser in another zone gets the
// same grid.

export const addDays = (date: string, days: number) => {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

export const localDateOf = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));

/** Minutes after local midnight. */
export const localMinutesOf = (iso: string, timeZone: string) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const hour = Number(parts.find((p) => p.type === "hour")?.value || 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value || 0);
  return hour * 60 + minute;
};

const offsetMinutes = (ms: number, timeZone: string) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ms));
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value || 0);
  const local = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return (local - Math.floor(ms / 1000) * 1000) / 60000;
};

/** The UTC instant at which the wall clock in timeZone shows date hh:mm. */
export const zonedInstant = (date: string, hhmm: string, timeZone: string) => {
  const guess = Date.parse(`${date}T${hhmm}:00.000Z`);
  const first = guess - offsetMinutes(guess, timeZone) * 60000;
  return new Date(guess - offsetMinutes(first, timeZone) * 60000).toISOString();
};

export const weekStartOf = (date: string) => {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((day + 6) % 7));
};

/** 6 weeks of dates (Monday first) covering the month of `date`. */
export const monthGrid = (date: string) => {
  const first = `${date.slice(0, 7)}-01`;
  const start = weekStartOf(first);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
};

export const weekDays = (date: string) => {
  const start = weekStartOf(date);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
};

export const shiftMonth = (date: string, months: number) => {
  const value = new Date(`${date.slice(0, 7)}-01T00:00:00Z`);
  value.setUTCMonth(value.getUTCMonth() + months);
  return value.toISOString().slice(0, 10);
};

/** The date range a view loads around its anchor date. */
export const rangeFor = (
  view: CalendarView,
  anchor: string,
  horizonDays: number,
): { from: string; to: string } => {
  if (view === "month") {
    const grid = monthGrid(anchor);
    return { from: grid[0], to: grid[41] };
  }
  if (view === "week") {
    const days = weekDays(anchor);
    return { from: days[0], to: days[6] };
  }
  if (view === "day") return { from: anchor, to: anchor };
  return { from: anchor, to: addDays(anchor, Math.max(1, horizonDays) - 1) };
};

export const HORIZONS = [7, 30, 60, 90] as const;
export const MAX_RANGE_DAYS = 120;

export const groupByDate = (items: CalendarItem[]) => {
  const map = new Map<string, CalendarItem[]>();
  for (const item of items) {
    if (!item.date) continue;
    if (!map.has(item.date)) map.set(item.date, []);
    map.get(item.date)!.push(item);
  }
  return map;
};

export const dayLabel = (
  date: string,
  options: Intl.DateTimeFormatOptions = {},
) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    ...options,
  });

export const timeLabel = (iso: string | null, timeZone: string) =>
  iso
    ? new Date(iso).toLocaleTimeString("en-IN", {
        timeZone,
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

export const dateTimeLabel = (iso: string | null, timeZone: string) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        timeZone,
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

// ---------------------------------------------------------------------------
// Money: USD with cents (or more digits for small amounts); never a made-up
// INR figure.

export const usd = (value: number | null | undefined) => {
  if (value === null || value === undefined) return "—";
  const digits = value !== 0 && Math.abs(value) < 0.1 ? 3 : 2;
  return `$${value.toFixed(digits)}`;
};

/** One line saying what an item costs and how sure that figure is. */
export const costSummary = (cost: ItemCost) => {
  const unknown = cost.unavailable.length ? " + parts not recorded" : "";
  switch (cost.basis) {
    case "actual":
      return `${usd(cost.actualUsd)} billed${unknown}`;
    case "mixed":
      return `${usd(
        (cost.actualUsd || 0) + (cost.settledEstimateUsd || 0),
      )} (part estimated)${cost.reservedUsd ? `, ${usd(cost.reservedUsd)} in progress` : ""}${unknown}`;
    case "estimate":
      return cost.maxUsd && cost.maxUsd > (cost.estimatedUsd || 0)
        ? `≈ ${usd(cost.estimatedUsd)} estimated (up to ${usd(cost.maxUsd)})${unknown}`
        : `≈ ${usd(cost.estimatedUsd)} estimated${unknown}`;
    case "none":
      return `No paid picture${unknown}`;
    default:
      return "Cost not available";
  }
};

export const COST_PROVIDER_LABELS: Record<string, string> = {
  anthropic: "Claude",
  openai: "OpenAI GPT Image",
  gemini: "Gemini",
  ffmpeg: "Video rendering",
  aureon: "Audio",
  claude_svg: "Claude SVG",
  reuse: "Reused picture",
  unknown: "Unknown",
};

export const PURPOSE_LABELS: Record<string, string> = {
  blog_banner: "Blog banners",
  instagram_square: "Instagram posts and Reels",
  instagram_festival: "Festival greetings",
  instagram_studio: "Image studio",
  social_slide: "Reel slide photos",
  other: "Other",
};

// ---------------------------------------------------------------------------
// What a person may do with an item. The server checks again.

export type ItemAction =
  | "review"
  | "details"
  | "retry"
  | "run-now"
  | "skip-job"
  | "skip-occurrence"
  | "restore"
  | "move-occurrence"
  | "reschedule-post";

export const itemActions = (
  item: CalendarItem,
  now = Date.now(),
): ItemAction[] => {
  const actions: ItemAction[] = [];
  const future = (iso: string | null) => !!iso && new Date(iso).getTime() > now;
  const slot = item.refs.slot || "";
  const isBlogSlot =
    item.type === "blog" &&
    !slot.startsWith("ig-") &&
    !slot.startsWith("fest-") &&
    item.source !== "blog";
  if (item.source === "post") {
    actions.push("review");
    if (item.publishBasis === "scheduled" && item.stage === "approved")
      actions.push("reschedule-post");
    return actions;
  }
  if (item.source === "job") {
    actions.push("details");
    const status = item.rawStatus || "";
    if (status.startsWith("failed:") || status === "missed")
      actions.push("retry");
    if (status === "skipped") {
      if (!item.attempts && future(item.deadlineAt)) actions.push("restore");
      else actions.push("retry");
    }
    if (
      ["planned", "text_ready", "image_raw", "image_branded", "ready"].includes(
        status,
      ) &&
      !item.running
    )
      actions.push("run-now");
    if (status === "planned" && item.certainty === "confirmed") {
      actions.push("skip-occurrence");
      if (isBlogSlot && future(item.deadlineAt))
        actions.push("move-occurrence");
    } else if (
      ["text_ready", "image_raw", "image_branded", "ready"].includes(status) &&
      (item.type === "blog" || item.type === "studio")
    )
      actions.push("skip-job");
    return actions;
  }
  if (item.source === "projected") {
    actions.push("skip-occurrence");
    if (isBlogSlot) actions.push("move-occurrence");
  }
  return actions;
};

// ---------------------------------------------------------------------------
// Shared filters (one set for every view), kept in localStorage.

export type CalendarFilters = {
  types: string[];
  platforms: string[];
  stages: string[];
  certainty: string[];
  source: "" | "actual" | "projected";
  festival: string;
  campaign: string;
  provider: string;
  approval: "" | "pending" | "approved" | "rejected" | "not_yet";
  q: string;
};

export const EMPTY_FILTERS: CalendarFilters = {
  types: [],
  platforms: [],
  stages: [],
  certainty: [],
  source: "",
  festival: "",
  campaign: "",
  provider: "",
  approval: "",
  q: "",
};

export const activeFilterCount = (filters: CalendarFilters) =>
  (Object.keys(EMPTY_FILTERS) as (keyof CalendarFilters)[]).filter((key) => {
    const value = filters[key];
    return Array.isArray(value) ? value.length > 0 : Boolean(value);
  }).length;

/** Query string for the server (only filters that are set). */
export const filterQuery = (filters: CalendarFilters) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (Array.isArray(value)) {
      if (value.length) params.set(key, value.join(","));
    } else if (value) params.set(key, String(value).trim());
  }
  return params;
};

const PREFS_KEY = "aquacrm:content-calendar:prefs";
export type CalendarPrefs = {
  view: CalendarView;
  horizon: number;
  filters: CalendarFilters;
};

export const loadPrefs = (
  storage: Pick<Storage, "getItem"> | null,
): CalendarPrefs => {
  const fallback: CalendarPrefs = {
    view: "overview",
    horizon: 30,
    filters: { ...EMPTY_FILTERS },
  };
  try {
    const raw = storage?.getItem(PREFS_KEY);
    if (!raw) return fallback;
    const value = obj(JSON.parse(raw));
    const filters = obj(value.filters);
    const list = (v: unknown) => arr(v).map(String).slice(0, 20);
    return {
      view: CALENDAR_VIEWS.some((v) => v.id === value.view)
        ? (value.view as CalendarView)
        : "overview",
      horizon: Math.min(MAX_RANGE_DAYS, Math.max(1, num(value.horizon, 30))),
      filters: {
        types: list(filters.types),
        platforms: list(filters.platforms),
        stages: list(filters.stages),
        certainty: list(filters.certainty),
        source: (["actual", "projected"].includes(String(filters.source))
          ? filters.source
          : "") as CalendarFilters["source"],
        festival: str(filters.festival) || "",
        campaign: str(filters.campaign) || "",
        provider: str(filters.provider) || "",
        approval: (["pending", "approved", "rejected", "not_yet"].includes(
          String(filters.approval),
        )
          ? filters.approval
          : "") as CalendarFilters["approval"],
        q: "",
      },
    };
  } catch {
    return fallback;
  }
};

export const savePrefs = (
  storage: Pick<Storage, "setItem"> | null,
  prefs: CalendarPrefs,
) => {
  try {
    // The search text is not kept between visits.
    storage?.setItem(
      PREFS_KEY,
      JSON.stringify({ ...prefs, filters: { ...prefs.filters, q: "" } }),
    );
  } catch {
    /* storage full or blocked: preferences just aren't kept */
  }
};

export const OCCURRENCE_ERRORS: Record<string, string> = {
  NOT_PLANNED:
    "Nothing is planned for that slot any more (it passed or was switched off). Refresh the calendar.",
  JOB_STARTED: "It has already started; use the job's own actions instead.",
  JOB_CHANGED: "It changed meanwhile. Refresh and try again.",
  NOT_A_BLOG_SLOT:
    "Only blog slots can be moved for one day; Instagram posts follow their blog.",
  INVALID_TIME: "The draft deadline must be after the start time.",
  TOO_LATE: "That time has already passed.",
  NOT_RESTORABLE:
    "Only a skipped occurrence that never started can be restored.",
  RANGE_TOO_LONG: "Pick a shorter range (at most 120 days).",
};
