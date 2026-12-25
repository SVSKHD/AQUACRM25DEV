import { useEffect, useRef } from "react";
import useCardMotion from "../../components/ui/useCardMotion";
import {
  ChevronDown,
  Edit2,
  FilterX,
  Layers,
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
  TAXONOMY_SORT_OPTIONS,
  useCatalogScreen,
  type Category,
  type Subcategory,
} from "../../components/tabs/useCatalogScreen";
import type { TaxonomySort } from "../../utils/productList";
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

type Kind = "categories" | "subcategories";
type Row = Category | Subcategory;

const COPY = {
  categories: {
    title: "Categories",
    lede: "Top-level store sections.",
    noun: "category",
    plural: "categories",
    add: "Add category",
    search: "Name, keyword, description…",
  },
  subcategories: {
    title: "Subcategories",
    lede: "Product groups inside each category.",
    noun: "subcategory",
    plural: "subcategories",
    add: "Add subcategory",
    search: "Name, keyword, parent category…",
  },
} as const;

const keywordList = (keywords?: string) =>
  (keywords || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

/**
 * Catalog → Categories / Subcategories in the new UI. Loading, filters,
 * saves, deletes and the drawers come from useCatalogScreen /
 * CatalogDialogs (shared with the classic ProductsTab).
 */
export default function TaxonomyScreen({ kind }: { kind: Kind }) {
  const s = useCatalogScreen(kind);
  const {
    categories,
    subcategories,
    showProductModal,
    showCategoryModal,
    showSubcategoryModal,
    loading,
    loadError,
    pendingConfirm,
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
    fetchAll,
    taxonomyCounts,
    categoryTitle,
    parentFilterOptions,
    visibleCategories,
    visibleSubcategories,
    handleDeleteCategory,
    handleDeleteSubcategory,
    handleEditCategory,
    handleEditSubcategory,
    openCreateCategory,
    openCreateSubcategory,
  } = s;

  const isSub = kind === "subcategories";
  const copy = COPY[kind];
  const all: Row[] = isSub ? subcategories : categories;
  const rows: Row[] = isSub ? visibleSubcategories : visibleCategories;
  const query = isSub ? subcategoryQuery : categoryQuery;
  const setQuery = isSub ? setSubcategoryQuery : setCategoryQuery;
  const sort = isSub ? subcategorySort : categorySort;
  const setSort = isSub ? setSubcategorySort : setCategorySort;
  const openCreate = isSub ? openCreateSubcategory : openCreateCategory;
  const edit = (row: Row) =>
    isSub ? handleEditSubcategory(row as Subcategory) : handleEditCategory(row);
  const remove = (row: Row) =>
    isSub
      ? handleDeleteSubcategory(row as Subcategory)
      : handleDeleteCategory(row);
  const productCount = (row: Row) =>
    (isSub
      ? taxonomyCounts.bySubcategory.get(row.id)
      : taxonomyCounts.byCategory.get(row.id)) || 0;

  const filtersActive =
    Boolean(query.trim()) || (isSub && excludedParents.length > 0);
  const clearFilters = () => {
    setQuery("");
    if (isSub) setExcludedParents([]);
  };

  const [view, chooseView] = useCatalogView(
    `aquacrm:catalog-${kind}-view`,
    "grid",
  );

  const { show: showImages, lightbox } = useImageLightbox();
  const photosOf = (row: Row) =>
    (row.photos || []).map((photo) => photo?.secure_url || "");

  const searchRef = useRef<HTMLInputElement>(null);
  // Cards settle in, and glide when search or filters change (useCardMotion).
  const gridRef = useRef<HTMLUListElement>(null);
  useCardMotion(gridRef);
  const anyDrawer =
    showProductModal ||
    showCategoryModal ||
    showSubcategoryModal ||
    Boolean(pendingConfirm);

  // "/" focuses search and "N" adds one (not while typing, with modifiers,
  // or while a drawer or dialog is open).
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
        searchRef.current?.focus();
      } else if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        openCreate();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [anyDrawer, openCreate]);

  // The parent pill picks one category (or all); the shared state keeps the
  // classic "excluded parents" list.
  const allParents = parentFilterOptions.map((option) => option.value);
  const includedParents = allParents.filter(
    (value) => !excludedParents.includes(value),
  );
  const parentPick =
    excludedParents.length === 0
      ? ""
      : includedParents.length === 1
        ? includedParents[0]
        : "__mixed";

  const actions: AquaTableAction<Row>[] = [
    { label: "Edit", icon: <Edit2 aria-hidden="true" />, onClick: edit },
    {
      label: "Delete",
      icon: <Trash2 aria-hidden="true" />,
      onClick: remove,
      tone: "danger",
    },
  ];

  const columns: AquaTableColumn<Row>[] = [
    {
      key: "title",
      header: "Title",
      wrap: true,
      headerClassName: "min-w-[14rem]",
      render: (row) => {
        return (
          <span className="ncat-product">
            <ZoomThumb
              images={photosOf(row)}
              title={row.title || `Untitled ${copy.noun}`}
              onOpen={showImages}
              fallback={<Layers aria-hidden="true" />}
            />
            <span className="ni-cell-stack">
              <strong>{row.title || `Untitled ${copy.noun}`}</strong>
              {row.description && (
                <span className="ni-muted ncat-desc">{row.description}</span>
              )}
            </span>
          </span>
        );
      },
      sortValue: (row) => (row.title || "").toLowerCase(),
    },
    ...(isSub
      ? [
          {
            key: "category_id",
            header: "Category",
            render: (row: Row) =>
              categoryTitle(row.category_id) || (
                <span className="ni-muted">No parent</span>
              ),
            sortValue: (row: Row) =>
              categoryTitle(row.category_id).toLowerCase(),
          },
        ]
      : []),
    {
      key: "products",
      header: "Products",
      align: "right",
      render: (row) => inr(productCount(row)),
      sortValue: (row) => productCount(row),
    },
    {
      key: "keywords",
      header: "Keywords",
      wrap: true,
      render: (row) => {
        const words = keywordList(row.keywords);
        if (!words.length) return <span className="ni-muted">—</span>;
        return (
          <span className="ncat-keywords">
            {words.slice(0, 4).map((word) => (
              <span key={word} className="ni-chip">
                {word}
              </span>
            ))}
            {words.length > 4 && (
              <span className="ni-muted">+{words.length - 4}</span>
            )}
          </span>
        );
      },
    },
  ];

  const renderRowActions = (row: Row) => (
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

  return (
    <section className="ni" aria-labelledby="ncat-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="ncat-title" className="ni-title">
            {copy.title}
          </h1>
          <p className="ni-lede">{copy.lede}</p>
        </div>
        <div className="ni-head-actions">
          <button
            type="button"
            className="nui-pill-btn is-primary"
            onClick={openCreate}
          >
            <Plus aria-hidden="true" /> {copy.add} <kbd>N</kbd>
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

      <div
        className="ni-filterbar"
        role="group"
        aria-label={`Find ${copy.plural}`}
      >
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={copy.search}
            aria-label={`Search ${copy.plural}`}
            aria-keyshortcuts="/"
          />
          {!query && <kbd aria-hidden="true">/</kbd>}
        </label>
        <div className="ni-filters">
          {isSub && (
            <label className={`ni-filter${parentPick ? " is-active" : ""}`}>
              <span className="ni-filter-label">Category:</span>
              <select
                value={parentPick}
                disabled={parentFilterOptions.length === 0}
                onChange={(event) => {
                  const value = event.target.value;
                  setExcludedParents(
                    value ? allParents.filter((other) => other !== value) : [],
                  );
                }}
              >
                <option value="">All categories</option>
                {parentPick === "__mixed" && (
                  <option value="__mixed">Several</option>
                )}
                {parentFilterOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" />
            </label>
          )}
          <label className="ni-filter">
            <span className="ni-filter-label">Sort:</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as TaxonomySort)}
            >
              {TAXONOMY_SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          <CatalogViewSwitch
            view={view}
            onChange={chooseView}
            label={`${copy.title} view`}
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

      {filtersActive && (
        <div className="ncat-result" aria-live="polite">
          <span>
            Showing {rows.length} of {all.length}{" "}
            {all.length === 1 ? copy.noun : copy.plural}
          </span>
          <button
            type="button"
            className="ni-row-action"
            onClick={clearFilters}
          >
            <FilterX aria-hidden="true" /> Clear filters
          </button>
        </div>
      )}

      {view === "table" ? (
        <AquaGenericTable
          cardView={false}
          heading={copy.title}
          subHeading={`${inr(rows.length)} ${rows.length === 1 ? copy.noun : copy.plural} · select a row to edit it`}
          columns={columns}
          data={rows}
          isLoading={loading && !all.length}
          emptyMessage={
            all.length
              ? `No ${copy.plural} match these filters`
              : `No ${copy.plural} yet`
          }
          emptyHint={
            all.length
              ? "Clear the filters to see them all."
              : `Add your first ${copy.noun}.`
          }
          onRowClick={edit}
          actions={actions}
          rowFooter={renderRowActions}
          getRowId={(row) => row.id}
          pageSizeOptions={[25, 50, 100]}
        />
      ) : loading && !all.length ? (
        <ul
          className="ncat-grid"
          aria-busy="true"
          aria-label={`Loading ${copy.plural}`}
        >
          {Array.from({ length: 8 }, (_, index) => (
            <li key={index} className="ncat-card is-skeleton is-short" />
          ))}
        </ul>
      ) : rows.length === 0 ? (
        <div className="ncat-empty">
          <Layers aria-hidden="true" />
          <h2>
            {all.length
              ? `No ${copy.plural} match these filters`
              : `No ${copy.plural} yet`}
          </h2>
          {all.length ? (
            <button
              type="button"
              className="ni-row-action"
              onClick={clearFilters}
            >
              <FilterX aria-hidden="true" /> Clear filters
            </button>
          ) : (
            <p>Add your first {copy.noun}.</p>
          )}
        </div>
      ) : (
        <ul ref={gridRef} className="ncat-grid" aria-label={copy.title}>
          {rows.map((row) => {
            const url = row.photos?.[0]?.secure_url;
            const words = keywordList(row.keywords);
            const count = productCount(row);
            const name = row.title || `Untitled ${copy.noun}`;
            return (
              <li key={row.id} className="ncat-card">
                <button
                  type="button"
                  className="ncat-card-main"
                  onClick={() => edit(row)}
                  aria-label={`Edit ${name}`}
                >
                  <span className="ncat-thumb is-large">
                    {url ? (
                      <img src={url} alt="" loading="lazy" decoding="async" />
                    ) : (
                      <Layers aria-hidden="true" />
                    )}
                  </span>
                  <strong className="ncat-card-title">{name}</strong>
                  {isSub && (
                    <span className="ni-muted ncat-card-sub">
                      {categoryTitle(row.category_id) || "No parent"}
                    </span>
                  )}
                  {row.description && (
                    <span className="ni-muted ncat-card-desc">
                      {row.description}
                    </span>
                  )}
                  <span className="ncat-card-chips">
                    <span className={`ni-chip${count ? " is-info" : ""}`}>
                      {inr(count)} product
                      {count === 1 ? "" : "s"}
                    </span>
                    {words.slice(0, 3).map((word) => (
                      <span key={word} className="ni-chip">
                        {word}
                      </span>
                    ))}
                    {words.length > 3 && (
                      <span className="ni-muted">+{words.length - 3}</span>
                    )}
                  </span>
                </button>
                <ZoomButton
                  images={photosOf(row)}
                  title={name}
                  onOpen={showImages}
                />
                <div className="ncat-card-actions">
                  <button
                    type="button"
                    className="ni-row-action"
                    onClick={() => edit(row)}
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    <Edit2 aria-hidden="true" /> Edit
                  </button>
                  <button
                    type="button"
                    className="ni-icon-btn ncat-delete"
                    aria-label={`Delete ${name}`}
                    title="Delete"
                    onClick={() => remove(row)}
                  >
                    <Trash2 aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <CatalogDialogs s={s} />
      {lightbox}
    </section>
  );
}
