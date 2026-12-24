/*
 * Checks the long-running tasks the user started (utils/backgroundTasks)
 * while they work elsewhere in /app, and turns each finished one into a
 * notification. Polls only while something is being watched and the
 * browser tab is visible; one Image studio list call covers every picture.
 */
import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { contentAutomationService } from "../../services/contentAutomationService";
import { socialPostsService } from "../../services/socialPostsService";
import {
  contentJobOutcome,
  finishTask,
  getTasks,
  reelOutcome,
  studioOutcome,
  timedOut,
  updateTask,
  useTasks,
  type TaskOutcome,
  type WatchedTask,
} from "../../utils/backgroundTasks";
import type { StudioJob } from "../../utils/imageStudio";
import type { JobDetail } from "../../utils/contentBoard";

export const POLL_MS = 8000;

/** A finished task's toast is skipped when its result is already on screen. */
const onTarget = (href: string, pathname: string) =>
  pathname === href.split("?")[0];

/** A job the studio list no longer holds: read it on its own. */
const studioFromDetail = (job: JobDetail): StudioJob =>
  ({
    ...job,
    studioTopic: null,
    blogTitle: job.article?.title || null,
    concept: null,
    photoUrl: job.image?.url || null,
    finalUrl: job.banner?.url || null,
  }) as unknown as StudioJob;

export default function TaskWatcher() {
  const tasks = useTasks();
  const { pathname } = useLocation();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const busy = useRef(false);
  const watching = tasks.length > 0;

  useEffect(() => {
    if (!watching) return undefined;

    const settle = (task: WatchedTask, outcome: TaskOutcome) => {
      if (!outcome.done) {
        updateTask(task.id, outcome.patch);
        return;
      }
      finishTask(task.id, {
        ...outcome.note,
        toast: !onTarget(outcome.note.href, pathRef.current),
      });
    };

    const check = async () => {
      if (busy.current || document.hidden) return;
      const list = getTasks();
      if (!list.length) return;
      busy.current = true;
      try {
        const studio = list.filter((task) => task.kind === "studio");
        const board = studio.length
          ? await contentAutomationService.getStudio()
          : null;

        for (const task of list) {
          const late = timedOut(task);
          if (late) {
            settle(task, late);
            continue;
          }
          if (task.kind === "studio") {
            const job = board?.data?.jobs.find((item) => item.key === task.key);
            if (job) {
              settle(task, studioOutcome(task, job));
              continue;
            }
            if (!board?.data) continue; // list failed: try again next time
            const detail = await contentAutomationService.getJob(task.key);
            if (detail.data)
              settle(task, studioOutcome(task, studioFromDetail(detail.data)));
            else if (detail.status === 404) finishTask(task.id);
          } else if (task.kind === "content-job") {
            const detail = await contentAutomationService.getJob(task.key);
            if (detail.data) settle(task, contentJobOutcome(task, detail.data));
            else if (detail.status === 404) finishTask(task.id);
          } else {
            const post = await socialPostsService.get(task.key);
            if (post.data) {
              const render = post.data.reel?.render;
              settle(
                task,
                reelOutcome(task, {
                  status: render?.status || null,
                  error: render?.error?.message || null,
                  image: post.data.image?.imageUrl || null,
                  title: post.data.title,
                }),
              );
            } else if (post.status === 404) finishTask(task.id);
          }
        }
      } finally {
        busy.current = false;
      }
    };

    const first = window.setTimeout(() => void check(), 1500);
    const timer = window.setInterval(() => void check(), POLL_MS);
    const onVisible = () => {
      if (!document.hidden) void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [watching]);

  return null;
}
