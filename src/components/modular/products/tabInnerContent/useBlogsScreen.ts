import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { blogService } from "../../../../services/apiService";
import { useToast } from "../../../Toast";
import { hasBlogPrefill } from "../../../../utils/blogPrefill";
import { extractArrayPayload } from "../../../../utils/apiPayload";
import {
  blogCategoryOptions,
  blogCounts,
  blogStatus,
  filterAndSortBlogs,
  referenceId,
  type BlogSort,
  type BlogStatusFilter,
  type CrmBlog,
} from "../../../../utils/blogList";
import type { BlogCardLayout } from "./BlogCard";

// Blogs list state, loading, status changes, bulk actions and saves, shared by
// the classic ProductInnerBlog and the new UI BlogsScreen (moved unchanged).

const VIEW_STORAGE_KEY = "aquacrm:blogs-view";

export const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "published", label: "Published" },
  { value: "draft", label: "Drafts" },
];

export const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "title-asc", label: "Title A–Z" },
  { value: "title-desc", label: "Title Z–A" },
];

const readStoredView = (): BlogCardLayout => {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === "list" ? "list" : "grid";
  } catch {
    return "grid";
  }
};

type ApiResult = { data?: unknown; error?: string; errors?: unknown };

const describeError = (response: ApiResult, fallback: string) => {
  const details = Array.isArray(response.errors)
    ? response.errors
        .map((item: { field?: string; message?: string }) =>
          [item?.field, item?.message].filter(Boolean).join(": "),
        )
        .filter(Boolean)
    : [];
  return [response.error, ...details].filter(Boolean).join(" • ") || fallback;
};

// The API populates references; send ids back like the editor does.
const toUpdatePayload = (blog: CrmBlog, overrides: Partial<CrmBlog>) => ({
  ...blog,
  category: referenceId(blog.category) || null,
  subCategory: referenceId(blog.subCategory) || null,
  product: referenceId(blog.product) || null,
  ...overrides,
});

export function useBlogsScreen() {
  const { showToast } = useToast();
  const location = useLocation();
  const [blogs, setBlogs] = useState<CrmBlog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [selectedBlog, setSelectedBlog] = useState<CrmBlog | null>(null);
  const [duplicateSource, setDuplicateSource] = useState<CrmBlog | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [blogToDelete, setBlogToDelete] = useState<CrmBlog | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkProgress, setBulkProgress] = useState<{
    label: string;
    done: number;
    total: number;
  } | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<BlogStatusFilter>("all");
  const [excludedCategories, setExcludedCategories] = useState<string[]>([]);
  const [sort, setSort] = useState<BlogSort>("newest");
  const [view, setView] = useState<BlogCardLayout>(readStoredView);

  const fetchBlogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      // "all" includes drafts (staff-only); the storefront default hides them.
      const response = (await blogService.getAllBlogs("all")) as ApiResult;
      if (response?.error) throw new Error(response.error);
      const body = response?.data as { blogs?: unknown } | undefined;
      setBlogs(
        Array.isArray(body?.blogs)
          ? (body.blogs as CrmBlog[])
          : extractArrayPayload<CrmBlog>(body),
      );
    } catch (fetchError) {
      console.error("Failed to fetch blogs:", fetchError);
      setError(
        fetchError instanceof Error
          ? fetchError.message
          : "Failed to fetch blogs",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchBlogs();
  }, [fetchBlogs]);

  useEffect(() => {
    if (!hasBlogPrefill()) return;
    setSelectedBlog(null);
    setShowModal(true);
  }, [location.search, location.hash]);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, view);
    } catch {
      // Storage can be unavailable (private mode); the view just won't persist.
    }
  }, [view]);

  const counts = useMemo(() => blogCounts(blogs), [blogs]);
  const categoryOptions = useMemo(() => blogCategoryOptions(blogs), [blogs]);
  const visibleBlogs = useMemo(
    () =>
      filterAndSortBlogs(blogs, { query, status, excludedCategories, sort }),
    [blogs, query, status, excludedCategories, sort],
  );
  const selectedCategories = categoryOptions
    .map((option) => option.value)
    .filter((value) => !excludedCategories.includes(value));
  const filtersActive =
    Boolean(query.trim()) || status !== "all" || excludedCategories.length > 0;

  const clearFilters = () => {
    setQuery("");
    setStatus("all");
    setExcludedCategories([]);
  };

  const setBusy = (id: string, busy: boolean) =>
    setBusyIds((current) => {
      const next = new Set(current);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });

  const previewBlog = previewId
    ? blogs.find((blog) => blog._id === previewId) || null
    : null;
  const selectedBlogs = blogs.filter((blog) => selectedIds.has(blog._id));
  const selectedDrafts = selectedBlogs.filter(
    (blog) => blogStatus(blog) === "draft",
  );
  const selectedPublished = selectedBlogs.filter(
    (blog) => blogStatus(blog) === "published",
  );
  const visibleSelectedCount = visibleBlogs.filter((blog) =>
    selectedIds.has(blog._id),
  ).length;
  const allVisibleSelected =
    visibleBlogs.length > 0 && visibleSelectedCount === visibleBlogs.length;

  const setSelected = (blog: CrmBlog, selected: boolean) =>
    setSelectedIds((current) => {
      const next = new Set(current);
      if (selected) next.add(blog._id);
      else next.delete(blog._id);
      return next;
    });

  const selectAllVisible = () =>
    setSelectedIds(
      (current) =>
        new Set([...current, ...visibleBlogs.map((blog) => blog._id)]),
    );
  const deselectAll = () => setSelectedIds(new Set());

  const openEditor = (blog: CrmBlog | null) => {
    setPreviewId(null);
    setDuplicateSource(null);
    setSelectedBlog(blog);
    setShowModal(true);
  };

  const openDuplicate = (blog: CrmBlog) => {
    setPreviewId(null);
    setSelectedBlog(null);
    setDuplicateSource(blog);
    setShowModal(true);
  };

  /** Saves a new status; resolves to an error message or "". */
  const updateStatus = async (
    blog: CrmBlog,
    nextStatus: "draft" | "published",
  ) => {
    setBusy(blog._id, true);
    try {
      const response = (await blogService.updateBlog(
        blog._id,
        toUpdatePayload(blog, { status: nextStatus }),
      )) as ApiResult;
      if (response?.error)
        return describeError(response, "Failed to update blog");
      const saved = (response.data as { data?: CrmBlog } | undefined)?.data;
      setBlogs((current) =>
        current.map((item) =>
          item._id === blog._id
            ? saved?._id
              ? saved
              : { ...item, status: nextStatus }
            : item,
        ),
      );
      return "";
    } catch (updateError) {
      return updateError instanceof Error
        ? updateError.message
        : "Failed to update blog";
    } finally {
      setBusy(blog._id, false);
    }
  };

  /** Deletes a blog; resolves to an error message or "". */
  const deleteOne = async (blog: CrmBlog) => {
    setBusy(blog._id, true);
    try {
      const result = (await blogService.deleteBlog(blog._id)) as ApiResult;
      if (result?.error) return describeError(result, "Failed to delete blog");
      setBlogs((previous) => previous.filter((item) => item._id !== blog._id));
      setPreviewId((current) => (current === blog._id ? null : current));
      return "";
    } catch (deleteError) {
      return deleteError instanceof Error
        ? deleteError.message
        : "Failed to delete blog";
    } finally {
      setBusy(blog._id, false);
    }
  };

  const toggleStatus = async (blog: CrmBlog) => {
    if (busyIds.has(blog._id) || bulkProgress) return;
    const nextStatus = blogStatus(blog) === "draft" ? "published" : "draft";
    const failure = await updateStatus(blog, nextStatus);
    if (failure) showToast(failure, "error");
    else
      showToast(
        nextStatus === "published" ? "Blog published" : "Blog moved to drafts",
        "success",
      );
  };

  const confirmDelete = async () => {
    if (!blogToDelete || deleting) return;
    setDeleting(true);
    const failure = await deleteOne(blogToDelete);
    setDeleting(false);
    if (failure) {
      showToast(failure, "error");
      return;
    }
    setSelected(blogToDelete, false);
    showToast("Blog deleted", "success");
    setBlogToDelete(null);
  };

  // Runs one request at a time; failed blogs stay selected so they can be retried.
  const runBulk = async (
    label: string,
    targets: CrmBlog[],
    operation: (blog: CrmBlog) => Promise<string>,
  ) => {
    if (bulkProgress || targets.length === 0) return;
    const failures: Array<{ blog: CrmBlog; message: string }> = [];
    setBulkProgress({ label, done: 0, total: targets.length });
    for (const [index, blog] of targets.entries()) {
      const message = await operation(blog);
      if (message) failures.push({ blog, message });
      setBulkProgress({ label, done: index + 1, total: targets.length });
    }
    setBulkProgress(null);
    setSelectedIds(new Set(failures.map((failure) => failure.blog._id)));
    const succeeded = targets.length - failures.length;
    if (failures.length === 0) {
      showToast(
        `${label}: ${succeeded} blog${succeeded === 1 ? "" : "s"}`,
        "success",
      );
    } else {
      const first = failures[0];
      showToast(
        `${label}: ${succeeded} of ${targets.length} done. “${first.blog.title}” failed: ${first.message}${
          failures.length > 1
            ? ` (+${failures.length - 1} more, still selected)`
            : ""
        }`,
        "error",
      );
    }
  };

  const handleFormSubmit = async (data: Record<string, unknown>) => {
    const response = (
      selectedBlog
        ? await blogService.updateBlog(selectedBlog._id, data)
        : await blogService.addBlog(data)
    ) as ApiResult;

    // The editor shows this message in its own error banner.
    if (response.error)
      throw new Error(describeError(response, "Failed to save blog"));

    showToast(
      selectedBlog
        ? "Blog updated"
        : duplicateSource
          ? "Copy created"
          : "Blog created",
      "success",
    );
    setShowModal(false);
    await fetchBlogs();
  };

  const statFilters: Array<{
    value: BlogStatusFilter;
    label: string;
    count: number;
  }> = [
    { value: "all", label: "All", count: counts.total },
    { value: "published", label: "Published", count: counts.published },
    { value: "draft", label: "Drafts", count: counts.drafts },
  ];

  const initialLoading = loading && blogs.length === 0 && !error;

  return {
    blogs,
    setBlogs,
    loading,
    error,
    showModal,
    setShowModal,
    selectedBlog,
    duplicateSource,
    previewId,
    setPreviewId,
    blogToDelete,
    setBlogToDelete,
    deleting,
    busyIds,
    selectedIds,
    setSelectedIds,
    bulkProgress,
    bulkDeleteOpen,
    setBulkDeleteOpen,
    query,
    setQuery,
    status,
    setStatus,
    excludedCategories,
    setExcludedCategories,
    sort,
    setSort,
    view,
    setView,
    fetchBlogs,
    counts,
    categoryOptions,
    visibleBlogs,
    selectedCategories,
    filtersActive,
    clearFilters,
    previewBlog,
    selectedBlogs,
    selectedDrafts,
    selectedPublished,
    visibleSelectedCount,
    allVisibleSelected,
    setSelected,
    selectAllVisible,
    deselectAll,
    openEditor,
    openDuplicate,
    updateStatus,
    deleteOne,
    toggleStatus,
    confirmDelete,
    runBulk,
    handleFormSubmit,
    statFilters,
    initialLoading,
  };
}

export type BlogsScreenState = ReturnType<typeof useBlogsScreen>;
