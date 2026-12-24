import { useEffect, useRef } from "react";
import { useDeferredList } from "../../hooks/useDeferredList";
import useCardMotion from "../../components/ui/useCardMotion";
import { useNavigate } from "react-router-dom";
import {
  Bot,
  BookOpen,
  CheckCheck,
  ChevronDown,
  Edit2,
  Eye,
  EyeOff,
  FilterX,
  LayoutGrid,
  List,
  Newspaper,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import { BlogDialogs } from "../../components/modular/products/tabInnerContent/ProductInnerBlog";
import {
  SORT_OPTIONS,
  STATUS_OPTIONS,
  useBlogsScreen,
} from "../../components/modular/products/tabInnerContent/useBlogsScreen";
import {
  blogCoverUrl,
  blogExcerpt,
  blogStatus,
  referenceTitle,
  type BlogSort,
  type BlogStatusFilter,
  type CrmBlog,
} from "../../utils/blogList";
import { ZoomButton, ZoomThumb } from "../ImageLightbox";
import { useImageLightbox } from "../useImageLightbox";
import "../billing/invoicesScreen.css";
import "../catalog/catalogScreens.css";
import "./contentScreens.css";
import { inr } from "../../utils/intlCache";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const formatDate = (value?: string) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

function StatusChips({ blog }: { blog: CrmBlog }) {
  const draft = blogStatus(blog) === "draft";
  return (
    <>
      <span className={`ni-chip ${draft ? "is-warn" : "is-good"}`}>
        {draft ? "Draft" : "Published"}
      </span>
      {blog.generatedBy === "ai" && (
        <span className="ni-chip is-info">
          <Bot aria-hidden="true" /> AI
        </span>
      )}
    </>
  );
}

function BlogThumb({ blog, large }: { blog: CrmBlog; large?: boolean }) {
  const url = blogCoverUrl(blog);
  return (
    <span className={`ncat-thumb${large ? " is-large" : ""}`}>
      {url ? (
        <img src={url} alt="" loading="lazy" decoding="async" />
      ) : (
        <BookOpen aria-hidden="true" />
      )}
    </span>
  );
}

/**
 * Content → Blogs in the new UI. Loading, filters, status changes, bulk
 * actions, saves and every dialog come from useBlogsScreen / BlogDialogs
 * (shared with the classic ProductInnerBlog).
 */
export default function BlogsScreen() {
  const navigate = useNavigate();
  const s = useBlogsScreen();
  const {
    blogs,
    loading,
    error,
    busyIds,
    selectedIds,
    setSelectedIds,
    bulkProgress,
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
    setPreviewId,
    setBlogToDelete,
    updateStatus,
    toggleStatus,
    runBulk,
    initialLoading,
  } = s;
  // Cards render at background priority (slices between frames).
  const { shown: shownBlogs, catchingUp: blogsCatchingUp } =
    useDeferredList(visibleBlogs);
  const searchRef = useRef<HTMLInputElement>(null);
  // Cards settle in, and glide when search or filters change (useCardMotion).
  const gridRef = useRef<HTMLUListElement>(null);
  useCardMotion(gridRef);

  // "/" focuses search and "N" starts a new blog (not while typing, with
  // modifiers, or while a dialog is open).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.defaultPrevented ||
        isTyping(event.target) ||
        document.querySelector('[aria-modal="true"], [role="dialog"]')
      )
        return;
      if (event.key === "/") {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        openEditor(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openEditor]);

  // One category or all; the classic screen can exclude several.
  const allCategoryValues = categoryOptions.map((option) => option.value);
  const remaining = allCategoryValues.filter(
    (value) => !excludedCategories.includes(value),
  );
  const categoryPick =
    excludedCategories.length === 0
      ? ""
      : remaining.length === 1
        ? remaining[0]
        : "__mixed";

  const filterPill = (
    label: string,
    value: string,
    active: boolean,
    options: { value: string; label: string }[],
    onChange: (value: string) => void,
    disabled = false,
  ) => (
    <label className={`ni-filter${active ? " is-active" : ""}`}>
      <span className="ni-filter-label">{label}:</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" />
    </label>
  );

  const stats: {
    label: string;
    value: number;
    tone?: string;
    filter?: BlogStatusFilter;
  }[] = [
    { label: "Total", value: counts.total },
    {
      label: "Published",
      value: counts.published,
      tone: "is-good",
      filter: "published",
    },
    { label: "Drafts", value: counts.drafts, filter: "draft" },
    {
      label: "AI drafts to review",
      value: counts.aiDrafts,
      tone: counts.aiDrafts > 0 ? "is-warn" : undefined,
    },
  ];

  const busyBulk = Boolean(bulkProgress);
  const draftOf = (blog: CrmBlog) => blogStatus(blog) === "draft";

  const actions: AquaTableAction<CrmBlog>[] = [
    {
      label: "Preview",
      icon: <Eye aria-hidden="true" />,
      onClick: (blog) => setPreviewId(blog._id),
    },
    {
      label: "Edit",
      icon: <Edit2 aria-hidden="true" />,
      onClick: (blog) => openEditor(blog),
    },
    {
      label: "Publish",
      icon: <Send aria-hidden="true" />,
      onClick: (blog) => void toggleStatus(blog),
      hidden: (blog) => !draftOf(blog),
    },
    {
      label: "To drafts",
      icon: <EyeOff aria-hidden="true" />,
      onClick: (blog) => void toggleStatus(blog),
      hidden: draftOf,
    },
    {
      label: "Delete",
      icon: <Trash2 aria-hidden="true" />,
      onClick: (blog) => setBlogToDelete(blog),
      tone: "danger",
    },
  ];

  const renderRowActions = (blog: CrmBlog) => {
    const busy = busyIds.has(blog._id);
    return (
      <div
        className="ni-row-actions"
        role="group"
        aria-label={`Actions for ${blog.title}`}
      >
        {actions
          .filter((action) => !action.hidden?.(blog))
          .map((action) => (
            <button
              key={action.label}
              type="button"
              className={`ni-row-action${action.tone === "danger" ? " is-danger" : ""}`}
              aria-label={`${action.label} ${blog.title}`}
              disabled={
                busy &&
                ["Publish", "To drafts", "Delete"].includes(action.label)
              }
              onClick={(event) => {
                event.stopPropagation();
                action.onClick(blog);
              }}
            >
              {action.icon}
              {action.label}
            </button>
          ))}
      </div>
    );
  };

  const { show: showImages, lightbox } = useImageLightbox();

  const columns: AquaTableColumn<CrmBlog>[] = [
    {
      key: "title",
      header: "Blog",
      wrap: true,
      headerClassName: "min-w-[18rem]",
      render: (blog) => (
        <span className="ncat-product">
          <ZoomThumb
            images={[blogCoverUrl(blog) || ""]}
            title={blog.title || "Blog"}
            onOpen={showImages}
            fallback={<BookOpen aria-hidden="true" />}
          />
          <span className="ni-cell-stack">
            <strong>{blog.title || "Untitled blog"}</strong>
            <span className="ni-muted ncon-excerpt">
              {blogExcerpt(blog, 140)}
            </span>
          </span>
        </span>
      ),
      sortValue: (blog) => (blog.title || "").toLowerCase(),
    },
    {
      key: "category",
      header: "Category",
      render: (blog) =>
        referenceTitle(blog.category) || (
          <span className="ni-muted">Uncategorized</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      render: (blog) => (
        <span className="ncon-chips">
          <StatusChips blog={blog} />
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "Created",
      render: (blog) => formatDate(blog.createdAt) || "—",
      sortValue: (blog) => blog.createdAt || "",
    },
    {
      key: "tags",
      header: "Tags",
      wrap: true,
      render: (blog) =>
        Array.isArray(blog.tags) && blog.tags.length ? (
          <span className="ncon-chips">
            {blog.tags.slice(0, 4).map((tag) => (
              <span key={tag} className="ni-chip">
                {tag}
              </span>
            ))}
            {blog.tags.length > 4 && (
              <span className="ni-muted">+{blog.tags.length - 4}</span>
            )}
          </span>
        ) : (
          <span className="ni-muted">—</span>
        ),
    },
  ];

  return (
    <section className="ni" aria-labelledby="ncon-blogs-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="ncon-blogs-title" className="ni-title">
            Blogs
          </h1>
          <p className="ni-lede">
            Product articles and guides. Drafts stay off the storefront until
            you publish them.
          </p>
        </div>
        <div className="ni-head-actions">
          <button
            type="button"
            className="nui-pill-btn"
            onClick={() => navigate("/app/content/slots")}
            title="Automated daily drafts: progress, retries and settings"
          >
            <Newspaper aria-hidden="true" /> Blog automation
          </button>
          <button
            type="button"
            className="nui-pill-btn is-primary"
            onClick={() => openEditor(null)}
          >
            <Plus aria-hidden="true" /> New blog <kbd>N</kbd>
          </button>
        </div>
      </header>

      {error && (
        <div className="ncat-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="nui-pill-btn"
            onClick={() => void fetchBlogs()}
            disabled={loading}
          >
            Retry
          </button>
        </div>
      )}

      <ul className="ni-stats is-4" aria-label="Blog summary">
        {stats.map((stat) => {
          const content = (
            <>
              <p className="ni-stat-label">{stat.label}</p>
              <p className={`ni-stat-value ${stat.tone || ""}`}>
                {initialLoading ? "—" : inr(stat.value)}
              </p>
            </>
          );
          return (
            <li key={stat.label} className="ni-stat">
              {stat.filter ? (
                // Same toggle as the classic "Published" / "Drafts" buttons.
                <button
                  type="button"
                  className="ncat-stat-btn"
                  aria-pressed={status === stat.filter}
                  onClick={() =>
                    setStatus(status === stat.filter ? "all" : stat.filter!)
                  }
                >
                  {content}
                </button>
              ) : (
                content
              )}
            </li>
          );
        })}
      </ul>

      <div className="ni-filterbar" role="group" aria-label="Find blogs">
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Title, keyword, tag, product…"
            aria-label="Search blogs"
            aria-keyshortcuts="/"
          />
          {!query && <kbd aria-hidden="true">/</kbd>}
        </label>
        <div className="ni-filters">
          {filterPill(
            "Status",
            status,
            status !== "all",
            STATUS_OPTIONS,
            (value) => setStatus(value as BlogStatusFilter),
          )}
          {filterPill(
            "Category",
            categoryPick,
            categoryPick !== "",
            [
              { value: "", label: "All categories" },
              ...(categoryPick === "__mixed"
                ? [{ value: "__mixed", label: "Several" }]
                : []),
              ...categoryOptions,
            ],
            (value) =>
              setExcludedCategories(
                value
                  ? allCategoryValues.filter((other) => other !== value)
                  : [],
              ),
            categoryOptions.length === 0,
          )}
          {filterPill("Sort", sort, false, SORT_OPTIONS, (value) =>
            setSort(value as BlogSort),
          )}
          <div className="nui-segmented" role="group" aria-label="Blog view">
            {(
              [
                { value: "grid", label: "Cards", icon: LayoutGrid },
                { value: "list", label: "Table", icon: List },
              ] as const
            ).map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                onClick={() => setView(value)}
              >
                <Icon aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="ni-icon-btn"
            onClick={() => void fetchBlogs()}
            disabled={loading}
            aria-label="Refresh blogs"
            title="Refresh blogs"
          >
            <RefreshCw
              aria-hidden="true"
              className={loading ? "ni-spin" : undefined}
            />
          </button>
        </div>
      </div>

      <div className="ncat-result" aria-live="polite">
        {visibleBlogs.length > 0 && (
          <label className="ncon-selectall">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              ref={(input) => {
                if (input)
                  input.indeterminate =
                    visibleSelectedCount > 0 && !allVisibleSelected;
              }}
              disabled={busyBulk}
              onChange={() =>
                allVisibleSelected ? deselectAll() : selectAllVisible()
              }
            />
            {allVisibleSelected ? "Deselect all" : "Select all"}
          </label>
        )}
        <span>
          {initialLoading
            ? "Loading blogs…"
            : `Showing ${visibleBlogs.length} of ${blogs.length} blog${blogs.length === 1 ? "" : "s"}`}
        </span>
        {filtersActive && (
          <button
            type="button"
            className="ni-row-action"
            onClick={clearFilters}
          >
            <FilterX aria-hidden="true" /> Clear filters
          </button>
        )}
      </div>

      {(selectedBlogs.length > 0 || bulkProgress) && (
        <div className="ncon-bulk" role="region" aria-label="Bulk actions">
          <p aria-live="polite">
            {bulkProgress
              ? `${bulkProgress.label}… ${bulkProgress.done}/${bulkProgress.total}`
              : `${selectedBlogs.length} selected`}
          </p>
          {bulkProgress ? (
            <progress
              className="ncon-progress"
              value={bulkProgress.done}
              max={bulkProgress.total}
              aria-label={bulkProgress.label}
            />
          ) : (
            <div className="ncon-bulk-actions">
              {!allVisibleSelected && (
                <button
                  type="button"
                  className="nui-pill-btn"
                  onClick={selectAllVisible}
                >
                  <CheckCheck aria-hidden="true" /> Select all{" "}
                  {visibleBlogs.length}
                </button>
              )}
              <button
                type="button"
                className="nui-pill-btn"
                onClick={deselectAll}
              >
                <X aria-hidden="true" /> Deselect all
              </button>
              <button
                type="button"
                className="nui-pill-btn"
                disabled={selectedDrafts.length === 0}
                onClick={() =>
                  void runBulk("Published", selectedDrafts, (blog) =>
                    updateStatus(blog, "published"),
                  )
                }
              >
                <Send aria-hidden="true" /> Publish
                {selectedDrafts.length ? ` ${selectedDrafts.length}` : ""}
              </button>
              <button
                type="button"
                className="nui-pill-btn"
                disabled={selectedPublished.length === 0}
                onClick={() =>
                  void runBulk("Moved to drafts", selectedPublished, (blog) =>
                    updateStatus(blog, "draft"),
                  )
                }
              >
                <EyeOff aria-hidden="true" /> To drafts
                {selectedPublished.length ? ` ${selectedPublished.length}` : ""}
              </button>
              <button
                type="button"
                className="nui-pill-btn ncon-danger"
                onClick={() => setBulkDeleteOpen(true)}
              >
                <Trash2 aria-hidden="true" /> Delete {selectedBlogs.length}
              </button>
            </div>
          )}
        </div>
      )}

      {view === "list" ? (
        <AquaGenericTable
          cardView={false}
          heading="Blogs"
          subHeading="Select a row to edit it"
          columns={columns}
          data={visibleBlogs}
          isLoading={initialLoading}
          emptyMessage={
            blogs.length ? "No blogs match these filters" : "No blogs yet"
          }
          emptyHint={
            blogs.length
              ? "Clear the filters to see every blog."
              : "Write your first article, or start from a topic with Create with AI."
          }
          onRowClick={(blog) => openEditor(blog)}
          actions={actions}
          rowFooter={renderRowActions}
          getRowId={(blog) => blog._id}
          selectedRowIds={busyBulk ? undefined : selectedIds}
          onSelectionChange={
            busyBulk
              ? undefined
              : (ids) => setSelectedIds(new Set([...ids].map(String)))
          }
          pageSizeOptions={[25, 50, 100]}
        />
      ) : initialLoading || blogsCatchingUp ? (
        <ul className="ncat-grid" aria-busy="true" aria-label="Loading blogs">
          {Array.from({ length: 8 }, (_, index) => (
            <li key={index} className="ncat-card is-skeleton" />
          ))}
        </ul>
      ) : visibleBlogs.length === 0 ? (
        !error && (
          <div className="ncat-empty">
            <BookOpen aria-hidden="true" />
            <h2>
              {blogs.length ? "No blogs match these filters" : "No blogs yet"}
            </h2>
            {blogs.length ? (
              <button
                type="button"
                className="ni-row-action"
                onClick={clearFilters}
              >
                <FilterX aria-hidden="true" /> Clear filters
              </button>
            ) : (
              <p>
                Write your first article, or start from a topic with Create with
                AI.
              </p>
            )}
          </div>
        )
      ) : (
        <ul ref={gridRef} className="ncat-grid" aria-label="Blogs">
          {shownBlogs.map((blog) => {
            const busy = busyIds.has(blog._id);
            const draft = draftOf(blog);
            const category = referenceTitle(blog.category);
            const created = formatDate(blog.createdAt);
            return (
              <li
                key={blog._id}
                className={`ncat-card ncon-card${selectedIds.has(blog._id) ? " is-selected" : ""}`}
              >
                <div className="ncon-card-top">
                  <input
                    type="checkbox"
                    className="ncon-check"
                    aria-label={`Select ${blog.title || "blog"}`}
                    checked={selectedIds.has(blog._id)}
                    disabled={busyBulk}
                    onChange={(event) =>
                      setSelected(blog, event.target.checked)
                    }
                  />
                  <span className="ncon-chips">
                    <StatusChips blog={blog} />
                  </span>
                </div>
                <button
                  type="button"
                  className="ncat-card-main"
                  onClick={() => openEditor(blog)}
                  aria-label={`Edit ${blog.title || "blog"}`}
                >
                  <BlogThumb blog={blog} large />
                  <strong className="ncat-card-title">
                    {blog.title || "Untitled blog"}
                  </strong>
                  <span className="ni-muted ncat-card-sub">
                    {[category, created].filter(Boolean).join(" · ") ||
                      "Uncategorized"}
                  </span>
                  {Array.isArray(blog.tags) && blog.tags.length > 0 && (
                    <span className="ncat-card-chips">
                      {blog.tags.slice(0, 3).map((tag) => (
                        <span key={tag} className="ni-chip">
                          {tag}
                        </span>
                      ))}
                      {blog.tags.length > 3 && (
                        <span className="ni-muted">
                          +{blog.tags.length - 3}
                        </span>
                      )}
                    </span>
                  )}
                </button>
                <ZoomButton
                  images={[blogCoverUrl(blog) || ""]}
                  title={blog.title || "Blog"}
                  onOpen={showImages}
                />
                <div className="ncat-card-actions">
                  <button
                    type="button"
                    className="ni-icon-btn"
                    aria-label={`Preview ${blog.title || "blog"}`}
                    title="Preview"
                    onClick={() => setPreviewId(blog._id)}
                  >
                    <Eye aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={`ni-icon-btn ${draft ? "ncon-publish" : "ncon-unpublish"}`}
                    aria-label={
                      draft
                        ? `Publish ${blog.title || "blog"}`
                        : `Move ${blog.title || "blog"} to drafts`
                    }
                    title={draft ? "Publish" : "Move to drafts"}
                    disabled={busy}
                    onClick={() => void toggleStatus(blog)}
                  >
                    {draft ? (
                      <Send aria-hidden="true" />
                    ) : (
                      <EyeOff aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    className="ni-icon-btn ncat-delete"
                    aria-label={`Delete ${blog.title || "blog"}`}
                    title="Delete"
                    disabled={busy}
                    onClick={() => setBlogToDelete(blog)}
                  >
                    <Trash2 aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <BlogDialogs s={s} />
      {lightbox}
    </section>
  );
}
