import BlogFormDialog from "./BlogFormDialog";
import BlogDeleteDialog from "./BlogDeleteDialog";
import CatalogDeleteDialog from "../CatalogDeleteDialog";
import BlogPreviewDialog from "./BlogPreviewDialog";

import { type BlogsScreenState } from "./useBlogsScreen";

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
