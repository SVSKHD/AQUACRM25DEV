/*
 * Long-running work the user started (Image studio pictures, blog
 * automation runs, Reel videos) and the in-app notifications that say when
 * it finished. Both are kept in this browser (localStorage), so a task
 * started before a refresh, or in another tab, still reports back. The
 * watcher (newui/notifications/TaskWatcher.tsx) polls the server; this file
 * holds the store and the pure "what does this status mean" rules.
 */
import { useSyncExternalStore } from "react";
import type { BoardJob, JobDetail } from "./contentBoard";
import type { StudioJob } from "./imageStudio";

export type TaskKind = "studio" | "content-job" | "reel";

export type WatchedTask = {
  /** `${kind}:${key}` */
  id: string;
  kind: TaskKind;
  /** Job key, or the post id for a Reel. */
  key: string;
  /** What it is, in a few words ("Picture: water softener for a 2BHK"). */
  label: string;
  /** Where its result lives. */
  href: string;
  startedAt: number;
  status?: string;
  progress?: number;
  steps?: number;
  /** What is happening now, for the notifications panel. */
  detail?: string;
};

export type NotificationTone = "success" | "error" | "info";

export type AppNotification = {
  /** `${task id}:${outcome}`: the same outcome is never announced twice. */
  id: string;
  tone: NotificationTone;
  title: string;
  body: string;
  image: string | null;
  href: string;
  createdAt: number;
  read: boolean;
  /** Still shown as a toast (until clicked or closed). */
  toast: boolean;
};

const TASKS_KEY = "aquacrm:tasks";
const NOTES_KEY = "aquacrm:notifications";
const MAX_NOTES = 40;
/** A task not finished after this long is dropped (with a note). */
export const TASK_TIMEOUT_MS = 24 * 60 * 60 * 1000;

// ---------- Store ----------

type Snapshot = { tasks: WatchedTask[]; notes: AppNotification[] };

const read = <T>(key: string): T[] => {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

let snapshot: Snapshot = { tasks: read(TASKS_KEY), notes: read(NOTES_KEY) };
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

const save = (next: Partial<Snapshot>) => {
  snapshot = { ...snapshot, ...next };
  try {
    if (next.tasks)
      window.localStorage.setItem(TASKS_KEY, JSON.stringify(snapshot.tasks));
    if (next.notes)
      window.localStorage.setItem(NOTES_KEY, JSON.stringify(snapshot.notes));
  } catch {
    // Storage full or blocked: keep it in memory for this visit.
  }
  emit();
};

// Another tab changed them.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === TASKS_KEY || event.key === NOTES_KEY) {
      snapshot = { tasks: read(TASKS_KEY), notes: read(NOTES_KEY) };
      emit();
    }
  });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getTasks = () => snapshot.tasks;
export const getNotifications = () => snapshot.notes;

export const useTasks = () =>
  useSyncExternalStore(subscribe, getTasks, getTasks);
export const useNotifications = () =>
  useSyncExternalStore(subscribe, getNotifications, getNotifications);

export const taskId = (kind: TaskKind, key: string) => `${kind}:${key}`;

/** Start (or refresh) watching a task. */
export function watchTask(
  task: Omit<WatchedTask, "id" | "startedAt"> & { startedAt?: number },
) {
  if (!task.key) return;
  const id = taskId(task.kind, task.key);
  const others = snapshot.tasks.filter((item) => item.id !== id);
  save({
    tasks: [
      { ...task, id, startedAt: task.startedAt ?? Date.now() },
      ...others,
    ],
  });
}

export function updateTask(id: string, patch: Partial<WatchedTask>) {
  const current = snapshot.tasks.find((item) => item.id === id);
  if (!current) return;
  const changed = Object.entries(patch).some(
    ([key, value]) => current[key as keyof WatchedTask] !== value,
  );
  if (!changed) return;
  save({
    tasks: snapshot.tasks.map((item) =>
      item.id === id ? { ...item, ...patch } : item,
    ),
  });
}

export function finishTask(
  id: string,
  note?: Omit<AppNotification, "read" | "createdAt" | "toast"> & {
    toast?: boolean;
  },
) {
  const tasks = snapshot.tasks.filter((item) => item.id !== id);
  if (!note || snapshot.notes.some((item) => item.id === note.id)) {
    save({ tasks });
    return;
  }
  save({
    tasks,
    notes: [
      {
        ...note,
        read: false,
        toast: note.toast ?? true,
        createdAt: Date.now(),
      },
      ...snapshot.notes,
    ].slice(0, MAX_NOTES),
  });
}

export function markRead(id: string) {
  save({
    notes: snapshot.notes.map((item) =>
      item.id === id ? { ...item, read: true, toast: false } : item,
    ),
  });
}

export function dismissToast(id: string) {
  save({
    notes: snapshot.notes.map((item) =>
      item.id === id ? { ...item, toast: false } : item,
    ),
  });
}

export function markAllRead() {
  save({
    notes: snapshot.notes.map((item) => ({
      ...item,
      read: true,
      toast: false,
    })),
  });
}

export function clearNotifications() {
  save({ notes: [] });
}

/** Test helper: reset the in-memory store. */
export function resetTaskStore() {
  snapshot = { tasks: [], notes: [] };
  emit();
}

// ---------- What a status means ----------

export type TaskOutcome =
  | { done: false; patch: Partial<WatchedTask> }
  | {
      done: true;
      note: Omit<AppNotification, "read" | "createdAt" | "toast">;
    };

const progressPatch = (job: BoardJob, detail: string): TaskOutcome => ({
  done: false,
  patch: {
    status: job.status,
    progress: job.progress,
    steps: job.steps,
    detail,
  },
});

const failed = (status: string) =>
  status.startsWith("failed:") || status === "missed" || status === "skipped";

export function studioOutcome(task: WatchedTask, job: StudioJob): TaskOutcome {
  if (job.active)
    return progressPatch(
      job,
      job.running ? "Making the picture…" : "Waiting its turn…",
    );
  const subject =
    job.concept?.headline || job.studioTopic || job.blogTitle || task.label;
  if (job.status === "drafted")
    return {
      done: true,
      note: {
        id: `${task.id}:done`,
        tone: "success",
        title: "Image created",
        body: subject,
        image: job.finalUrl || job.photoUrl,
        href: task.href,
      },
    };
  return {
    done: true,
    note: {
      id: `${task.id}:${job.status}`,
      tone: failed(job.status) ? "error" : "info",
      title: failed(job.status) ? "Image not made" : "Image studio finished",
      body: job.lastError?.message || subject,
      image: job.photoUrl,
      href: task.href,
    },
  };
}

export function contentJobOutcome(
  task: WatchedTask,
  job: JobDetail,
): TaskOutcome {
  if (job.active)
    return progressPatch(
      job,
      job.running ? "Writing and checking…" : "Waiting its turn…",
    );
  const banner = job.kind === "banner";
  const title = job.article?.title || job.plan?.title || task.label;
  if (job.status === "drafted" || job.status === "buffer")
    return {
      done: true,
      note: {
        id: `${task.id}:done`,
        tone: "success",
        title: banner
          ? "Banner added"
          : job.kind === "social"
            ? "Instagram draft ready"
            : "Blog draft ready",
        body: title,
        image: job.banner?.url || job.image?.url || null,
        href: banner ? "/app/content/blogs" : task.href,
      },
    };
  return {
    done: true,
    note: {
      id: `${task.id}:${job.status}`,
      tone: failed(job.status) ? "error" : "info",
      title: banner ? "Banner not made" : "Blog job stopped",
      body: job.lastError?.message || title,
      image: null,
      href: task.href,
    },
  };
}

export type ReelState = {
  status: string | null;
  error: string | null;
  image: string | null;
  title: string;
};

export function reelOutcome(task: WatchedTask, reel: ReelState): TaskOutcome {
  if (reel.status === "ready")
    return {
      done: true,
      note: {
        id: `${task.id}:ready`,
        tone: "success",
        title: "Reel video ready",
        body: reel.title || task.label,
        image: reel.image,
        href: task.href,
      },
    };
  if (reel.status === "failed")
    return {
      done: true,
      note: {
        id: `${task.id}:failed`,
        tone: "error",
        title: "Reel video failed",
        body: reel.error || reel.title || task.label,
        image: reel.image,
        href: task.href,
      },
    };
  return {
    done: false,
    patch: {
      status: reel.status || "queued",
      detail:
        reel.status === "rendering"
          ? "Rendering the video…"
          : reel.status === "waiting_audio"
            ? "Waiting for music…"
            : "Waiting to render…",
    },
  };
}

/** A task watched for too long: stop and say so. */
export function timedOut(
  task: WatchedTask,
  now = Date.now(),
): TaskOutcome | null {
  if (now - task.startedAt < TASK_TIMEOUT_MS) return null;
  return {
    done: true,
    note: {
      id: `${task.id}:timeout`,
      tone: "info",
      title: "Still not finished",
      body: `${task.label}. Open it to check.`,
      image: null,
      href: task.href,
    },
  };
}

export const timeAgo = (at: number, now = Date.now()) => {
  const minutes = Math.round((now - at) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(at).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
};

// ---------- Starting points ----------

export const studioHref = (key: string) =>
  `/app/social/studio?job=${encodeURIComponent(key)}`;
export const reelHref = (postId: string) =>
  `/app/social/posts?post=${encodeURIComponent(postId)}`;

const clip = (text: string, max = 80) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

/** Image studio: a picture was asked for (new, requeued, retried, run now). */
export function watchStudioJob(job: StudioJob | null, subject: string) {
  if (!job?.key) return;
  watchTask({
    kind: "studio",
    key: job.key,
    label: clip(`Picture: ${subject.trim() || "new post"}`),
    href: studioHref(job.key),
    status: job.status,
    progress: job.progress,
    steps: job.steps,
    detail: "Queued",
  });
}

/** Blog automation: a slot, banner or social job was started or retried. */
export function watchContentJob(
  job: Pick<BoardJob, "key" | "kind" | "title" | "topic" | "slot" | "date">,
) {
  if (!job.key) return;
  const what =
    job.kind === "banner"
      ? "Banner"
      : job.kind === "social"
        ? "Instagram draft"
        : "Blog";
  const subject =
    job.title || job.topic || [job.date, job.slot].filter(Boolean).join(" ");
  watchTask({
    kind: "content-job",
    key: job.key,
    label: clip(subject ? `${what}: ${subject}` : what),
    href: job.kind === "social" ? "/app/social/posts" : "/app/content/slots",
    detail: "Queued",
  });
}

/** Social posts: a Reel video was sent to render. */
export function watchReel(postId: string, title: string) {
  if (!postId) return;
  watchTask({
    kind: "reel",
    key: postId,
    label: clip(`Reel: ${title.trim() || "video"}`),
    href: reelHref(postId),
    detail: "Waiting to render…",
  });
}
