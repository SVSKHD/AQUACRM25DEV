import type {
  ArDimensions,
  ArItem,
  ArStatus,
} from "../services/productArService";

type Tone = "" | "is-good" | "is-warn" | "is-bad" | "is-info";

export const AR_STATUS: Record<ArStatus, { label: string; tone: Tone }> = {
  pending_dimensions: { label: "Needs dimensions", tone: "is-warn" },
  pending_references: { label: "Needs photos", tone: "is-warn" },
  ready_for_generation: { label: "Ready for a model", tone: "is-info" },
  generating: { label: "Model requested", tone: "is-info" },
  pending_validation: { label: "Needs fixes", tone: "is-warn" },
  ready_for_approval: { label: "Ready to approve", tone: "is-info" },
  ar_enabled: { label: "Live", tone: "is-good" },
  disabled: { label: "Approved, off", tone: "" },
  failed: { label: "Failed", tone: "is-bad" },
};

export const PLACEMENTS = [
  { value: "wall", label: "Wall" },
  { value: "floor", label: "Floor" },
  { value: "counter", label: "Countertop" },
  { value: "under_counter", label: "Under counter" },
];
export const SOURCES = [
  { value: "catalogue", label: "Product description" },
  { value: "manufacturer", label: "Manufacturer document" },
  { value: "measured", label: "Measured by us" },
  { value: "other", label: "Other" },
];

export const placementLabel = (value: string | null) =>
  PLACEMENTS.find((option) => option.value === value)?.label || "";

export const sizeText = (d: ArDimensions | null | undefined) =>
  d ? `${d.length} × ${d.width} × ${d.height} mm` : "";

/** The description has a size that is impossible, e.g. cm written as mm. */
export const isDoubtfulSize = (catalogue: ArItem["catalogueDimensions"]) =>
  Boolean(catalogue?.dimensionsMm && catalogue.issues?.length);

export const fileSize = (bytes = 0) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.round(bytes / 1024)} KB`;

/** A model can be requested once the size is verified and none is on its way. */
export const canRequestModel = (item: ArItem) =>
  Boolean(item.dimensionsMm) &&
  item.dimensionsVerified &&
  item.status !== "generating";

export interface ArFilters {
  search: string;
  category: string;
  status: string;
}

export const filterArItems = (items: ArItem[], filters: ArFilters) => {
  const needle = filters.search.trim().toLowerCase();
  return items.filter(
    (item) =>
      (!filters.category || item.categoryId === filters.category) &&
      (!filters.status || item.status === filters.status) &&
      (!needle ||
        [item.title, item.sku, item.brand, item.slug].some((field) =>
          String(field || "")
            .toLowerCase()
            .includes(needle),
        )),
  );
};

export const arCategories = (items: ArItem[]) => {
  const found = new Map<string, string>();
  items.forEach((item) => {
    if (item.categoryId) found.set(item.categoryId, item.category || "Other");
  });
  return [...found]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
};
