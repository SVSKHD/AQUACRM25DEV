import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BookOpen,
  FilterX,
  LayoutGrid,
  List,
  Newspaper,
  Plus,
  RefreshCw,
  CheckCheck,
  EyeOff,
  Send,
  Trash2,
  X,
} from "lucide-react";
import BlogFormDialog from "./BlogFormDialog";
import BlogDeleteDialog from "./BlogDeleteDialog";
import BlogCard, { BlogCardSkeleton } from "./BlogCard";
import CatalogEmptyState from "../CatalogEmptyState";
import CatalogSearchField from "../CatalogSearchField";
import CatalogDeleteDialog from "../CatalogDeleteDialog";
import BlogPreviewDialog from "./BlogPreviewDialog";
import {
  type BlogSort,
  type BlogStatusFilter,
} from "../../../../utils/blogList";
import {
  LiquidBadge,
  LiquidButton,
  LiquidCheckbox,
  LiquidDropdown,
  LiquidIconButton,
  LiquidMultiSelect,
} from "../../../ui/liquid";

import {
  SORT_OPTIONS,
  STATUS_OPTIONS,
  useBlogsScreen,
  type BlogsScreenState,
} from "./useBlogsScreen";

/** Editor, preview and delete dialogs (shared with the new UI BlogsScreen). */
export function BlogDialogs({ s }: { s: BlogsScreenState }) {
  const {
    showModal,
    setShowModal,
    handleFormSubmit,
    selectedBlog,
    duplicateSource,
    blogs,
    previewBlog,
    busyIds,
    setPreviewId,
    openEditor,
    openDuplicate,
    toggleStatus,
    setBlogToDelete,
    bulkDeleteOpen,
    selectedBlogs,
    bulkProgress,
    setBulkDeleteOpen,
    runBulk,
    deleteOne,
    selectedPublished,
    blogToDelete,
    deleting,
    confirmDelete,
  } = s;
  return (
    <>
      <BlogFormDialog
        show={showModal}
        onClose={() => setShowModal(false)}
        onSubmit={handleFormSubmit}
        initialData={selectedBlog}
        duplicateOf={duplicateSource}
        existingBlogs={blogs}
      />

      <BlogPreviewDialog
        blog={previewBlog}
        open={Boolean(previewBlog)}
        busy={previewBlog ? busyIds.has(previewBlog._id) : false}
        onClose={() => setPreviewId(null)}
        onEdit={openEditor}
        onDuplicate={openDuplicate}
        onToggleStatus={(blog) => void toggleStatus(blog)}
        onDelete={setBlogToDelete}
      />

      <CatalogDeleteDialog
        open={bulkDeleteOpen}
        title={`Delete ${selectedBlogs.length} blog${selectedBlogs.length === 1 ? "" : "s"}?`}
        widthStorageKey="aquacrm:blog-bulk-delete-width"
        loading={Boolean(bulkProgress)}
        loadingLabel={
          bulkProgress
            ? `Deleting ${bulkProgress.done}/${bulkProgress.total}…`
            : "Deleting…"
        }
        confirmLabel={`Delete ${selectedBlogs.length}`}
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={() =>
          void runBulk("Deleted", selectedBlogs, deleteOne).then(() =>
            setBulkDeleteOpen(false),
          )
        }
        message={
          <div className="space-y-2">
            <p>These blogs will be permanently deleted:</p>
            <ul className="list-disc space-y-0.5 pl-5 text-white/80">
              {selectedBlogs.slice(0, 8).map((blog) => (
                <li key={blog._id} className="break-words">
                  {blog.title}
                </li>
              ))}
            </ul>
            {selectedBlogs.length > 8 && (
              <p>…and {selectedBlogs.length - 8} more.</p>
            )}
            {selectedPublished.length > 0 && (
              <p className="text-amber-300">
                {selectedPublished.length} of them{" "}
                {selectedPublished.length === 1 ? "is" : "are"} live on the
                storefront.
              </p>
            )}
          </div>
        }
      />

      <BlogDeleteDialog
        show={Boolean(blogToDelete)}
        loading={deleting}
        onClose={() => {
          if (!deleting) setBlogToDelete(null);
        }}
        onConfirm={confirmDelete}
        blogTitle={blogToDelete?.title || ""}
      />
    </>
  );
}

const AquaInnerProductBlog = () => {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const s = useBlogsScreen();
  const {
    blogs,
    loading,
    error,
    setPreviewId,
    setBlogToDelete,
    busyIds,
    selectedIds,
    bulkProgress,
    setBulkDeleteOpen,
    query,
    setQuery,
    status,
    setStatus,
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
    selectedBlogs,
    selectedDrafts,
    selectedPublished,
    visibleSelectedCount,
    allVisibleSelected,
    setSelected,
    selectAllVisible,
    deselectAll,
    openEditor,
    updateStatus,
    toggleStatus,
    runBulk,
    statFilters,
    initialLoading,
  } = s;

  return (
    <div className="min-w-0 p-4 sm:p-6">
      <motion.header
        initial={reduceMotion ? false : { opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-neutral-950 dark:text-white">
            <BookOpen
              className="h-6 w-6 shrink-0 text-sky-500"
              aria-hidden="true"
            />
            Product Blogs
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Write, edit and publish product articles and guides. Drafts stay off
            the storefront until you publish them.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <LiquidIconButton
            type="button"
            aria-label="Refresh blogs"
            title="Refresh"
            onClick={() => void fetchBlogs()}
            disabled={loading}
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`}
              aria-hidden="true"
            />
          </LiquidIconButton>
          <LiquidButton
            type="button"
            onClick={() => navigate("/dashboard?tab=content-automation")}
            title="Automated daily drafts: progress, retries and settings"
          >
            <Newspaper className="h-4 w-4" aria-hidden="true" />
            Blog automation
          </LiquidButton>
          <LiquidButton
            type="button"
            variant="primary"
            onClick={() => openEditor(null)}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New blog
          </LiquidButton>
        </div>
      </motion.header>

      <div
        className="mb-4 flex flex-wrap gap-2"
        role="group"
        aria-label="Filter by status"
      >
        {statFilters.map((item) => {
          const active = status === item.value;
          return (
            <LiquidButton
              key={item.value}
              type="button"
              variant={active ? "primary" : "soft"}
              aria-pressed={active}
              onClick={() => setStatus(item.value)}
              className="min-w-0"
            >
              {item.label}
              <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs tabular-nums dark:bg-white/15">
                {item.count}
              </span>
            </LiquidButton>
          );
        })}
        {counts.aiDrafts > 0 && (
          <LiquidBadge className="self-center border-violet-400/40 bg-violet-500/15 text-violet-700 dark:text-violet-200">
            {counts.aiDrafts} AI draft{counts.aiDrafts === 1 ? "" : "s"} to
            review
          </LiquidBadge>
        )}
      </div>

      <div className="mb-3 grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto] lg:items-end">
        <CatalogSearchField
          value={query}
          onChange={setQuery}
          placeholder="Title, keyword, tag, product…"
          className="sm:col-span-2 lg:col-span-1"
        />
        <LiquidDropdown
          label="Status"
          value={status}
          options={STATUS_OPTIONS}
          onChange={(value) => setStatus(value as BlogStatusFilter)}
          wrapperClassName="min-w-0"
        />
        <LiquidMultiSelect
          label="Categories"
          values={selectedCategories}
          options={categoryOptions}
          onChange={(values) =>
            setExcludedCategories(
              categoryOptions
                .map((option) => option.value)
                .filter((value) => !values.includes(value)),
            )
          }
          placeholder="No categories"
          allLabel="All categories"
          searchPlaceholder="Search categories…"
          disabled={categoryOptions.length === 0}
          wrapperClassName="min-w-0"
        />
        <LiquidDropdown
          label="Sort"
          value={sort}
          options={SORT_OPTIONS}
          onChange={(value) => setSort(value as BlogSort)}
          wrapperClassName="min-w-0"
        />
        <div className="flex gap-2" role="group" aria-label="Layout">
          <LiquidIconButton
            type="button"
            aria-label="Grid view"
            aria-pressed={view === "grid"}
            onClick={() => setView("grid")}
            className={view === "grid" ? "ring-2 ring-sky-400/60" : ""}
          >
            <LayoutGrid className="h-4 w-4" aria-hidden="true" />
          </LiquidIconButton>
          <LiquidIconButton
            type="button"
            aria-label="List view"
            aria-pressed={view === "list"}
            onClick={() => setView("list")}
            className={view === "list" ? "ring-2 ring-sky-400/60" : ""}
          >
            <List className="h-4 w-4" aria-hidden="true" />
          </LiquidIconButton>
        </div>
      </div>

      <div className="mb-3 flex min-h-[2.75rem] flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          {visibleBlogs.length > 0 && (
            <LiquidCheckbox
              label={allVisibleSelected ? "Deselect all" : "Select all"}
              checked={allVisibleSelected}
              indeterminate={visibleSelectedCount > 0 && !allVisibleSelected}
              disabled={Boolean(bulkProgress)}
              onChange={() =>
                allVisibleSelected ? deselectAll() : selectAllVisible()
              }
            />
          )}
          <p
            className="text-sm font-semibold text-neutral-500 dark:text-white/55"
            aria-live="polite"
          >
            {initialLoading
              ? "Loading blogs…"
              : `Showing ${visibleBlogs.length} of ${blogs.length} blog${blogs.length === 1 ? "" : "s"}`}
          </p>
        </div>
        {filtersActive && (
          <LiquidButton type="button" variant="ghost" onClick={clearFilters}>
            <FilterX className="h-4 w-4" aria-hidden="true" />
            Clear filters
          </LiquidButton>
        )}
      </div>

      <AnimatePresence>
        {(selectedBlogs.length > 0 || bulkProgress) && (
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            role="region"
            aria-label="Bulk actions"
            className="sticky top-2 z-30 mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-sky-400/30 bg-slate-950/90 p-3 text-white shadow-xl backdrop-blur-xl"
          >
            <p className="mr-auto text-sm font-bold" aria-live="polite">
              {bulkProgress
                ? `${bulkProgress.label}… ${bulkProgress.done}/${bulkProgress.total}`
                : `${selectedBlogs.length} selected`}
            </p>
            {bulkProgress ? (
              <div
                className="h-2 w-40 overflow-hidden rounded-full bg-white/10"
                aria-hidden="true"
              >
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-cyan-400 transition-all"
                  style={{
                    width: `${(bulkProgress.done / bulkProgress.total) * 100}%`,
                  }}
                />
              </div>
            ) : (
              <>
                {!allVisibleSelected && (
                  <LiquidButton
                    type="button"
                    variant="ghost"
                    onClick={selectAllVisible}
                  >
                    <CheckCheck className="h-4 w-4" aria-hidden="true" />
                    Select all {visibleBlogs.length}
                  </LiquidButton>
                )}
                <LiquidButton
                  type="button"
                  variant="ghost"
                  onClick={deselectAll}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  Deselect all
                </LiquidButton>
                <LiquidButton
                  type="button"
                  variant="soft"
                  disabled={selectedDrafts.length === 0}
                  onClick={() =>
                    void runBulk("Published", selectedDrafts, (blog) =>
                      updateStatus(blog, "published"),
                    )
                  }
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Publish
                  {selectedDrafts.length ? ` ${selectedDrafts.length}` : ""}
                </LiquidButton>
                <LiquidButton
                  type="button"
                  variant="soft"
                  disabled={selectedPublished.length === 0}
                  onClick={() =>
                    void runBulk("Moved to drafts", selectedPublished, (blog) =>
                      updateStatus(blog, "draft"),
                    )
                  }
                >
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                  To drafts
                  {selectedPublished.length
                    ? ` ${selectedPublished.length}`
                    : ""}
                </LiquidButton>
                <LiquidButton
                  type="button"
                  variant="danger"
                  onClick={() => setBulkDeleteOpen(true)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete {selectedBlogs.length}
                </LiquidButton>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-600 dark:text-rose-300"
        >
          <span className="min-w-0 flex-1 break-words">{error}</span>
          <LiquidButton
            type="button"
            variant="soft"
            onClick={() => void fetchBlogs()}
            disabled={loading}
          >
            Retry
          </LiquidButton>
        </div>
      )}

      <div
        className={
          view === "grid"
            ? "grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3"
            : "grid grid-cols-1 gap-4"
        }
      >
        {initialLoading ? (
          Array.from({ length: 6 }, (_, index) => (
            <BlogCardSkeleton key={index} layout={view} />
          ))
        ) : (
          <AnimatePresence mode="popLayout" initial={false}>
            {visibleBlogs.map((blog, index) => (
              <BlogCard
                key={blog._id}
                blog={blog}
                layout={view}
                index={index}
                busy={busyIds.has(blog._id)}
                selected={selectedIds.has(blog._id)}
                onSelectedChange={bulkProgress ? undefined : setSelected}
                onPreview={(item) => setPreviewId(item._id)}
                onEdit={openEditor}
                onDelete={setBlogToDelete}
                onToggleStatus={(item) => void toggleStatus(item)}
              />
            ))}
          </AnimatePresence>
        )}
      </div>

      {!initialLoading &&
        !error &&
        visibleBlogs.length === 0 &&
        (blogs.length === 0 ? (
          <CatalogEmptyState
            icon={BookOpen}
            title="No blogs yet"
            description="Write your first article, or start from a topic with Create with AI."
            action={
              <LiquidButton
                type="button"
                variant="primary"
                onClick={() => openEditor(null)}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                New blog
              </LiquidButton>
            }
          />
        ) : (
          <CatalogEmptyState
            icon={BookOpen}
            title="No blogs match these filters"
            action={
              <LiquidButton type="button" variant="soft" onClick={clearFilters}>
                <FilterX className="h-4 w-4" aria-hidden="true" />
                Clear filters
              </LiquidButton>
            }
          />
        ))}

      <BlogDialogs s={s} />
    </div>
  );
};

export default AquaInnerProductBlog;
