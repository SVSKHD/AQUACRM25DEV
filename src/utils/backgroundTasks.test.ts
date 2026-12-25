import { beforeEach, describe, expect, it } from "vitest";
import {
  TASK_TIMEOUT_MS,
  contentJobOutcome,
  dismissToast,
  finishTask,
  getNotifications,
  getTasks,
  markAllRead,
  markRead,
  reelOutcome,
  resetTaskStore,
  studioHref,
  studioOutcome,
  timeAgo,
  timedOut,
  updateTask,
  watchContentJob,
  watchReel,
  watchStudioJob,
  type WatchedTask,
} from "./backgroundTasks";
import type { StudioJob } from "./imageStudio";
import type { JobDetail } from "./contentBoard";

const studioJob = (patch: Partial<StudioJob> = {}) =>
  ({
    key: "studio-1",
    kind: "slot",
    status: "concept",
    progress: 1,
    steps: 4,
    active: true,
    running: true,
    lastError: null,
    studioTopic: "Softener for a 2BHK",
    blogTitle: null,
    concept: { headline: "Soft water, every tap" },
    photoUrl: "https://cdn.example/photo.jpg",
    finalUrl: "https://cdn.example/final.jpg",
    ...patch,
  }) as unknown as StudioJob;

const task = (patch: Partial<WatchedTask> = {}): WatchedTask => ({
  id: "studio:studio-1",
  kind: "studio",
  key: "studio-1",
  label: "Picture: Softener for a 2BHK",
  href: studioHref("studio-1"),
  startedAt: Date.now(),
  ...patch,
});

beforeEach(() => resetTaskStore());

describe("task store", () => {
  it("watches a studio job once, with a link to its card", () => {
    watchStudioJob(studioJob(), "Softener for a 2BHK");
    watchStudioJob(studioJob(), "Softener for a 2BHK");
    expect(getTasks()).toHaveLength(1);
    expect(getTasks()[0]).toMatchObject({
      id: "studio:studio-1",
      href: "/app/social/studio?job=studio-1",
      label: "Picture: Softener for a 2BHK",
    });
    watchStudioJob(null, "nothing");
    expect(getTasks()).toHaveLength(1);
  });

  it("labels blog jobs and Reels and links them", () => {
    watchContentJob({
      key: "j1",
      kind: "banner",
      title: "RO guide",
      topic: null,
      slot: null,
      date: null,
    });
    watchReel("p1", "Monsoon tips");
    expect(getTasks().map((t) => [t.label, t.href])).toEqual([
      ["Reel: Monsoon tips", "/app/social/posts?post=p1"],
      ["Banner: RO guide", "/app/content/slots"],
    ]);
  });

  it("finishing a task adds one notification as a toast, never twice", () => {
    watchStudioJob(studioJob(), "x");
    const note = {
      id: "studio:studio-1:done",
      tone: "success" as const,
      title: "Image created",
      body: "x",
      image: null,
      href: "/app/social/studio?job=studio-1",
    };
    finishTask("studio:studio-1", note);
    finishTask("studio:studio-1", note);
    expect(getTasks()).toHaveLength(0);
    expect(getNotifications()).toHaveLength(1);
    expect(getNotifications()[0]).toMatchObject({ toast: true, read: false });
    dismissToast(note.id);
    expect(getNotifications()[0]).toMatchObject({ toast: false, read: false });
    markRead(note.id);
    expect(getNotifications()[0].read).toBe(true);
  });

  it("can skip the toast and mark everything read", () => {
    finishTask("a", {
      id: "a:done",
      tone: "info",
      title: "t",
      body: "b",
      image: null,
      href: "/",
      toast: false,
    });
    finishTask("b", {
      id: "b:done",
      tone: "info",
      title: "t",
      body: "b",
      image: null,
      href: "/",
    });
    expect(getNotifications().map((n) => n.toast)).toEqual([true, false]);
    markAllRead();
    expect(getNotifications().every((n) => n.read && !n.toast)).toBe(true);
  });

  it("updateTask ignores no-op patches and unknown ids", () => {
    watchReel("p1", "r");
    const before = getTasks();
    updateTask("reel:p1", { detail: "Waiting to render…" });
    expect(getTasks()).toBe(before);
    updateTask("reel:p1", { detail: "Rendering the video…" });
    expect(getTasks()[0].detail).toBe("Rendering the video…");
    updateTask("nope", { detail: "x" });
  });
});

describe("what a status means", () => {
  it("studio: running, drafted with the final picture, failed", () => {
    const running = studioOutcome(task(), studioJob());
    expect(running.done).toBe(false);
    const done = studioOutcome(
      task(),
      studioJob({ active: false, running: false, status: "drafted" }),
    );
    expect(done).toMatchObject({
      done: true,
      note: {
        title: "Image created",
        body: "Soft water, every tap",
        image: "https://cdn.example/final.jpg",
        tone: "success",
        href: "/app/social/studio?job=studio-1",
      },
    });
    const failed = studioOutcome(
      task(),
      studioJob({
        active: false,
        status: "failed:image",
        lastError: {
          stage: "image",
          code: null,
          message: "Budget used up",
          at: null,
        },
      }),
    );
    expect(failed).toMatchObject({
      done: true,
      note: { tone: "error", body: "Budget used up" },
    });
  });

  it("blog job: drafted banner goes to Blogs with its picture", () => {
    const job = {
      key: "j1",
      kind: "banner",
      status: "drafted",
      active: false,
      running: false,
      progress: 5,
      steps: 5,
      lastError: null,
      article: { title: "RO guide" },
      plan: null,
      banner: { url: "https://cdn.example/b.jpg" },
      image: null,
    } as unknown as JobDetail;
    const out = contentJobOutcome(
      task({ id: "content-job:j1", kind: "content-job" }),
      job,
    );
    expect(out).toMatchObject({
      done: true,
      note: {
        title: "Banner added",
        image: "https://cdn.example/b.jpg",
        href: "/app/content/blogs",
      },
    });
  });

  it("Reel: rendering, ready, failed", () => {
    const t = task({ id: "reel:p1", kind: "reel", key: "p1" });
    expect(
      reelOutcome(t, {
        status: "rendering",
        error: null,
        image: null,
        title: "R",
      }),
    ).toMatchObject({
      done: false,
      patch: { detail: "Rendering the video…" },
    });
    expect(
      reelOutcome(t, { status: "ready", error: null, image: "i", title: "R" }),
    ).toMatchObject({
      done: true,
      note: { id: "reel:p1:ready", title: "Reel video ready", image: "i" },
    });
    expect(
      reelOutcome(t, {
        status: "failed",
        error: "No audio",
        image: null,
        title: "R",
      }),
    ).toMatchObject({
      done: true,
      note: { tone: "error", body: "No audio" },
    });
  });

  it("gives up on a task after the timeout", () => {
    const now = Date.now();
    expect(timedOut(task({ startedAt: now }), now)).toBeNull();
    expect(
      timedOut(task({ startedAt: now - TASK_TIMEOUT_MS }), now),
    ).toMatchObject({ done: true });
  });

  it("timeAgo", () => {
    const now = Date.now();
    expect(timeAgo(now, now)).toBe("just now");
    expect(timeAgo(now - 5 * 60000, now)).toBe("5 min ago");
    expect(timeAgo(now - 3 * 3600000, now)).toBe("3 h ago");
  });
});
