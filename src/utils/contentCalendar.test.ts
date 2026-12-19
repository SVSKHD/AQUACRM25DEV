import { describe, expect, it } from "vitest";
import {
  EMPTY_FILTERS,
  activeFilterCount,
  costSummary,
  filterQuery,
  itemActions,
  loadPrefs,
  monthGrid,
  normalizeItem,
  normalizeRange,
  normalizeUpcomingFestivals,
  rangeFor,
  savePrefs,
  weekStartOf,
  zonedInstant,
  type CalendarItem,
} from "./contentCalendar";
import { validateImageGeneration } from "./imageGeneration";

const raw = (over: Record<string, unknown> = {}) => ({
  id: "job:2026-12-20:morning",
  source: "job",
  type: "blog",
  certainty: "confirmed",
  stage: "planned",
  rawStatus: "planned",
  title: "Morning blog",
  date: "2026-12-20",
  at: "2026-12-20T03:30:00.000Z",
  deadlineAt: "2026-12-20T04:30:00.000Z",
  platforms: ["website", "myspace"],
  cost: {
    basis: "estimate",
    estimatedUsd: 0.04,
    maxUsd: 0.08,
    unavailable: ["anthropic"],
  },
  refs: { jobKey: "2026-12-20:morning", slot: "morning" },
  ...over,
});

const item = (over: Record<string, unknown> = {}) =>
  normalizeItem(raw(over)) as CalendarItem;

describe("normalizeItem", () => {
  it("keeps known fields, drops unknown platforms and defaults the rest", () => {
    const value = item();
    expect(value.platforms).toEqual(["website"]);
    expect(value.cost.basis).toBe("estimate");
    expect(value.cost.unavailable).toEqual(["anthropic"]);
    expect(value.approval).toBeNull();
    expect(value.events).toEqual([]);
  });

  it("returns null without an id and falls back on unknown type and stage", () => {
    expect(normalizeItem({ title: "x" })).toBeNull();
    const value = normalizeItem({
      id: "a",
      type: "tiktok",
      stage: "dreaming",
    })!;
    expect(value.type).toBe("instagram_post");
    expect(value.stage).toBe("planned");
    expect(value.cost.basis).toBe("unavailable");
  });

  it("reads a range with counts and festival markers", () => {
    const range = normalizeRange({
      from: "2026-12-01",
      to: "2026-12-31",
      items: [raw(), { nope: 1 }],
      counts: { stage: { planned: 1 } },
      festivals: [{ name: "Christmas", date: "2026-12-25", enabled: true }],
    })!;
    expect(range.items).toHaveLength(1);
    expect(range.counts.stage.planned).toBe(1);
    expect(range.festivals[0]).toMatchObject({
      name: "Christmas",
      category: "custom",
    });
    expect(range.timezone).toBe("Asia/Kolkata");
    expect(normalizeRange({})).toBeNull();
  });

  it("reads upcoming festivals with recurrence and the job if one exists", () => {
    const value = normalizeUpcomingFestivals({
      list: [
        {
          name: "Diwali",
          date: "2027-10-29",
          recurrence: "weird",
          enabled: true,
          job: { key: "k", status: "planned" },
        },
      ],
      needsDate: ["Ugadi"],
    });
    expect(value.list[0].recurrence).toBe("once");
    expect(value.list[0].leadDays).toBe(2);
    expect(value.list[0].job).toEqual({ key: "k", status: "planned" });
    expect(value.needsDate).toEqual(["Ugadi"]);
  });
});

describe("dates", () => {
  it("turns an India wall-clock time into the right instant", () => {
    expect(zonedInstant("2026-12-20", "09:30", "Asia/Kolkata")).toBe(
      "2026-12-20T04:00:00.000Z",
    );
    expect(zonedInstant("2026-12-20", "00:15", "Asia/Kolkata")).toBe(
      "2026-12-19T18:45:00.000Z",
    );
  });

  it("starts weeks on Monday and covers whole months", () => {
    expect(weekStartOf("2026-12-20")).toBe("2026-12-14"); // Sunday
    expect(weekStartOf("2026-12-14")).toBe("2026-12-14");
    const grid = monthGrid("2026-12-19");
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe("2026-11-30");
    expect(grid).toContain("2026-12-31");
  });

  it("gives each view its range", () => {
    expect(rangeFor("day", "2026-12-19", 30)).toEqual({
      from: "2026-12-19",
      to: "2026-12-19",
    });
    expect(rangeFor("week", "2026-12-19", 30)).toEqual({
      from: "2026-12-14",
      to: "2026-12-20",
    });
    expect(rangeFor("agenda", "2026-12-19", 7)).toEqual({
      from: "2026-12-19",
      to: "2026-12-25",
    });
    expect(rangeFor("month", "2026-02-10", 30).from).toBe("2026-01-26");
  });
});

describe("costSummary", () => {
  it("never shows an unknown cost as zero", () => {
    expect(costSummary(item().cost)).toBe(
      "≈ $0.040 estimated (up to $0.080) + parts not recorded",
    );
    expect(costSummary(item({ cost: {} }).cost)).toBe("Cost not available");
    expect(
      costSummary(
        item({ cost: { basis: "actual", actualUsd: 0.05, unavailable: [] } })
          .cost,
      ),
    ).toBe("$0.050 billed");
  });
});

describe("itemActions", () => {
  const now = Date.parse("2026-12-20T02:00:00.000Z");

  it("offers skip and a time change for a planned blog slot before its deadline", () => {
    expect(itemActions(item(), now)).toEqual([
      "details",
      "run-now",
      "skip-occurrence",
      "move-occurrence",
    ]);
    // After the deadline the time can't move any more.
    expect(
      itemActions(item(), Date.parse("2026-12-20T05:00:00Z")),
    ).not.toContain("move-occurrence");
  });

  it("does not offer Run now for a job already being worked on", () => {
    expect(itemActions(item({ running: true }), now)).not.toContain("run-now");
  });

  it("only moves blog slots, not Instagram or festival jobs", () => {
    const ig = item({
      type: "instagram_post",
      refs: { jobKey: "k", slot: "ig-morning" },
    });
    expect(itemActions(ig, now)).not.toContain("move-occurrence");
    const fest = item({
      type: "festival",
      refs: { jobKey: "k", slot: "fest-diwali" },
    });
    expect(itemActions(fest, now)).not.toContain("move-occurrence");
  });

  it("retries failures and restores an untouched skip before its deadline", () => {
    expect(itemActions(item({ rawStatus: "failed:image" }), now)).toContain(
      "retry",
    );
    expect(
      itemActions(item({ rawStatus: "skipped", stage: "cancelled" }), now),
    ).toContain("restore");
    expect(
      itemActions(
        item({ rawStatus: "skipped", stage: "cancelled", attempts: 1 }),
        now,
      ),
    ).toEqual(["details", "retry"]);
  });

  it("lets a scheduled, approved post be rescheduled; projections only skip/move", () => {
    const post = item({
      source: "post",
      stage: "approved",
      publishBasis: "scheduled",
    });
    expect(itemActions(post, now)).toEqual(["review", "reschedule-post"]);
    const draft = item({
      source: "post",
      stage: "awaiting_approval",
      publishBasis: "suggested",
    });
    expect(itemActions(draft, now)).toEqual(["review"]);
    const projected = item({ source: "projected", certainty: "projected" });
    expect(itemActions(projected, now)).toEqual([
      "skip-occurrence",
      "move-occurrence",
    ]);
  });
});

describe("filters and preferences", () => {
  it("counts active filters and builds the query", () => {
    const filters = {
      ...EMPTY_FILTERS,
      types: ["blog", "reel"],
      festival: "Diwali",
      q: " ro ",
    };
    expect(activeFilterCount(filters)).toBe(3);
    expect(filterQuery(filters).toString()).toBe(
      "types=blog%2Creel&festival=Diwali&q=ro",
    );
    expect(activeFilterCount(EMPTY_FILTERS)).toBe(0);
  });

  it("saves preferences without the search text and survives junk", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    savePrefs(storage, {
      view: "week",
      horizon: 60,
      filters: { ...EMPTY_FILTERS, stages: ["failed"], q: "secret search" },
    });
    const loaded = loadPrefs(storage);
    expect(loaded.view).toBe("week");
    expect(loaded.horizon).toBe(60);
    expect(loaded.filters.stages).toEqual(["failed"]);
    expect(loaded.filters.q).toBe("");

    store.set("aquacrm:content-calendar:prefs", "{not json");
    expect(loadPrefs(storage).view).toBe("overview");
    store.set(
      "aquacrm:content-calendar:prefs",
      JSON.stringify({ view: "bogus", horizon: 999 }),
    );
    expect(loadPrefs(storage)).toMatchObject({
      view: "overview",
      horizon: 120,
    });
  });
});

describe("settings checks for the calendar fields", () => {
  it("accepts empty weekly/monthly limits and refuses negative ones", () => {
    const gen = {
      provider: "openai",
      openai: {
        enabled: false,
        model: "gpt-image-2.6-flare",
        premiumEnabled: false,
        quality: "medium",
        complexity: "medium",
        outputFormat: "webp",
        maxSizeKb: 400,
        useFor: { blogBanners: true, instagram: true, festivals: true },
      },
      geminiImagesEnabled: false,
      budget: {
        totalUsd: 50,
        capUsd: 48,
        warnBelowUsd: 5,
        dailyLimit: 10,
        weeklyUsd: null,
        monthlyUsd: 20,
      },
    } as unknown as Parameters<typeof validateImageGeneration>[0];
    expect(validateImageGeneration(gen)).toEqual({});
    gen.budget.weeklyUsd = -1;
    expect(
      validateImageGeneration(gen)["imageGeneration.budget.weeklyUsd"],
    ).toBeTruthy();
  });
});
