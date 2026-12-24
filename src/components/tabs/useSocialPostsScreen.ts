import { useCallback, useEffect, useRef, useState } from "react";
import { socialPostsService } from "../../services/socialPostsService";
import {
  ACTIVE_PUBLISH_STATES,
  type SocialPost,
} from "../../utils/socialPosts";

// Social Posts list state: the status filter, server pages, the open review
// drawer and the refresh while something works on the server. Shared by the
// classic tab and the new UI's Social → Posts screen.

// Something is happening on the server: refresh until it settles.
export const isWorking = (post: SocialPost) =>
  (post.publishState !== null &&
    ACTIVE_PUBLISH_STATES.includes(post.publishState)) ||
  post.reel?.render.status === "queued" ||
  post.reel?.render.status === "rendering" ||
  post.publishSchedule?.state === "publishing" ||
  post.status === "publishing" ||
  post.story?.state === "publishing" ||
  post.threads?.state === "publishing";
const POLL_OPEN_MS = 4000;
const POLL_LIST_MS = 10000;

export const SOCIAL_FILTERS = [
  { id: "draft", label: "Waiting for approval" },
  { id: "approved", label: "Approved" },
  { id: "published", label: "Posted" },
  { id: "rejected", label: "Rejected" },
  { id: "", label: "All" },
] as const;

export const SOCIAL_PAGE_LIMIT = 20;

export function useSocialPostsScreen() {
  const [filter, setFilter] = useState<string>("draft");
  const [page, setPage] = useState(1);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<SocialPost | null>(null);
  const requestId = useRef(0);
  const LIMIT = SOCIAL_PAGE_LIMIT;

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    const result = await socialPostsService.list({
      status: filter || undefined,
      page,
      limit: LIMIT,
    });
    if (id !== requestId.current) return;
    setLoading(false);
    if (result.error || !result.data) {
      setError(
        result.status === 403
          ? "You need the social.read permission to see social posts."
          : result.error || "Couldn't load the posts.",
      );
      return;
    }
    setError(null);
    setPosts(result.data.posts);
    setTotal(result.data.total);
  }, [filter, page, LIMIT]);

  useEffect(() => {
    void load();
  }, [load]);

  const changed = (post: SocialPost) => {
    // Ignore a late refresh for a drawer that was closed or switched.
    setOpen((current) =>
      current && current.postId === post.postId ? post : current,
    );
    setPosts((current) =>
      current.map((p) => (p.postId === post.postId ? post : p)),
    );
  };
  const changedRef = useRef(changed);
  changedRef.current = changed;

  // While a video renders or a post publishes: refresh the open post (or
  // the list) until it settles. Paused while the browser tab is hidden.
  const openWorking = open ? isWorking(open) : false;
  const listWorking = posts.some(isWorking);
  const openId = open?.postId || null;
  useEffect(() => {
    if (!openId || !openWorking) return undefined;
    const timer = window.setInterval(async () => {
      if (document.hidden) return;
      const fresh = await socialPostsService.get(openId);
      if (fresh.data) changedRef.current(fresh.data);
    }, POLL_OPEN_MS);
    return () => window.clearInterval(timer);
  }, [openId, openWorking]);
  useEffect(() => {
    if (openId || !listWorking) return undefined;
    const timer = window.setInterval(() => {
      if (!document.hidden) void load();
    }, POLL_LIST_MS);
    return () => window.clearInterval(timer);
  }, [openId, listWorking, load]);

  const pages = Math.max(1, Math.ceil(total / LIMIT));

  const pickFilter = (id: string) => {
    setFilter(id);
    setPage(1);
  };

  const closeDrawer = () => {
    setOpen(null);
    void load();
  };

  return {
    filter,
    pickFilter,
    page,
    setPage,
    pages,
    posts,
    total,
    loading,
    error,
    open,
    setOpen,
    load,
    changed,
    closeDrawer,
  };
}

export type SocialPostsScreenState = ReturnType<typeof useSocialPostsScreen>;
