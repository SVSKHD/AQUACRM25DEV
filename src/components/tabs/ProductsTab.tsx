import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Package,
  Layers,
  Grid3x3,
  FilePenLine,
  Clock3,
  FilterX,
  RefreshCw,
  AlertCircle,
  XCircle,
} from "lucide-react";
import ProductCard, {
  CatalogCardSkeleton,
} from "../modular/products/productCard";
import TaxonomyCard from "../modular/products/TaxonomyCard";
import ProductFormPanel from "../modular/products/ProductFormPanel";
import TaxonomyFormPanel from "../modular/products/TaxonomyFormPanel";
import CatalogDeleteDialog from "../modular/products/CatalogDeleteDialog";
import CatalogEmptyState from "../modular/products/CatalogEmptyState";
import CatalogSearchField from "../modular/products/CatalogSearchField";
import TabInnerContent from "../Layout/tabInnerlayout";
import UploadProgressPopup from "../ui/UploadProgressPopup";
import {
  type ActiveFilter,
  type ProductSort,
  type StockFilter,
  type TaxonomySort,
} from "../../utils/productList";
import ProductInnerBlog from "../modular/products/tabInnerContent/ProductInnerBlog";
import {
  LiquidBadge,
  LiquidButton,
  LiquidDropdown,
  LiquidIconButton,
  LiquidMultiSelect,
} from "../ui/liquid";

import {
  ACTIVE_OPTIONS,
  PRODUCT_SORT_OPTIONS,
  STOCK_OPTIONS,
  TAXONOMY_SORT_OPTIONS,
  useCatalogScreen,
  type CatalogScreenState,
  type ProductViewMode,
} from "./useCatalogScreen";

export type { ProductViewMode } from "./useCatalogScreen";

type ProductsTabProps = {
  viewMode: ProductViewMode;
};

const ResultLine = ({
  shown,
  total,
  noun,
  filtersActive,
  onClear,
}: {
  shown: number;
  total: number;
  noun: string;
  filtersActive: boolean;
  onClear: () => void;
}) => (
  <div className="mb-4 flex min-h-[2.75rem] flex-wrap items-center justify-between gap-2">
    <p
      className="text-sm font-semibold text-neutral-500 dark:text-white/55"
      aria-live="polite"
    >
      Showing {shown} of {total} {noun}
      {total === 1 ? "" : "s"}
    </p>
    {filtersActive && (
      <LiquidButton type="button" variant="ghost" onClick={onClear}>
        <FilterX className="h-4 w-4" aria-hidden="true" />
        Clear filters
      </LiquidButton>
    )}
  </div>
);

export default function ProductsTab({ viewMode }: ProductsTabProps) {
  const s = useCatalogScreen(viewMode);
  const {
    reduceMotion,
    products,
    productSection,
    setProductSection,
    productDrafts,
    categories,
    subcategories,
    loading,
    loadError,
    productQuery,
    setProductQuery,
    activeFilter,
    setActiveFilter,
    stockFilter,
    setStockFilter,
    excludedProductCategories,
    setExcludedProductCategories,
    productSort,
    setProductSort,
    categoryQuery,
    setCategoryQuery,
    categorySort,
    setCategorySort,
    subcategoryQuery,
    setSubcategoryQuery,
    subcategorySort,
    setSubcategorySort,
    excludedParents,
    setExcludedParents,
    refreshProductDrafts,
    fetchAll,
    counts,
    taxonomyCounts,
    categoryTitle,
    productCategoryFilterOptions,
    parentFilterOptions,
    visibleProducts,
    visibleCategories,
    visibleSubcategories,
    productFiltersActive,
    clearProductFilters,
    handleDeleteProduct,
    handleDeleteCategory,
    handleDeleteSubcategory,
    handleDeleteProductDraft,
    handleEditProduct,
    handleEditCategory,
    handleEditSubcategory,
    openCreateProduct,
    handleResumeProductDraft,
    openCreateCategory,
    openCreateSubcategory,
  } = s;

  // ---------- rendering ----------
  const skeletonGrid = (columns: string) => (
    <div className={`grid grid-cols-1 gap-5 ${columns}`}>
      {Array.from({ length: 6 }, (_, index) => (
        <CatalogCardSkeleton key={index} />
      ))}
    </div>
  );

  const addButton = (label: string, onClick: () => void) => (
    <LiquidButton type="button" variant="primary" onClick={onClick}>
      <Plus className="h-4 w-4" aria-hidden="true" />
      {label}
    </LiquidButton>
  );

  const sectionTabs = [
    { id: "products" as const, label: "Products", count: products.length },
    { id: "drafts" as const, label: "Drafts", count: productDrafts.length },
    {
      id: "categories" as const,
      label: "Categories",
      count: categories.length,
    },
    {
      id: "subcategories" as const,
      label: "Subcategories",
      count: subcategories.length,
    },
  ];

  const showCategories =
    viewMode === "categories" ||
    (viewMode === "products" && productSection === "categories");
  const showSubcategories =
    viewMode === "subcategories" ||
    (viewMode === "products" && productSection === "subcategories");

  return (
    <div className="min-w-0">
      <TabInnerContent
        title="Product Management"
        description="Manage products, categories, and subcategories"
      >
        {viewMode !== "blogs" && loadError && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-600 dark:text-rose-300"
          >
            <span className="min-w-0 flex-1 break-words">
              Some catalog data failed to load: {loadError}
            </span>
            <LiquidButton
              type="button"
              variant="soft"
              onClick={() => void fetchAll()}
              disabled={loading}
            >
              Retry
            </LiquidButton>
          </div>
        )}

        {viewMode === "products" && (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Catalog section"
            >
              {sectionTabs.map((tab) => {
                const active = productSection === tab.id;
                return (
                  <LiquidButton
                    key={tab.id}
                    type="button"
                    variant={active ? "primary" : "soft"}
                    aria-pressed={active}
                    onClick={() => {
                      setProductSection(tab.id);
                      if (tab.id === "drafts") void refreshProductDrafts();
                    }}
                  >
                    {tab.label}
                    <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs tabular-nums dark:bg-white/15">
                      {tab.count}
                    </span>
                  </LiquidButton>
                );
              })}
            </div>
            <div className="flex shrink-0 gap-2">
              <LiquidIconButton
                type="button"
                aria-label="Refresh catalog"
                title="Refresh"
                onClick={() => void fetchAll()}
                disabled={loading}
              >
                <RefreshCw
                  className={`h-4 w-4 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`}
                  aria-hidden="true"
                />
              </LiquidIconButton>
              {(productSection === "products" || productSection === "drafts") &&
                addButton("Add Product", openCreateProduct)}
            </div>
          </motion.div>
        )}

        {viewMode === "products" && productSection === "products" && (
          <>
            {(counts.low > 0 || counts.out > 0 || counts.inactive > 0) && (
              <div
                className="mb-4 flex flex-wrap gap-2"
                aria-label="Catalog health"
              >
                {counts.out > 0 && (
                  <LiquidButton
                    type="button"
                    variant="ghost"
                    aria-pressed={stockFilter === "out"}
                    onClick={() =>
                      setStockFilter(stockFilter === "out" ? "all" : "out")
                    }
                    className="text-rose-600 dark:text-rose-300"
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    {counts.out} out of stock
                  </LiquidButton>
                )}
                {counts.low > 0 && (
                  <LiquidButton
                    type="button"
                    variant="ghost"
                    aria-pressed={stockFilter === "low"}
                    onClick={() =>
                      setStockFilter(stockFilter === "low" ? "all" : "low")
                    }
                    className="text-amber-600 dark:text-amber-300"
                  >
                    <AlertCircle className="h-4 w-4" aria-hidden="true" />
                    {counts.low} low stock
                  </LiquidButton>
                )}
                {counts.inactive > 0 && (
                  <LiquidBadge className="self-center">
                    {counts.inactive} inactive
                  </LiquidBadge>
                )}
              </div>
            )}

            <div className="mb-3 grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))] xl:items-end">
              <CatalogSearchField
                value={productQuery}
                onChange={setProductQuery}
                placeholder="Name, brand, SKU, keyword…"
                className="sm:col-span-2 xl:col-span-1"
              />
              <LiquidMultiSelect
                label="Categories"
                values={productCategoryFilterOptions
                  .map((option) => option.value)
                  .filter(
                    (value) => !excludedProductCategories.includes(value),
                  )}
                options={productCategoryFilterOptions}
                onChange={(values) =>
                  setExcludedProductCategories(
                    productCategoryFilterOptions
                      .map((option) => option.value)
                      .filter((value) => !values.includes(value)),
                  )
                }
                placeholder="No categories"
                allLabel="All categories"
                searchPlaceholder="Search categories…"
                disabled={productCategoryFilterOptions.length === 0}
                wrapperClassName="min-w-0"
              />
              <LiquidDropdown
                label="Status"
                value={activeFilter}
                options={ACTIVE_OPTIONS}
                onChange={(value) => setActiveFilter(value as ActiveFilter)}
                wrapperClassName="min-w-0"
              />
              <LiquidDropdown
                label="Stock"
                value={stockFilter}
                options={STOCK_OPTIONS}
                onChange={(value) => setStockFilter(value as StockFilter)}
                wrapperClassName="min-w-0"
              />
              <LiquidDropdown
                label="Sort"
                value={productSort}
                options={PRODUCT_SORT_OPTIONS}
                onChange={(value) => setProductSort(value as ProductSort)}
                wrapperClassName="min-w-0"
              />
            </div>

            {loading && products.length === 0 ? (
              skeletonGrid("sm:grid-cols-2 xl:grid-cols-3")
            ) : (
              <>
                <ResultLine
                  shown={visibleProducts.length}
                  total={products.length}
                  noun="product"
                  filtersActive={productFiltersActive}
                  onClear={clearProductFilters}
                />
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {visibleProducts.map((product, index) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        index={index}
                        onEdit={handleEditProduct}
                        onDelete={handleDeleteProduct}
                      />
                    ))}
                  </AnimatePresence>
                </div>
                {visibleProducts.length === 0 &&
                  (products.length === 0 ? (
                    <CatalogEmptyState
                      icon={Package}
                      title="No products yet"
                      description="Add your first product to get started."
                      action={addButton("Add Product", openCreateProduct)}
                    />
                  ) : (
                    <CatalogEmptyState
                      icon={Package}
                      title="No products match these filters"
                      action={
                        <LiquidButton
                          type="button"
                          variant="soft"
                          onClick={clearProductFilters}
                        >
                          <FilterX className="h-4 w-4" aria-hidden="true" />
                          Clear filters
                        </LiquidButton>
                      }
                    />
                  ))}
              </>
            )}
          </>
        )}

        {viewMode === "products" && productSection === "drafts" && (
          <div className="space-y-3">
            <AnimatePresence initial={false}>
              {productDrafts.map((draft, index) => {
                const draftProductId = draft.key.replace(/^products:/, "");
                const isCreateDraft = draftProductId === "create";
                const sourceProduct = isCreateDraft
                  ? null
                  : products.find(
                      (item) =>
                        String(item._id || item.id) === String(draftProductId),
                    );
                const title =
                  draft.value.title?.trim() ||
                  sourceProduct?.title ||
                  "Untitled product";

                return (
                  <motion.div
                    key={draft.key}
                    layout={!reduceMotion}
                    initial={
                      reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{
                      delay: reduceMotion ? 0 : Math.min(index, 10) * 0.03,
                    }}
                    className="flex flex-col gap-4 rounded-[1.5rem] border border-white/40 bg-white/40 p-5 backdrop-blur-xl dark:border-white/10 dark:bg-white/[0.04] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="rounded-xl bg-amber-500/10 p-2.5 text-amber-600 dark:text-amber-300">
                        <FilePenLine className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="break-words font-bold text-neutral-950 dark:text-white">
                            {title}
                          </h3>
                          <LiquidBadge className="text-[11px]">
                            {isCreateDraft ? "New product" : "Product edit"}
                          </LiquidBadge>
                        </div>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-white/50">
                          <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                          Saved{" "}
                          {new Date(draft.savedAt).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </p>
                        {!isCreateDraft && !sourceProduct && (
                          <p className="mt-2 text-xs font-medium text-red-500">
                            Original product is no longer available.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <LiquidButton
                        type="button"
                        variant="primary"
                        disabled={!isCreateDraft && !sourceProduct}
                        onClick={() => handleResumeProductDraft(draft)}
                      >
                        Resume
                      </LiquidButton>
                      <LiquidButton
                        type="button"
                        variant="danger"
                        onClick={() => handleDeleteProductDraft(draft)}
                      >
                        Delete draft
                      </LiquidButton>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {productDrafts.length === 0 && (
              <CatalogEmptyState
                icon={FilePenLine}
                title="No product drafts"
                description="Close a product editor without clearing it and the draft will appear here automatically."
              />
            )}
          </div>
        )}

        {showCategories && (
          <>
            <div className="mb-3 grid min-w-0 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-end">
              <CatalogSearchField
                value={categoryQuery}
                onChange={setCategoryQuery}
                placeholder="Name, keyword, description…"
              />
              <LiquidDropdown
                label="Sort"
                value={categorySort}
                options={TAXONOMY_SORT_OPTIONS}
                onChange={(value) => setCategorySort(value as TaxonomySort)}
                wrapperClassName="min-w-0"
              />
              {addButton("Add Category", openCreateCategory)}
            </div>

            {loading && categories.length === 0 ? (
              skeletonGrid("md:grid-cols-2")
            ) : (
              <>
                <ResultLine
                  shown={visibleCategories.length}
                  total={categories.length}
                  noun="category"
                  filtersActive={Boolean(categoryQuery.trim())}
                  onClear={() => setCategoryQuery("")}
                />
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {visibleCategories.map((category, index) => (
                      <TaxonomyCard
                        key={category.id}
                        item={category}
                        index={index}
                        kindLabel="Category"
                        productCount={
                          taxonomyCounts.byCategory.get(category.id) || 0
                        }
                        onEdit={handleEditCategory}
                        onDelete={handleDeleteCategory}
                      />
                    ))}
                  </AnimatePresence>
                </div>
                {visibleCategories.length === 0 && (
                  <CatalogEmptyState
                    icon={Layers}
                    title={
                      categories.length
                        ? "No categories match your search"
                        : "No categories yet"
                    }
                    description={
                      categories.length
                        ? undefined
                        : "Add your first category to organize products."
                    }
                    action={
                      categories.length ? (
                        <LiquidButton
                          type="button"
                          variant="soft"
                          onClick={() => setCategoryQuery("")}
                        >
                          <FilterX className="h-4 w-4" aria-hidden="true" />
                          Clear search
                        </LiquidButton>
                      ) : (
                        addButton("Add Category", openCreateCategory)
                      )
                    }
                  />
                )}
              </>
            )}
          </>
        )}

        {showSubcategories && (
          <>
            <div className="mb-3 grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
              <CatalogSearchField
                value={subcategoryQuery}
                onChange={setSubcategoryQuery}
                placeholder="Name, keyword, parent category…"
                className="sm:col-span-2 lg:col-span-1"
              />
              <LiquidMultiSelect
                label="Parent categories"
                values={parentFilterOptions
                  .map((option) => option.value)
                  .filter((value) => !excludedParents.includes(value))}
                options={parentFilterOptions}
                onChange={(values) =>
                  setExcludedParents(
                    parentFilterOptions
                      .map((option) => option.value)
                      .filter((value) => !values.includes(value)),
                  )
                }
                placeholder="No categories"
                allLabel="All categories"
                searchPlaceholder="Search categories…"
                disabled={parentFilterOptions.length === 0}
                wrapperClassName="min-w-0"
              />
              <LiquidDropdown
                label="Sort"
                value={subcategorySort}
                options={TAXONOMY_SORT_OPTIONS}
                onChange={(value) => setSubcategorySort(value as TaxonomySort)}
                wrapperClassName="min-w-0"
              />
              {addButton("Add Subcategory", openCreateSubcategory)}
            </div>

            {loading && subcategories.length === 0 ? (
              skeletonGrid("md:grid-cols-2")
            ) : (
              <>
                <ResultLine
                  shown={visibleSubcategories.length}
                  total={subcategories.length}
                  noun="subcategory"
                  filtersActive={
                    Boolean(subcategoryQuery.trim()) ||
                    excludedParents.length > 0
                  }
                  onClear={() => {
                    setSubcategoryQuery("");
                    setExcludedParents([]);
                  }}
                />
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {visibleSubcategories.map((subcategory, index) => (
                      <TaxonomyCard
                        key={subcategory.id}
                        item={subcategory}
                        index={index}
                        kindLabel="Subcategory"
                        parentTitle={categoryTitle(subcategory.category_id)}
                        productCount={
                          taxonomyCounts.bySubcategory.get(subcategory.id) || 0
                        }
                        onEdit={handleEditSubcategory}
                        onDelete={handleDeleteSubcategory}
                      />
                    ))}
                  </AnimatePresence>
                </div>
                {visibleSubcategories.length === 0 && (
                  <CatalogEmptyState
                    icon={Grid3x3}
                    title={
                      subcategories.length
                        ? "No subcategories match these filters"
                        : "No subcategories yet"
                    }
                    description={
                      subcategories.length
                        ? undefined
                        : "Add subcategories to further organize products."
                    }
                    action={
                      subcategories.length ? (
                        <LiquidButton
                          type="button"
                          variant="soft"
                          onClick={() => {
                            setSubcategoryQuery("");
                            setExcludedParents([]);
                          }}
                        >
                          <FilterX className="h-4 w-4" aria-hidden="true" />
                          Clear filters
                        </LiquidButton>
                      ) : (
                        addButton("Add Subcategory", openCreateSubcategory)
                      )
                    }
                  />
                )}
              </>
            )}
          </>
        )}

        {viewMode === "blogs" && <ProductInnerBlog />}

        <CatalogDialogs s={s} />
      </TabInnerContent>
    </div>
  );
}

/**
 * Product and taxonomy drawers, the upload progress pop-up and the delete
 * confirm, shared by the classic tab and the new UI's catalog screens.
 */
export function CatalogDialogs({ s }: { s: CatalogScreenState }) {
  const {
    subcategories,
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
            form={productForm}
            savedAt={productDraft.savedAt}
            categoryOptions={categoryOptions}
            subcategoryOptions={subcategories
              .filter(
                (subcategory) =>
                  subcategory.category_id === productForm.category_id,
              )
              .sort((a, b) => (a.title || "").localeCompare(b.title || ""))
              .map((subcategory) => ({
                value: subcategory.id,
                label: subcategory.title,
              }))}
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
