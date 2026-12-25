import { useEffect, useRef } from "react";
import { useDeferredList } from "../../hooks/useDeferredList";
import useCardMotion from "../../components/ui/useCardMotion";
import {
  ChevronDown,
  Edit2,
  FilePenLine,
  FilterX,
  Package,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import { CatalogDialogs } from "../../components/tabs/CatalogDialogs";
import {
  ACTIVE_OPTIONS,
  PRODUCT_SORT_OPTIONS,
  STOCK_OPTIONS,
  useCatalogScreen,
  type Product,
} from "../../components/tabs/useCatalogScreen";
import {
  discountPercent,
  effectivePrice,
  stockState,
  type ActiveFilter,
  type ProductSort,
  type StockFilter,
} from "../../utils/productList";
import { ZoomButton, ZoomThumb } from "../ImageLightbox";
import { useImageLightbox } from "../useImageLightbox";
import CatalogViewSwitch from "./CatalogViewSwitch";
import { useCatalogView } from "./useCatalogView";
import "../billing/invoicesScreen.css";
import "./catalogScreens.css";
import { inr } from "../../utils/intlCache";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const rupees = (value: number) => `₹${inr(Math.round(value))}`;

const STOCK_TONE = { in: "is-good", low: "is-warn", out: "is-bad" } as const;

const stockLabel = (product: Product) =>
  stockState(product.stock) === "out"
    ? "Out of stock"
    : `${product.stock} in stock`;

const categoryLine = (product: Product) =>
  [product.categories?.title, product.subcategories?.title]
    .filter(Boolean)
    .join(" / ");

/** First photo, small and lazy, or a neutral box. */
function ProductThumb({
  product,
  large,
}: {
  product: Product;
  large?: boolean;
}) {
  const url = product.photos?.[0]?.secure_url;
  return (
    <span className={`ncat-thumb${large ? " is-large" : ""}`}>
      {url ? (
        <img src={url} alt="" loading="lazy" decoding="async" />
      ) : (
        <Package aria-hidden="true" />
      )}
    </span>
  );
}

function PriceLine({ product }: { product: Product }) {
  const discount = discountPercent(product);
  return (
    <span className="ncat-price">
      <strong>{rupees(effectivePrice(product))}</strong>
      {discount > 0 && (
        <>
          <s className="ni-muted">{rupees(Number(product.price))}</s>
          <span className="ni-chip is-info">{discount}% off</span>
        </>
      )}
    </span>
  );
}

const VIEW_KEY = "aquacrm:catalog-products-view";

/**
 * Catalog → Products in the new UI. Loading, filters, drafts, saves,
 * deletes and every drawer come from useCatalogScreen / CatalogDialogs
 * (shared with the classic ProductsTab).
 */
export default function ProductsScreen() {
  const s = useCatalogScreen("products");
  const {
    products,
    productSection,
    setProductSection,
    productDrafts,
    showProductModal,
    showCategoryModal,
    showSubcategoryModal,
    loading,
    loadError,
    pendingConfirm,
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
    refreshProductDrafts,
    fetchAll,
    counts,
    productCategoryFilterOptions,
    visibleProducts,
    productFiltersActive,
    clearProductFilters,
    handleDeleteProduct,
    handleDeleteProductDraft,
    handleEditProduct,
    openCreateProduct,
    handleResumeProductDraft,
  } = s;
  // Cards render at background priority (in slices between frames), so
  // opening the screen or filtering never blocks the page.
  const { shown: shownProducts, catchingUp: cardsCatchingUp } =
    useDeferredList(visibleProducts);

  const [view, chooseView] = useCatalogView(VIEW_KEY, "grid");
  const { show: showImages, lightbox } = useImageLightbox();
  const photosOf = (product: Product) =>
    (product.photos || []).map((photo) => photo?.secure_url || "");

  const searchRef = useRef<HTMLInputElement>(null);
  // Cards settle in, and glide when search or filters change (useCardMotion).
  const gridRef = useRef<HTMLUListElement>(null);
  useCardMotion(gridRef);
  const anyDrawer =
    showProductModal ||
    showCategoryModal ||
    showSubcategoryModal ||
    Boolean(pendingConfirm);

  // "/" focuses search and "N" adds a product (not while typing, with
  // modifiers, or while a drawer or dialog is open).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.defaultPrevented ||
        anyDrawer ||
        isTyping(event.target) ||
        document.querySelector('[aria-modal="true"], [role="dialog"]')
      )
        return;
      if (event.key === "/") {
        event.preventDefault();
        setProductSection("products");
        requestAnimationFrame(() => searchRef.current?.focus());
      } else if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        openCreateProduct();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [anyDrawer, openCreateProduct, setProductSection]);

  // The category pill picks one category (or all); the shared state keeps
  // the classic "excluded categories" list.
  const allCategoryValues = productCategoryFilterOptions.map((o) => o.value);
  const includedCategories = allCategoryValues.filter(
    (value) => !excludedProductCategories.includes(value),
  );
  const categoryPick =
    excludedProductCategories.length === 0
      ? ""
      : includedCategories.length === 1
        ? includedCategories[0]
        : "__mixed";

  const stats = [
    {
      label: "Products",
      value: counts.total,
      tone: "",
      foot: counts.inactive ? `${counts.inactive} inactive` : "",
    },
    { label: "Active", value: counts.active, tone: "is-good", foot: "" },
    {
      label: "Low stock",
      value: counts.low,
      tone: "is-warn",
      foot: "5 or fewer",
      filter: "low" as StockFilter,
    },
    {
      label: "Out of stock",
      value: counts.out,
      tone: "is-bad",
      foot: "",
      filter: "out" as StockFilter,
    },
  ];

  const actions: AquaTableAction<Product>[] = [
    {
      label: "Edit",
      icon: <Edit2 aria-hidden="true" />,
      onClick: (row) => handleEditProduct(row),
    },
    {
      label: "Delete",
      icon: <Trash2 aria-hidden="true" />,
      onClick: (row) => handleDeleteProduct(row),
      tone: "danger",
    },
  ];

  const columns: AquaTableColumn<Product>[] = [
    {
      key: "title",
      header: "Product",
      wrap: true,
      headerClassName: "min-w-[16rem]",
      render: (row) => (
        <span className="ncat-product">
          <ZoomThumb
            images={photosOf(row)}
            title={row.title || "Product"}
            onOpen={showImages}
            fallback={<Package aria-hidden="true" />}
          />
          <span className="ni-cell-stack">
            <strong>{row.title || "Untitled product"}</strong>
            <span className="ni-muted">
              {[row.brand, row.sku].filter(Boolean).join(" · ") || "—"}
            </span>
          </span>
        </span>
      ),
      sortValue: (row) => (row.title || "").toLowerCase(),
    },
    {
      key: "category",
      header: "Category",
      wrap: true,
      render: (row) =>
        categoryLine(row) || <span className="ni-muted">Uncategorized</span>,
    },
    {
      key: "price",
      header: "Price",
      align: "right",
      render: (row) => <PriceLine product={row} />,
      sortValue: (row) => effectivePrice(row),
    },
    {
      key: "stock",
      header: "Stock",
      render: (row) => (
        <span className={`ni-chip ${STOCK_TONE[stockState(row.stock)]}`}>
          {stockLabel(row)}
        </span>
      ),
      sortValue: (row) => Number(row.stock) || 0,
    },
    {
      key: "is_active",
      header: "Status",
      render: (row) =>
        row.is_active === false ? (
          <span className="ni-chip">Inactive</span>
        ) : (
          <span className="ni-chip is-good">Active</span>
        ),
    },
  ];

  const renderRowActions = (row: Product) => (
    <div
      className="ni-row-actions"
      role="group"
      aria-label={`Actions for ${row.title}`}
    >
      {actions.map((action) => (
        <button
          key={action.label}
          type="button"
          className={`ni-row-action${action.tone === "danger" ? " is-danger" : ""}`}
          aria-label={`${action.label} ${row.title}`}
          onClick={(event) => {
            event.stopPropagation();
            action.onClick(row);
          }}
        >
          {action.icon}
          {action.label}
        </button>
      ))}
    </div>
  );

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

  const showDrafts = productSection === "drafts";

  return (
    <section className="ni" aria-labelledby="ncat-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="ncat-title" className="ni-title">
            Products
          </h1>
          <p className="ni-lede">
            Catalogue shown on aquakart.co.in and used by invoices and
            quotations.
          </p>
        </div>
        <div className="ni-head-actions">
          <button
            type="button"
            className="nui-pill-btn is-primary"
            onClick={openCreateProduct}
          >
            <Plus aria-hidden="true" /> Add product <kbd>N</kbd>
          </button>
        </div>
      </header>

      {loadError && (
        <div className="ncat-error" role="alert">
          <span>Some catalog data failed to load: {loadError}</span>
          <button
            type="button"
            className="ni-row-action"
            onClick={() => void fetchAll()}
            disabled={loading}
          >
            Retry
          </button>
        </div>
      )}

      <ul className="ni-stats is-4" aria-label="Catalog summary">
        {stats.map((stat) => {
          const content = (
            <>
              <p className="ni-stat-label">{stat.label}</p>
              <p className={`ni-stat-value ${stat.value ? stat.tone : ""}`}>
                {loading && !products.length ? "…" : inr(stat.value)}
              </p>
              {stat.foot && <p className="ni-stat-foot">{stat.foot}</p>}
            </>
          );
          return (
            <li key={stat.label} className="ni-stat">
              {stat.filter && stat.value > 0 ? (
                // Same toggle as the classic "N low stock" / "N out of stock" chips.
                <button
                  type="button"
                  className="ncat-stat-btn"
                  aria-pressed={stockFilter === stat.filter}
                  onClick={() => {
                    setProductSection("products");
                    setStockFilter(
                      stockFilter === stat.filter ? "all" : stat.filter!,
                    );
                  }}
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

      <div
        className="nui-segmented ncat-sections"
        role="group"
        aria-label="Catalog section"
      >
        {(
          [
            { id: "products", label: "Products", count: products.length },
            { id: "drafts", label: "Drafts", count: productDrafts.length },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={productSection === tab.id}
            onClick={() => {
              setProductSection(tab.id);
              if (tab.id === "drafts") void refreshProductDrafts();
            }}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {!showDrafts && (
        <>
          <div className="ni-filterbar" role="group" aria-label="Find products">
            <label className="ni-search">
              <Search aria-hidden="true" />
              <input
                ref={searchRef}
                type="search"
                value={productQuery}
                onChange={(event) => setProductQuery(event.target.value)}
                placeholder="Name, brand, SKU, keyword…"
                aria-label="Search products"
                aria-keyshortcuts="/"
              />
              {!productQuery && <kbd aria-hidden="true">/</kbd>}
            </label>
            <div className="ni-filters">
              {filterPill(
                "Category",
                categoryPick,
                categoryPick !== "",
                [
                  { value: "", label: "All categories" },
                  ...(categoryPick === "__mixed"
                    ? [{ value: "__mixed", label: "Several" }]
                    : []),
                  ...productCategoryFilterOptions,
                ],
                (value) =>
                  setExcludedProductCategories(
                    value
                      ? allCategoryValues.filter((other) => other !== value)
                      : [],
                  ),
                productCategoryFilterOptions.length === 0,
              )}
              {filterPill(
                "Status",
                activeFilter,
                activeFilter !== "all",
                ACTIVE_OPTIONS,
                (value) => setActiveFilter(value as ActiveFilter),
              )}
              {filterPill(
                "Stock",
                stockFilter,
                stockFilter !== "all",
                STOCK_OPTIONS,
                (value) => setStockFilter(value as StockFilter),
              )}
              {filterPill(
                "Sort",
                productSort,
                false,
                PRODUCT_SORT_OPTIONS,
                (value) => setProductSort(value as ProductSort),
              )}
              <CatalogViewSwitch
                view={view}
                onChange={chooseView}
                label="Product view"
              />
              <button
                type="button"
                className="ni-icon-btn"
                onClick={() => void fetchAll()}
                disabled={loading}
                aria-label="Refresh catalog"
                title="Refresh catalog"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={loading ? "ni-spin" : undefined}
                />
              </button>
            </div>
          </div>

          <div className="ncat-result" aria-live="polite">
            <span>
              Showing {inr(visibleProducts.length)} of {inr(products.length)}{" "}
              product
              {products.length === 1 ? "" : "s"}
            </span>
            {productFiltersActive && (
              <button
                type="button"
                className="ni-row-action"
                onClick={clearProductFilters}
              >
                <FilterX aria-hidden="true" /> Clear filters
              </button>
            )}
          </div>

          {view === "table" ? (
            <AquaGenericTable
              cardView={false}
              heading="Products"
              subHeading="Select a row to edit it"
              columns={columns}
              data={visibleProducts}
              isLoading={loading && !products.length}
              emptyMessage={
                products.length
                  ? "No products match these filters"
                  : "No products yet"
              }
              emptyHint={
                products.length
                  ? "Clear the filters to see every product."
                  : "Add your first product to get started."
              }
              onRowClick={(row) => handleEditProduct(row)}
              actions={actions}
              rowFooter={renderRowActions}
              getRowId={(row) => row.id}
              pageSizeOptions={[25, 50, 100]}
            />
          ) : (loading && !products.length) || cardsCatchingUp ? (
            <ul
              className="ncat-grid"
              aria-busy="true"
              aria-label="Loading products"
            >
              {Array.from({ length: 8 }, (_, index) => (
                <li key={index} className="ncat-card is-skeleton" />
              ))}
            </ul>
          ) : visibleProducts.length === 0 ? (
            <div className="ncat-empty">
              <Package aria-hidden="true" />
              <h2>
                {products.length
                  ? "No products match these filters"
                  : "No products yet"}
              </h2>
              {products.length ? (
                <button
                  type="button"
                  className="ni-row-action"
                  onClick={clearProductFilters}
                >
                  <FilterX aria-hidden="true" /> Clear filters
                </button>
              ) : (
                <p>Add your first product to get started.</p>
              )}
            </div>
          ) : (
            <ul ref={gridRef} className="ncat-grid" aria-label="Products">
              {shownProducts.map((product) => {
                const state = stockState(product.stock);
                return (
                  <li
                    key={product.id}
                    className={`ncat-card${product.is_active === false ? " is-inactive" : ""}`}
                  >
                    <button
                      type="button"
                      className="ncat-card-main"
                      onClick={() => handleEditProduct(product)}
                      aria-label={`Edit ${product.title || "product"}`}
                    >
                      <ProductThumb product={product} large />
                      <strong className="ncat-card-title">
                        {product.title || "Untitled product"}
                      </strong>
                      <span className="ni-muted ncat-card-sub">
                        {[
                          product.brand,
                          product.subcategories?.title ||
                            product.categories?.title,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Uncategorized"}
                      </span>
                      <PriceLine product={product} />
                      <span className="ncat-card-chips">
                        <span className={`ni-chip ${STOCK_TONE[state]}`}>
                          {stockLabel(product)}
                        </span>
                        {product.is_active === false && (
                          <span className="ni-chip">Inactive</span>
                        )}
                      </span>
                    </button>
                    <ZoomButton
                      images={photosOf(product)}
                      title={product.title || "Product"}
                      onOpen={showImages}
                    />
                    <div className="ncat-card-actions">
                      <button
                        type="button"
                        className="ni-row-action"
                        onClick={() => handleEditProduct(product)}
                        tabIndex={-1}
                        aria-hidden="true"
                      >
                        <Edit2 aria-hidden="true" /> Edit
                      </button>
                      <button
                        type="button"
                        className="ni-icon-btn ncat-delete"
                        aria-label={`Delete ${product.title || "product"}`}
                        title="Delete"
                        onClick={() => handleDeleteProduct(product)}
                      >
                        <Trash2 aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {showDrafts && (
        <section aria-label="Product drafts" className="ncat-drafts">
          {productDrafts.length === 0 ? (
            <div className="ncat-empty">
              <FilePenLine aria-hidden="true" />
              <h2>No product drafts</h2>
              <p>
                Close a product editor without clearing it and the draft will
                appear here automatically.
              </p>
            </div>
          ) : (
            <ul>
              {productDrafts.map((draft) => {
                // Same rules as the classic drafts list.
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
                const missing = !isCreateDraft && !sourceProduct;
                return (
                  <li key={draft.key} className="ncat-draft">
                    <div className="ni-cell-stack">
                      <strong>
                        {title}{" "}
                        <span className="ni-chip">
                          {isCreateDraft ? "New product" : "Product edit"}
                        </span>
                      </strong>
                      <span className="ni-muted">
                        Saved{" "}
                        {new Date(draft.savedAt).toLocaleString("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                      {missing && (
                        <span className="ncat-missing">
                          Original product is no longer available.
                        </span>
                      )}
                    </div>
                    <div className="ncat-draft-actions">
                      <button
                        type="button"
                        className="nui-pill-btn is-primary"
                        disabled={missing}
                        onClick={() => handleResumeProductDraft(draft)}
                      >
                        Resume
                      </button>
                      <button
                        type="button"
                        className="ni-row-action is-danger"
                        onClick={() => handleDeleteProductDraft(draft)}
                      >
                        <Trash2 aria-hidden="true" /> Delete draft
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <CatalogDialogs s={s} />
      {lightbox}
    </section>
  );
}
