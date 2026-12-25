import { describe, expect, it, vi } from "vitest";
import {
  brandingLabel,
  bucketLabel,
  defaultHistoryFilters,
  historyQuery,
  normalizePublishingHistory,
  periodDates,
  releaseLabel,
  resultLabel,
  sourceLabel,
  todayIn,
} from "./publishingHistory";
import { createPublishingHistoryService } from "../services/publishingHistoryService";

const raw = {
  timezone: "Asia/Kolkata",
  items: [
    {
      id: "p1",
      kind: "post",
      postId: "p1",
      title: "Reel",
      format: "reel",
      status: "partial",
      publications: 1,
      date: "2026-12-24T04:00:00.000Z",
      source: { kind: "claude_mcp", client: "Claude" },
      release: { mode: "automatic", scheduled: true },
      branding: { state: "preserved", embedded: true, keptAsUploaded: true },
      media: { kind: "video", previewUrl: "javascript:alert(1)" },
      story: { state: "verified" },
      platforms: [
        {
          platform: "instagram",
          status: "published",
          url: "https://www.instagram.com/p/1/",
          hashtags: ["#a", 4],
        },
        {
          platform: "youtube",
          status: "failed",
          url: "https://evil.example/youtube.com/",
          error: { code: "QUOTA", message: "Quota" },
        },
        { platform: "tiktok", status: "published" },
      ],
    },
    { title: "no id" },
  ],
  page: 1,
  pages: 2,
  total: 21,
  summary: { content: 1, publications: 3, byPlatform: { instagram: 1 } },
  series: { groupBy: "week", buckets: [{ start: "2026-12-21", content: 1 }] },
  topics: [{ topic: "RO", count: 2 }, {}],
};

describe("normalizePublishingHistory", () => {
  it("keeps checked records and drops unsafe links", () => {
    const data = normalizePublishingHistory(raw)!;
    expect(data.items).toHaveLength(1);
    const [record] = data.items;
    expect(record.platforms.map((r) => r.platform)).toEqual([
      "instagram",
      "youtube",
    ]);
    expect(record.platforms[0].url).toBe("https://www.instagram.com/p/1/");
    expect(record.platforms[0].hashtags).toEqual(["#a"]);
    expect(record.platforms[1].url).toBeNull();
    expect(record.platforms[1].error?.code).toBe("QUOTA");
    expect(record.media.previewUrl).toBeNull();
    expect(record.storyState).toBe("verified");
  });
  it("fills missing counts with zero", () => {
    const data = normalizePublishingHistory(raw)!;
    expect(data.summary.byPlatform).toEqual({
      instagram: 1,
      threads: 0,
      youtube: 0,
    });
    expect(data.statusCounts.failed).toBe(0);
    expect(data.periods.today).toEqual({ content: 0, publications: 0 });
    expect(data.series.buckets).toEqual([
      { start: "2026-12-21", content: 1, publications: 0 },
    ]);
    expect(data.topics).toEqual([{ topic: "RO", count: 2 }]);
  });
  it("refuses an answer that isn't a history", () => {
    expect(normalizePublishingHistory({ post: {} })).toBeNull();
  });
});

describe("labels", () => {
  it("says when a live video isn't public", () => {
    expect(resultLabel({ status: "published", privacy: "private" }).label).toBe(
      "Live, private",
    );
    expect(resultLabel({ status: "published", privacy: "public" }).label).toBe(
      "Live",
    );
  });
  it("never calls an unverified source Claude", () => {
    expect(sourceLabel({ kind: "other", client: null })).toBe(
      "Source not verified",
    );
    expect(sourceLabel({ kind: "other", client: "ChatGPT" })).toBe("ChatGPT");
  });
  it("describes release and branding", () => {
    expect(
      releaseLabel({ release: { mode: "automatic", scheduled: true } }),
    ).toBe("Automatic, without a review, at a set time");
    expect(
      brandingLabel({ state: "preserved", keptAsUploaded: true }),
    ).toContain("exact file");
  });
  it("labels buckets", () => {
    expect(bucketLabel("2026-12-21", "week")).toBe("Week of 21 Dec");
  });
});

describe("dates and query", () => {
  it("uses the business day, not the browser's or UTC's", () => {
    expect(todayIn("Asia/Kolkata", new Date("2026-12-24T19:00:00Z"))).toBe(
      "2026-12-25",
    );
  });
  it("turns a period into dates", () => {
    expect(periodDates("7", "2026-12-25")).toEqual({
      from: "2026-12-19",
      to: "2026-12-25",
    });
    expect(periodDates("month", "2026-12-25").from).toBe("2026-12-01");
    expect(periodDates("all", "2026-12-25")).toEqual({ from: "", to: "" });
    const chosen = { from: "2026-01-01", to: "2026-01-02" };
    expect(periodDates("custom", "2026-12-25", chosen)).toEqual(chosen);
  });
  it("sends only the filters in use", () => {
    const query = historyQuery(
      { ...defaultHistoryFilters("2026-12-25"), q: " ro ", source: "other" },
      "week",
      2,
    );
    expect(Object.fromEntries(query)).toEqual({
      from: "2026-11-26",
      to: "2026-12-25",
      source: "other",
      q: "ro",
      groupBy: "week",
      page: "2",
      limit: "20",
    });
  });
});

describe("publishingHistoryService", () => {
  const list = (answer: unknown) => {
    const get = vi.fn().mockResolvedValue(answer);
    return {
      get,
      result: createPublishingHistoryService({ get } as never).list(
        defaultHistoryFilters("2026-12-25"),
        "day",
        1,
      ),
    };
  };
  it("reads the history", async () => {
    const { get, result } = list({ data: { success: true, data: raw } });
    expect((await result).data?.total).toBe(21);
    expect(get.mock.calls[0][0]).toMatch(
      /^\/social-posts\/publishing-history\?from=2026-11-26&/,
    );
  });
  it("explains an older server and odd answers", async () => {
    expect((await list({ error: "x", status: 404 }).result).error).toContain(
      "latest backend",
    );
    expect((await list({ data: {} }).result).error).toContain("unexpected");
  });
});
