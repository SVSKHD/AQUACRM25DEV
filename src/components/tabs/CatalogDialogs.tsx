import { AnimatePresence } from "framer-motion";
import ProductFormPanel from "../modular/products/ProductFormPanel";
import TaxonomyFormPanel from "../modular/products/TaxonomyFormPanel";
import CatalogDeleteDialog from "../modular/products/CatalogDeleteDialog";
import UploadProgressPopup from "../ui/UploadProgressPopup";

import { type CatalogScreenState } from "./useCatalogScreen";

export type { ProductViewMode } from "./useCatalogScreen";

/**
 * Product and taxonomy drawers, the upload progress pop-up and the delete
 * confirm, shared by the classic tab and the new UI's catalog screens.
 */
export function CatalogDialogs({ s }: { s: CatalogScreenState }) {
  const {
    subcategories,
    categoryTitle,
    showProductModal,
    setShowProductModal,
    showCategoryModal,
    setShowCategoryModal,
    showSubcategoryModal,
    setShowSubcategoryModal,
    editingProduct,
    editingCategory,
    editingSubcategory,
    pendingConfirm,
    setPendingConfirm,
    confirmBusy,
    productForm,
    setProductForm,
    categoryForm,
    setCategoryForm,
    subcategoryForm,
    setSubcategoryForm,
    productDraft,
    showPhotoError,
    categoryOptions,
    handleProductSubmit,
    handleCategorySubmit,
    handleSubcategorySubmit,
    runPendingConfirm,
    clearProductForm,
    clearCategoryForm,
    clearSubcategoryForm,
  } = s;

  return (
    <>
      <AnimatePresence>
        {showProductModal && (
          <ProductFormPanel
            open={showProductModal}
            editing={Boolean(editingProduct)}
            productId={editingProduct?._id || editingProduct?.id}
            form={productForm}
            savedAt={productDraft.savedAt}
            categoryOptions={categoryOptions}
            subcategories={subcategories}
            categoryTitle={categoryTitle}
            onChange={(patch) =>
              setProductForm((current) => ({ ...current, ...patch }))
            }
            onSubmit={handleProductSubmit}
            onClose={() => setShowProductModal(false)}
            onClearDraft={clearProductForm}
            onPhotoError={showPhotoError}
          />
        )}
      </AnimatePresence>

      <UploadProgressPopup />

      <TaxonomyFormPanel
        kind="category"
        open={showCategoryModal}
        editing={Boolean(editingCategory)}
        form={categoryForm}
        onChange={(patch) =>
          setCategoryForm((current) => ({ ...current, ...patch }))
        }
        onSubmit={handleCategorySubmit}
        onClose={() => setShowCategoryModal(false)}
        onClearDraft={() => void clearCategoryForm()}
        onPhotoError={showPhotoError}
      />

      <TaxonomyFormPanel
        kind="subcategory"
        open={showSubcategoryModal}
        editing={Boolean(editingSubcategory)}
        form={subcategoryForm}
        parentOptions={categoryOptions}
        onChange={(patch) =>
          setSubcategoryForm((current) => ({ ...current, ...patch }))
        }
        onSubmit={handleSubcategorySubmit}
        onClose={() => setShowSubcategoryModal(false)}
        onClearDraft={() => void clearSubcategoryForm()}
        onPhotoError={showPhotoError}
      />

      <CatalogDeleteDialog
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title || ""}
        message={pendingConfirm?.message}
        confirmLabel={pendingConfirm?.confirmLabel}
        loadingLabel={pendingConfirm?.loadingLabel}
        loading={confirmBusy}
        onClose={() => setPendingConfirm(null)}
        onConfirm={() => void runPendingConfirm()}
      />
    </>
  );
}
