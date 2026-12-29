import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  ChevronDown,
  Edit2,
  FilterX,
  RefreshCw,
  Search,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import ProductArEditor from "../../components/modular/products/ar/ProductArEditor";
import SidebarDialog from "../../components/ui/SidebarDialog";
import useHoldHeight from "../../components/ui/useHoldHeight";
import { useToast } from "../../components/Toast";
import {
  productArService,
  type ArItem,
  type ArOverview,
} from "../../services/productArService";
import {
  AR_STATUS,
  arCategories,
  canRequestModel,
  fileSize,
  filterArItems,
  isDoubtfulSize,
  placementLabel,
  sizeText,
} from "../../utils/productAr";
import { inr } from "../../utils/intlCache";
import "../billing/invoicesScreen.css";
import "./catalogScreens.css";

const EMPTY = { search: "", category: "", status: "" };

/** Catalog → AR & 3D models: what is ready, what is missing, and the editor. */
export default function ArModelsScreen({
  service = productArService,
}: {
  service?: typeof productArService;
}) {
  const { showToast } = useToast();
  const [data, setData] = useState<ArOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState(EMPTY);
  const [selected, setSelected] = useState<Set<string | number>>(new Set());
  const [editing, setEditing] = useState<ArItem | null>(null);
  const [requesting, setRequesting] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latest.current;
    setLoading(true);
    const result = await service.overview();
    if (request !== latest.current) return;
    setLoading(false);
    setError(result.data ? "" : result.error || "Could not load AR models.");
    if (result.data) setData(result.data);
  }, [service]);
  useEffect(() => {
    void load();
    return () => {
      latest.current += 1;
    };
  }, [load]);

  const items = useMemo(() => data?.items ?? [], [data]);
  const visible = useMemo(
    () => filterArItems(items, filters),
    [items, filters],
  );
  const categories = useMemo(() => arCategories(items), [items]);
  const filtered = Boolean(
    filters.search || filters.category || filters.status,
  );
  // Only rows on screen count, so nothing hidden is ever requested.
  const eligible = visible.filter(
    (item) => selected.has(item.productId) && canRequestModel(item),
  );
  const resultsRef = useHoldHeight<HTMLDivElement>(JSON.stringify(filters));
  const set = (patch: Partial<typeof EMPTY>) =>
    setFilters((current) => ({ ...current, ...patch }));

  const requestModels = async () => {
    setRequesting(true);
    const result = await service.requestGeneration(
      eligible.map((item) => item.productId),
    );
    setRequesting(false);
    if (!result.data) {
      showToast(result.error || "The models were not requested.", "error");
      return;
    }
    const accepted = result.data.filter((entry) => entry.accepted).length;
    const refused = result.data.length - accepted;
    showToast(
      `${accepted} model${accepted === 1 ? "" : "s"} requested${refused ? `, ${refused} refused` : ""}.`,
      accepted ? "success" : "error",
    );
    setSelected(new Set());
    void load();
  };

  const s = data?.summary;
  const stats: [string, string, string?][] = [
    ["Products", inr(s?.total ?? 0)],
    ["Size verified", inr(s?.dimensionsComplete ?? 0), "is-good"],
    ["Size missing", inr(s?.dimensionsMissing ?? 0)],
    ["With a model", inr(s?.modelsGenerated ?? 0)],
    ["To review", inr(s?.pendingReview ?? 0)],
    ["Live", inr(s?.enabled ?? 0), "is-good"],
    ["Blocked", inr(s?.blocked ?? 0), s?.blocked ? "is-warn" : ""],
    ["Storage", fileSize(s?.storageBytes)],
  ];

  const fileCell = (asset: ArItem["glb"]) =>
    asset ? fileSize(asset.bytes) : <span className="ni-muted">None</span>;

  const columns: AquaTableColumn<ArItem>[] = [
    {
      key: "title",
      header: "Product",
      wrap: true,
      headerClassName: "min-w-[16rem]",
      sortValue: (row) => row.title.toLowerCase(),
      render: (row) => (
        <span className="ncat-product">
          <span className="ncat-thumb">
            {row.photo ? (
              <img src={row.photo} alt="" loading="lazy" decoding="async" />
            ) : (
              <Box aria-hidden="true" />
            )}
          </span>
          <span className="ni-cell-stack">
            <strong>{row.title}</strong>
            <span className="ni-muted">
              {[row.sku, row.category].filter(Boolean).join(", ")}
            </span>
            {row.subCategoryMismatch && (
              <span className="ni-muted">
                Check subcategory: {row.subCategory}
              </span>
            )}
          </span>
        </span>
      ),
    },
    {
      key: "dimensionsMm",
      header: "Size (L × W × H)",
      render: (row) =>
        row.dimensionsMm ? (
          <span className="ni-cell-stack">
            <span>{sizeText(row.dimensionsMm)}</span>
            {!row.dimensionsVerified && (
              <span className="ni-muted">Not verified</span>
            )}
          </span>
        ) : row.catalogueDimensions?.dimensionsMm ? (
          <span className="ni-cell-stack">
            <span>{sizeText(row.catalogueDimensions.dimensionsMm)}</span>
            <span className="ni-muted">
              {isDoubtfulSize(row.catalogueDimensions)
                ? "In description, check the unit"
                : "In description, not verified"}
            </span>
          </span>
        ) : (
          <span className="ni-muted">Missing</span>
        ),
    },
    {
      key: "placement",
      header: "Placed on",
      render: (row) =>
        placementLabel(row.placement) || (
          <span className="ni-muted">Not set</span>
        ),
    },
    { key: "glb", header: "GLB", render: (row) => fileCell(row.glb) },
    { key: "usdz", header: "USDZ", render: (row) => fileCell(row.usdz) },
    {
      key: "modelVersion",
      header: "Version",
      align: "right",
      render: (row) => row.modelVersion || <span className="ni-muted">0</span>,
      sortValue: (row) => row.modelVersion,
    },
    {
      key: "status",
      header: "Readiness",
      render: (row) => (
        <span className={`ni-chip ${AR_STATUS[row.status].tone}`}>
          {AR_STATUS[row.status].label}
        </span>
      ),
      sortValue: (row) => AR_STATUS[row.status].label,
    },
    {
      key: "enabled",
      header: "On website",
      render: (row) => (row.status === "ar_enabled" ? "Yes" : "No"),
    },
  ];

  const pill = (
    label: string,
    value: string,
    options: { value: string; label: string }[],
    onChange: (value: string) => void,
  ) => (
    <label className={`ni-filter${value ? " is-active" : ""}`}>
      <span className="ni-filter-label">{label}:</span>
      <select
        // Fixed width: choosing a longer option must not move its neighbours.
        style={{ width: "10rem" }}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">All</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" />
    </label>
  );

  return (
    <section className="ni" aria-labelledby="nar-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nar-title" className="ni-title">
            AR and 3D models
          </h1>
          <p className="ni-lede">
            Lets customers see a product at its real size in their home. Nothing
            goes live until you approve the model and turn it on.
          </p>
        </div>
        <div className="ni-head-actions">
          <button
            type="button"
            className="nui-pill-btn is-primary"
            disabled={!eligible.length || requesting}
            onClick={() => void requestModels()}
            title="Select products with a verified size first"
          >
            <Box aria-hidden="true" /> Request models
            <span
              className="tabular-nums"
              style={{ minWidth: "2ch", textAlign: "right" }}
            >
              {eligible.length}
            </span>
          </button>
        </div>
      </header>

      <ul className="ni-stats is-4" aria-label="AR summary">
        {stats.map(([label, value, tone = ""]) => (
          <li key={label} className="ni-stat">
            <p className="ni-stat-label">{label}</p>
            <p className={`ni-stat-value ${tone}`}>{data ? value : "…"}</p>
          </li>
        ))}
      </ul>

      {error && (
        <div className="ncat-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="ni-row-action"
            onClick={() => void load()}
          >
            Try again
          </button>
        </div>
      )}

      <div className="ni-filterbar" role="group" aria-label="Find products">
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            type="search"
            value={filters.search}
            onChange={(event) => set({ search: event.target.value })}
            placeholder="Product, SKU or brand"
            aria-label="Search products"
          />
        </label>
        <div className="ni-filters">
          {pill("Category", filters.category, categories, (category) =>
            set({ category }),
          )}
          {pill(
            "Readiness",
            filters.status,
            Object.entries(AR_STATUS).map(([value, { label }]) => ({
              value,
              label,
            })),
            (status) => set({ status }),
          )}
          <button
            type="button"
            className="ni-icon-btn"
            onClick={() => setFilters(EMPTY)}
            disabled={!filtered}
            aria-label="Clear filters"
            title="Clear filters"
          >
            <FilterX aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ni-icon-btn"
            onClick={() => void load()}
            disabled={loading}
            aria-label="Refresh AR models"
            title="Refresh AR models"
          >
            <RefreshCw
              aria-hidden="true"
              className={loading ? "ni-spin" : undefined}
            />
          </button>
        </div>
      </div>

      <div ref={resultsRef}>
        <AquaGenericTable
          heading="Products"
          viewKey="ar-models"
          subHeading={`${inr(visible.length)} of ${inr(items.length)}`}
          columns={columns}
          data={visible}
          isLoading={loading && !data}
          emptyMessage={
            items.length ? "No products match these filters" : "No products yet"
          }
          emptyHint={
            items.length ? "Clear the filters to see every product." : ""
          }
          onRowClick={setEditing}
          actions={[
            {
              label: "Edit AR",
              icon: <Edit2 aria-hidden="true" />,
              onClick: setEditing,
            },
          ]}
          getRowId={(row) => row.productId}
          selectedRowIds={selected}
          onSelectionChange={setSelected}
          pageSizeOptions={[10, 25, 50]}
        />
      </div>

      <SidebarDialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.title || "AR settings"}
        description="AR and 3D model"
        size="lg"
        widthStorageKey="aquacrm:product-ar-width"
      >
        {editing && (
          <ProductArEditor
            key={editing.productId}
            productId={editing.productId}
            service={service}
            onChanged={() => void load()}
          />
        )}
      </SidebarDialog>
    </section>
  );
}
