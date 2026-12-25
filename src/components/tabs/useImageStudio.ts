import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LiquidComboboxOption, RequestState } from "../ui/liquid";
import { useToast } from "../Toast";
import { useSettingsAccess } from "../../hooks/useSettingsAccess";
import {
  contentAutomationService,
  type JobActionName,
} from "../../services/contentAutomationService";
import { blogService } from "../../services/apiService";
import { ACTION_ERRORS } from "../../utils/contentBoard";
import { watchStudioJob } from "../../utils/backgroundTasks";
import { usd, type ImageStatus } from "../../utils/imageGeneration";
import {
  STUDIO_ERRORS,
  newRequestId,
  normalizeStudioBlogs,
  validateStudioForm,
  type RequeueMode,
  type StudioForm,
  type StudioJob,
  type StudioBlogOption,
  type StudioList,
} from "../../utils/imageStudio";

// Image studio state: the queue and image status (refreshed while posts
// work), the New post form, Generate / Requeue / Cancel / Retry / Run now and
// the confirm text. Shared by the classic tab and the new UI's Social →
// Image studio screen.

const FAST_REFRESH_MS = 8 * 1000;
const SLOW_REFRESH_MS = 30 * 1000;

type BlogOption = StudioBlogOption;

export type StudioPending =
  | { type: "generate" }
  | { type: "requeue"; job: StudioJob; mode: RequeueMode }
  | { type: "cancel"; job: StudioJob }
  | null;
type Pending = StudioPending;

const emptyForm: StudioForm = { topic: "", blogId: "", note: "" };

// Re-renders every second while the post is working (elapsed time, retry
// countdown); idle cards don't tick.
export const useNow = (enabled: boolean) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return undefined;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [enabled]);
  return now;
};

export function useImageStudio() {
  const { showToast } = useToast();
  const { canManage } = useSettingsAccess();
  const manage = canManage === true;

  const [list, setList] = useState<StudioList | null>(null);
  const [state, setState] = useState<RequestState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<ImageStatus | null>(null);
  const [estimate, setEstimate] = useState<number | null>(null);

  const [source, setSource] = useState<"topic" | "blog">("topic");
  const [form, setForm] = useState<StudioForm>(emptyForm);
  const [blogText, setBlogText] = useState("");
  const [blogs, setBlogs] = useState<BlogOption[] | null>(null);
  const [blogsError, setBlogsError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof StudioForm, string>>
  >({});
  const [sending, setSending] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const reviewHandled = useCallback(() => setReviewId(null), []);
  // One id per press; kept after a network failure so a resend can't
  // queue the same post twice.
  const requestIdRef = useRef(newRequestId());
  const loadId = useRef(0);

  const load = useCallback(async (quiet = false) => {
    const id = ++loadId.current;
    if (!quiet) setState("loading");
    const [queue, images] = await Promise.all([
      contentAutomationService.getStudio(),
      contentAutomationService.getImages(),
    ]);
    if (id !== loadId.current) return;
    if (images.data) setStatus(images.data);
    if (queue.error || !queue.data) {
      setState("error");
      setError(
        queue.status === 404
          ? "Image studio isn't available on the server yet."
          : queue.error || "Could not load the studio queue.",
      );
      return;
    }
    setList(queue.data);
    setError(null);
    setState("idle");
  }, []);

  useEffect(() => {
    void load();
    void contentAutomationService.estimateImage("").then((result) => {
      if (result.data) setEstimate(result.data.usd);
    });
  }, [load]);

  const anyActive = Boolean(list?.jobs.some((job) => job.active));
  useEffect(() => {
    const timer = window.setInterval(
      () => {
        if (document.visibilityState === "visible") void load(true);
      },
      anyActive ? FAST_REFRESH_MS : SLOW_REFRESH_MS,
    );
    return () => window.clearInterval(timer);
  }, [load, anyActive]);

  const loadBlogs = useCallback(async () => {
    if (blogs) return;
    setBlogsError(null);
    try {
      const response = (await blogService.getAllBlogs("all")) as {
        data?: unknown;
        error?: string;
      };
      if (response?.error) throw new Error(response.error);
      setBlogs(normalizeStudioBlogs(response?.data));
    } catch (loadError) {
      setBlogsError(
        loadError instanceof Error ? loadError.message : "Couldn't load blogs",
      );
    }
  }, [blogs]);

  const blogOptions: LiquidComboboxOption[] = useMemo(() => {
    const words = blogText.toLowerCase().split(/\s+/).filter(Boolean);
    return (blogs || [])
      .filter((blog) =>
        words.every((word) => blog.title.toLowerCase().includes(word)),
      )
      .slice(0, 50)
      .map((blog) => ({
        value: blog.id,
        label: blog.title,
        hint: blog.status === "draft" ? "Draft" : undefined,
      }));
  }, [blogs, blogText]);

  const budget = status?.budget || null;
  const notReady = status ? !status.ready : false;
  const outOfToday = budget ? budget.usedToday >= budget.dailyLimit : false;

  const startGenerate = () => {
    const errors = validateStudioForm(
      source === "topic"
        ? { ...form, blogId: "" }
        : { ...form, topic: "", blogId: form.blogId },
    );
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    setPending({ type: "generate" });
  };

  const showError = (code: string | undefined, message: string | undefined) =>
    showToast(
      (code && (STUDIO_ERRORS[code] || ACTION_ERRORS[code])) ||
        message ||
        "That didn't work.",
      "error",
    );

  const generate = async () => {
    setSending(true);
    const result = await contentAutomationService.generateStudio({
      requestId: requestIdRef.current,
      ...(source === "topic" ? { topic: form.topic } : { blogId: form.blogId }),
      note: form.note,
    });
    setSending(false);
    if (result.error || !result.data) {
      // A reply from the server is final: the next press is a new request.
      if (result.status) requestIdRef.current = newRequestId();
      if (result.code === "INVALID_REQUEST" && result.details)
        setFieldErrors(result.details as Record<string, string>);
      showError(result.code, result.error);
      void load(true);
      return;
    }
    requestIdRef.current = newRequestId();
    watchStudioJob(
      result.data.job,
      source === "topic"
        ? form.topic
        : blogs?.find((blog) => blog.id === form.blogId)?.title || blogText,
    );
    showToast(
      result.data.created
        ? "Queued. Claude writes the concept, then GPT Image makes the photo. It lands in Social Posts for approval."
        : "That post was already queued.",
      "success",
    );
    setForm(emptyForm);
    setBlogText("");
    void load(true);
    window.setTimeout(() => void load(true), 4000);
  };

  const studioLabel = (job: StudioJob) =>
    job.concept?.headline || job.studioTopic || job.blogTitle || "Picture";

  const requeue = async (job: StudioJob, mode: RequeueMode) => {
    setBusy(job.key);
    const result = await contentAutomationService.requeueStudio(
      job.key,
      mode,
      newRequestId(),
    );
    setBusy(null);
    if (result.error || !result.data) {
      showError(result.code, result.error);
      void load(true);
      return;
    }
    watchStudioJob(result.data.job || job, studioLabel(job));
    showToast(
      mode === "same_concept"
        ? "Queued again with the same concept: GPT Image makes a new photo."
        : "Queued again: Claude writes a new concept, then GPT Image makes the photo.",
      "success",
    );
    void load(true);
    window.setTimeout(() => void load(true), 4000);
  };

  const action = async (job: StudioJob, name: JobActionName) => {
    setBusy(job.key);
    const result = await contentAutomationService.jobAction(
      job.key,
      name,
      job.status,
    );
    setBusy(null);
    if (result.error) {
      showError(result.code, result.error);
    } else {
      if (name !== "skip") watchStudioJob(job, studioLabel(job));
      showToast(
        name === "skip"
          ? "Cancelled. Nothing more is made for this post."
          : name === "retry"
            ? "Queued again. A photo already paid for is reused."
            : "Started.",
        "success",
      );
    }
    void load(true);
  };

  const confirmText = () => {
    const cost =
      estimate === null ? "a few cents" : `about ${usd(estimate, 3)}`;
    const left = budget
      ? ` ${usd(budget.remainingUsd)} of the budget left; ${budget.usedToday} of ${budget.dailyLimit} pictures used today.`
      : "";
    if (pending?.type === "requeue")
      return pending.mode === "same_concept"
        ? `GPT Image makes a new photo from the same concept (headline, scene and caption stay). One paid picture, ${cost}.${left}`
        : `Claude writes a new concept for the same topic, then GPT Image makes a new photo. One paid picture, ${cost}.${left}`;
    if (pending?.type === "cancel")
      return "The post is taken out of the queue. Nothing more is made for it. You can requeue it later.";
    return `Claude writes the concept, GPT Image makes the photo from that same scene, and the Aquakart logo goes on top. One paid picture, ${cost}.${left} The post waits in Social Posts for approval.`;
  };

  const confirmPending = () => {
    const next = pending;
    setPending(null);
    if (!next) return;
    if (next.type === "generate") void generate();
    else if (next.type === "cancel") void action(next.job, "skip");
    else void requeue(next.job, next.mode);
  };

  return {
    manage,
    list,
    state,
    error,
    status,
    estimate,
    source,
    setSource,
    form,
    setForm,
    blogText,
    setBlogText,
    blogs,
    blogsError,
    loadBlogs,
    blogOptions,
    fieldErrors,
    sending,
    pending,
    setPending,
    busy,
    detailKey,
    setDetailKey,
    reviewId,
    setReviewId,
    reviewHandled,
    budget,
    notReady,
    outOfToday,
    load,
    startGenerate,
    action,
    confirmText,
    confirmPending,
  };
}

export type ImageStudioState = ReturnType<typeof useImageStudio>;
