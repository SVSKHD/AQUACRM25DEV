import { useSyncExternalStore } from "react";

// Tasks shown in the bottom progress pop-up (product saves with photos, GPT
// Image pictures). A tiny module store so any screen can start a task and one
// <UploadProgressPopup /> shows them all.

export type UploadTaskState = "running" | "done" | "error";

export type UploadTask = {
  id: string;
  label: string;
  /** Second line: what is happening now, or the error. */
  detail: string;
  /** 0-1 for a real percentage; null shows a moving bar. */
  progress: number | null;
  state: UploadTaskState;
  startedAt: number;
};

let tasks: UploadTask[] = [];
const listeners = new Set<() => void>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const DONE_VISIBLE_MS = 3500;

const emit = () => listeners.forEach((listener) => listener());

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getSnapshot = () => tasks;

export const useUploadTasks = () =>
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

export const dismissUploadTask = (id: string) => {
  clearTimeout(timers.get(id));
  timers.delete(id);
  tasks = tasks.filter((task) => task.id !== id);
  emit();
};

export const startUploadTask = (
  label: string,
  detail: string,
  progress: number | null = null,
) => {
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  tasks = [
    ...tasks,
    { id, label, detail, progress, state: "running", startedAt: Date.now() },
  ];
  emit();

  const update = (patch: Partial<Omit<UploadTask, "id" | "startedAt">>) => {
    if (!tasks.some((task) => task.id === id)) return;
    tasks = tasks.map((task) =>
      task.id === id ? { ...task, ...patch } : task,
    );
    emit();
  };

  return {
    id,
    progress: (fraction: number | null, detail?: string) =>
      update({
        progress: fraction === null ? null : Math.max(0, Math.min(1, fraction)),
        ...(detail !== undefined && { detail }),
      }),
    done: (detail: string) => {
      update({ state: "done", progress: 1, detail });
      timers.set(
        id,
        setTimeout(() => dismissUploadTask(id), DONE_VISIBLE_MS),
      );
    },
    // Errors stay until dismissed.
    fail: (detail: string) => update({ state: "error", detail }),
  };
};

export type UploadTaskHandle = ReturnType<typeof startUploadTask>;

/** "3 photos (1 new, 2.4 MB)" for a photo list of data URLs and kept URLs. */
export const describePhotoUpload = (photos: Array<{ secure_url?: string }>) => {
  const fresh = photos.filter((photo) =>
    String(photo.secure_url || "").startsWith("data:"),
  );
  // base64 is 4 chars per 3 bytes.
  const bytes = fresh.reduce(
    (sum, photo) =>
      sum +
      Math.round((String(photo.secure_url).split(",")[1] || "").length * 0.75),
    0,
  );
  const size =
    bytes >= 1024 * 1024
      ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
      : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return {
    newPhotos: fresh.length,
    text: `${photos.length} photo${photos.length === 1 ? "" : "s"}${
      fresh.length ? ` (${fresh.length} new, ${size})` : ""
    }`,
  };
};

/** "0:42" */
export const formatElapsed = (ms: number) => {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};
