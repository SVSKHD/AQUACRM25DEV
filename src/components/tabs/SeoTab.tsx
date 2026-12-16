import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Pencil,
  Plus,
  RefreshCw,
  SearchCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import TabInnerContent from "../Layout/tabInnerlayout";
import { useToast } from "../Toast";
import {
  LiquidButton,
  LiquidCheckbox,
  LiquidDropdown,
  LiquidInput,
  LiquidPanel,
  LiquidTextarea,
} from "../ui/liquid";
import ResizableFloatingSidebar from "../ui/ResizableFloatingSidebar";
import ClaudeFillDialog from "../modular/seo/ClaudeFillDialog";
import { validateSeoPayload } from "../../utils/seoValidation";
import { saveSeoSuggestions } from "../../services/seoClaudeSave";
import {
  filledText,
  pickClaudeFillTargets,
  type ClaudeFillItem,
  type ClaudeFillTarget,
} from "../../utils/seoClaudeFill";
import {
  seoMappingService,
  STATIC_SEO_PAGES,
  type SeoCatalogItem,
  type SeoEntityType,
  type SeoRecord,
} from "../../services/seoMappingService";

type CoverageItem = SeoCatalogItem & { type: SeoEntityType };

const ENTITY_LABELS: Record<SeoEntityType, string> = {
  static: "Static page",
  product: "Product",
  category: "Category",
  subcategory: "Subcategory",
  blog: "Blog",
};

const SEO_STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "missing", label: "Needs SEO" },
  { value: "incomplete", label: "Incomplete" },
  { value: "complete", label: "Complete" },
];

const ENTITY_TYPE_OPTIONS = Object.entries(ENTITY_LABELS).map(
  ([value, label]) => ({ value, label }),
);

const inferType = (pageKey = ""): SeoEntityType => {
  if (pageKey.startsWith("product.")) return "product";
  if (pageKey.startsWith("category.")) return "category";
  if (pageKey.startsWith("subcategory.")) return "subcategory";
  if (pageKey.startsWith("blog.")) return "blog";
  return "static";
};

const blankRecord = (): SeoRecord => ({
  pageKey: "",
  route: "",
  title: "",
  description: "",
  keywords: [],
  canonicalUrl: "",
  robots: "index,follow",
  ogTitle: "",
  ogDescription: "",
  ogImage: "",
  twitterTitle: "",
  twitterDescription: "",
  twitterImage: "",
  schemaJson: null,
  active: true,
});

const normalizeSeoKeywords = (value: string) => [
  ...new Set(
    value
      .split(/[\n\r,]+/)
      .map((item) => item.trim())
      .filter(Boolean),
  ),
];

const recommendationRecord = (item: SeoCatalogItem): SeoRecord => ({
  ...blankRecord(),
  ...(item.recommendation || {}),
  pageKey: item.pageKey,
  route: item.route,
  canonicalUrl:
    item.recommendation?.canonicalUrl ||
    `https://aquakart.co.in${item.route === "/" ? "" : item.route}`,
});

const recommendationSchemaText = (item?: SeoCatalogItem | null) =>
  item?.recommendation?.schemaJson
    ? JSON.stringify(item.recommendation.schemaJson, null, 2)
    : "";

type SeoDeepLinkPrefill = {
  target: string;
  values: Partial<SeoRecord>;
  schemaText?: string;
  hasFieldOverrides: boolean;
};

const cleanDeepLinkValue = (value: string | null) => {
  const trimmed = String(value || "").trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
};

const firstSearchParam = (
  searchParams: URLSearchParams,
  names: string[],
): string | undefined => {
  for (const name of names) {
    if (!searchParams.has(name)) continue;
    return cleanDeepLinkValue(searchParams.get(name));
  }
  return undefined;
};

const parseBooleanSearchParam = (value?: string) => {
  if (value === undefined) return undefined;
  if (["1", "true", "yes", "on"].includes(value.toLowerCase())) return true;
  if (["0", "false", "no", "off"].includes(value.toLowerCase())) return false;
  return undefined;
};

const readSeoDeepLinkPrefill = (
  searchParams: URLSearchParams,
): SeoDeepLinkPrefill | null => {
  const target = firstSearchParam(searchParams, [
    "pageKey",
    "key",
    "route",
    "path",
  ]);

  if (!target) return null;

  const title = firstSearchParam(searchParams, ["title", "seoTitle"]);
  const description = firstSearchParam(searchParams, [
    "description",
    "metaDescription",
  ]);
  const keywordsRaw = firstSearchParam(searchParams, ["keywords", "keyword"]);
  const canonicalUrl = firstSearchParam(searchParams, [
    "canonicalUrl",
    "canonical",
  ]);
  const robots = firstSearchParam(searchParams, ["robots"]);
  const ogTitle = firstSearchParam(searchParams, ["ogTitle"]);
  const ogDescription = firstSearchParam(searchParams, ["ogDescription"]);
  const ogImage = firstSearchParam(searchParams, ["ogImage", "image"]);
  const twitterTitle = firstSearchParam(searchParams, ["twitterTitle"]);
  const twitterDescription = firstSearchParam(searchParams, [
    "twitterDescription",
  ]);
  const twitterImage = firstSearchParam(searchParams, ["twitterImage"]);
  const schemaText = firstSearchParam(searchParams, ["schemaJson", "schema"]);
  const active = parseBooleanSearchParam(
    firstSearchParam(searchParams, ["active"]),
  );

  const values: Partial<SeoRecord> = {};
  if (title !== undefined) values.title = title;
  if (description !== undefined) values.description = description;
  if (keywordsRaw !== undefined) {
    values.keywords = normalizeSeoKeywords(keywordsRaw);
  }
  if (canonicalUrl !== undefined) values.canonicalUrl = canonicalUrl;
  if (robots !== undefined) values.robots = robots;
  if (ogTitle !== undefined) values.ogTitle = ogTitle;
  if (ogDescription !== undefined) values.ogDescription = ogDescription;
  if (ogImage !== undefined) values.ogImage = ogImage;
  if (twitterTitle !== undefined) values.twitterTitle = twitterTitle;
  if (twitterDescription !== undefined) {
    values.twitterDescription = twitterDescription;
  }
  if (twitterImage !== undefined) values.twitterImage = twitterImage;
  if (active !== undefined) values.active = active;

  return {
    target,
    values,
    schemaText,
    hasFieldOverrides:
      Object.keys(values).length > 0 || schemaText !== undefined,
  };
};

const normalizeDeepLinkTarget = (value: string) =>
  cleanDeepLinkValue(value).replace(/\s+/g, " ").trim().toLowerCase();

const findDeepLinkTarget = (
  items: CoverageItem[],
  rawTarget: string,
): CoverageItem | null => {
  const target = normalizeDeepLinkTarget(rawTarget);
  const routeTarget = target.startsWith("/") ? target : `/${target}`;
  const keyTarget = target.replace(/^\/+/, "");

  return (
    items.find((item) => {
      const pageKey = item.pageKey.toLowerCase();
      const route = item.route.toLowerCase();
      const id = String(item.id || "").toLowerCase();
      const label = normalizeDeepLinkTarget(item.label || "");
      return (
        pageKey === keyTarget ||
        id === keyTarget ||
        label === target ||
        route === routeTarget ||
        route.replace(/^\/+/, "") === keyTarget
      );
    }) || null
  );
};

const SEO_DEEP_LINK_PARAMS = [
  "pageKey",
  "key",
  "route",
  "path",
  "title",
  "seoTitle",
  "description",
  "metaDescription",
  "keywords",
  "keyword",
  "canonicalUrl",
  "canonical",
  "robots",
  "ogTitle",
  "ogDescription",
  "ogImage",
  "image",
  "twitterTitle",
  "twitterDescription",
  "twitterImage",
  "schemaJson",
  "schema",
  "active",
];

const SEO_DRAFT_STORAGE_KEY = "aquacrm:seo-editor-drafts:v1";

type StoredSeoDraft = {
  key: string;
  savedAt: string;
  editingId?: string;
  editingPageKey?: string;
  entityType: SeoEntityType;
  selectedTargetId: string;
  draft: SeoRecord;
  schemaText: string;
};

type StoredSeoDraftCollection = {
  activeKey: string | null;
  drafts: Record<string, StoredSeoDraft>;
};

const emptyDraftCollection = (): StoredSeoDraftCollection => ({
  activeKey: null,
  drafts: {},
});

const readSeoDraftCollection = (): StoredSeoDraftCollection => {
  if (typeof window === "undefined") return emptyDraftCollection();

  try {
    const raw = window.localStorage.getItem(SEO_DRAFT_STORAGE_KEY);
    if (!raw) return emptyDraftCollection();

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return emptyDraftCollection();
    }

    return {
      activeKey: typeof parsed.activeKey === "string" ? parsed.activeKey : null,
      drafts:
        parsed.drafts && typeof parsed.drafts === "object" ? parsed.drafts : {},
    };
  } catch {
    window.localStorage.removeItem(SEO_DRAFT_STORAGE_KEY);
    return emptyDraftCollection();
  }
};

const writeSeoDraftCollection = (collection: StoredSeoDraftCollection) => {
  if (typeof window === "undefined") return false;

  try {
    window.localStorage.setItem(
      SEO_DRAFT_STORAGE_KEY,
      JSON.stringify(collection),
    );
    return true;
  } catch {
    return false;
  }
};

const seoDraftKey = ({
  editing,
  draft,
  entityType,
  selectedTargetId,
}: {
  editing: SeoRecord | null;
  draft: SeoRecord;
  entityType: SeoEntityType;
  selectedTargetId: string;
}) => {
  if (editing?._id) return `record:${editing._id}`;
  if (draft.pageKey) return `page:${draft.pageKey}`;
  if (selectedTargetId) {
    return `target:${entityType}:${selectedTargetId}`;
  }
  return `new:${entityType}`;
};

const normalizeRows = (response: any): SeoRecord[] =>
  Array.isArray(response?.data?.data) ? response.data.data : [];

const seoMissingFields = (record?: SeoRecord) => {
  if (!record) return ["SEO record"];
  const missing: string[] = [];
  if (!record.title?.trim()) missing.push("title");
  if (!record.description?.trim()) missing.push("description");
  if (!record.canonicalUrl?.trim()) missing.push("canonical");
  if (!record.robots?.trim()) missing.push("robots");
  if (!record.ogTitle?.trim()) missing.push("OG title");
  if (!record.ogDescription?.trim()) missing.push("OG description");
  if (!record.ogImage?.trim()) missing.push("OG image");
  if (!record.schemaJson) missing.push("schema");
  if (record.active === false) missing.push("disabled");
  return missing;
};

const statusLabel = (record?: SeoRecord): ClaudeFillTarget["status"] => {
  if (!record) return "NEEDS SEO";
  return seoMissingFields(record).length ? "INCOMPLETE" : "COMPLETE";
};

const merchantMissingFields = (product: any) => {
  const missing: string[] = [];
  if (!product?.title) missing.push("title");
  if (!Number(product?.price)) missing.push("price");
  if (!product?.brand) missing.push("brand");
  if (!product?.slug && !product?._id) missing.push("URL");
  if (!Array.isArray(product?.photos) || !product.photos[0]?.secure_url) {
    missing.push("image");
  }
  if (product?.identifierExists !== false && !product?.gtin && !product?.mpn) {
    missing.push("GTIN/MPN");
  }
  if (!product?.googleProductCategory) missing.push("Google category");
  if (product?.merchantEnabled === false) missing.push("feed disabled");
  return missing;
};

/** Classic: TabInnerContent. New UI (/app): the left-aligned new-UI header. */
function SeoFrame({
  layout,
  children,
}: {
  layout: "classic" | "newui";
  children: ReactNode;
}) {
  const description =
    "Review prefilled SEO recommendations for every storefront page, product, category, subcategory and blog.";
  if (layout !== "newui")
    return (
      <TabInnerContent
        title="SEO & Indexing Control Center"
        description={description}
      >
        {children}
      </TabInnerContent>
    );
  return (
    <section className="ni" aria-labelledby="nseo-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nseo-title" className="ni-title">
            SEO control
          </h1>
          <p className="ni-lede">{description}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

export default function SeoTab({
  layout = "classic",
}: {
  /** "newui": the /app header; everything below is the same. */
  layout?: "classic" | "newui";
} = {}) {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [records, setRecords] = useState<SeoRecord[]>([]);
  const [fullCatalog, setFullCatalog] = useState<CoverageItem[]>([]);
  const [merchantProducts, setMerchantProducts] = useState<any[]>([]);
  const [recommendationSource, setRecommendationSource] = useState<{
    connected: boolean;
    count: number;
    error?: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<
    "all" | "missing" | "incomplete" | "complete"
  >("all");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SeoRecord | null>(null);
  const [entityType, setEntityType] = useState<SeoEntityType>("static");
  const [catalog, setCatalog] = useState<SeoCatalogItem[]>(STATIC_SEO_PAGES);
  const [selectedTargetId, setSelectedTargetId] = useState("");
  const [draft, setDraft] = useState<SeoRecord>(blankRecord());
  const [schemaText, setSchemaText] = useState("");
  const [importJsonText, setImportJsonText] = useState("");
  const [bulkImportJsonText, setBulkImportJsonText] = useState("");
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkImportResult, setBulkImportResult] = useState<{
    total: number;
    saved: number;
    failed: Array<{ pageKey: string; error: string }>;
  } | null>(null);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [claudeTargets, setClaudeTargets] = useState<ClaudeFillTarget[] | null>(
    null,
  );
  const draftRestoreAttemptedRef = useRef(false);
  const deepLinkAppliedRef = useRef(false);
  const activeDraftKeyRef = useRef<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [seoResponse, catalogItems, products, sourceStatus] =
        await Promise.all([
          seoMappingService.listSeo(1, ""),
          seoMappingService.loadFullCatalog(),
          seoMappingService.loadMerchantProducts(),
          seoMappingService.getRecommendationSourceStatus(),
        ]);

      if (seoResponse.error) {
        showToast(seoResponse.error, "error");
        return;
      }

      setRecords(normalizeRows(seoResponse));
      setFullCatalog(catalogItems);
      setMerchantProducts(products);
      setRecommendationSource(sourceStatus);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Unable to load SEO coverage",
        "error",
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const recordByKey = useMemo(
    () => new Map(records.map((record) => [record.pageKey, record])),
    [records],
  );

  const coverage = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fullCatalog.filter((item) => {
      const record = recordByKey.get(item.pageKey);
      const status = statusLabel(record);
      const matchesSearch =
        !q ||
        item.label.toLowerCase().includes(q) ||
        item.pageKey.toLowerCase().includes(q) ||
        item.route.toLowerCase().includes(q) ||
        record?.title?.toLowerCase().includes(q);

      if (!matchesSearch) return false;
      if (filter === "missing") return status === "NEEDS SEO";
      if (filter === "incomplete") return status === "INCOMPLETE";
      if (filter === "complete") return status === "COMPLETE";
      return true;
    });
  }, [filter, fullCatalog, recordByKey, search]);

  const summary = useMemo(() => {
    const statuses = fullCatalog.map((item) =>
      statusLabel(recordByKey.get(item.pageKey)),
    );
    return {
      total: statuses.length,
      complete: statuses.filter((s) => s === "COMPLETE").length,
      incomplete: statuses.filter((s) => s === "INCOMPLETE").length,
      missing: statuses.filter((s) => s === "NEEDS SEO").length,
    };
  }, [fullCatalog, recordByKey]);

  const setTargetType = (type: SeoEntityType, selectedPageKey = "") => {
    const items = fullCatalog
      .filter((item) => item.type === type)
      .map(({ type: _type, ...item }) => item);
    setEntityType(type);
    setCatalog(type === "static" && !items.length ? STATIC_SEO_PAGES : items);

    if (selectedPageKey) {
      const selected = items.find((item) => item.pageKey === selectedPageKey);
      setSelectedTargetId(selected?.id || "");
    } else {
      setSelectedTargetId("");
    }
  };

  useEffect(() => {
    if (loading || deepLinkAppliedRef.current) return;

    const prefill = readSeoDeepLinkPrefill(searchParams);
    if (!prefill) return;

    const target = findDeepLinkTarget(fullCatalog, prefill.target);
    deepLinkAppliedRef.current = true;

    if (!target) {
      showToast(
        `SEO review link target "${prefill.target}" was not found`,
        "error",
      );
      return;
    }

    // A deliberate URL review link must win over any browser-saved draft.
    draftRestoreAttemptedRef.current = true;
    const existing = recordByKey.get(target.pageKey) || null;
    const baseDraft = existing
      ? { ...blankRecord(), ...existing }
      : recommendationRecord(target);

    setEditing(existing);
    setDraft({
      ...baseDraft,
      ...prefill.values,
      pageKey: target.pageKey,
      route: target.route,
      canonicalUrl:
        prefill.values.canonicalUrl ||
        baseDraft.canonicalUrl ||
        `https://aquakart.co.in${target.route === "/" ? "" : target.route}`,
    });
    setSchemaText(
      prefill.schemaText !== undefined
        ? prefill.schemaText
        : existing?.schemaJson
          ? JSON.stringify(existing.schemaJson, null, 2)
          : recommendationSchemaText(target),
    );
    setDraftSavedAt(null);
    activeDraftKeyRef.current = null;
    setTargetType(target.type, target.pageKey);
    setFormOpen(true);

    showToast(
      prefill.hasFieldOverrides
        ? "SEO form prefilled from review link"
        : "SEO page opened from review link",
      "success",
    );
  }, [fullCatalog, loading, recordByKey, searchParams, showToast]);

  useEffect(() => {
    if (loading || draftRestoreAttemptedRef.current) return;

    draftRestoreAttemptedRef.current = true;
    const collection = readSeoDraftCollection();
    const activeDraft = collection.activeKey
      ? collection.drafts[collection.activeKey]
      : null;

    if (!activeDraft?.draft) return;

    const restoredType =
      activeDraft.entityType ||
      inferType(activeDraft.draft.pageKey || activeDraft.editingPageKey || "");

    const typeItems = fullCatalog
      .filter((item) => item.type === restoredType)
      .map(({ type: _type, ...item }) => item);

    const restoredCatalog =
      restoredType === "static" && !typeItems.length
        ? STATIC_SEO_PAGES
        : typeItems;

    const restoredTarget =
      restoredCatalog.find(
        (item) =>
          item.id === activeDraft.selectedTargetId ||
          item.pageKey === activeDraft.draft.pageKey,
      ) || null;

    const restoredEditing =
      records.find(
        (record) =>
          (activeDraft.editingId && record._id === activeDraft.editingId) ||
          (activeDraft.editingPageKey &&
            record.pageKey === activeDraft.editingPageKey),
      ) || null;

    setEntityType(restoredType);
    setCatalog(restoredCatalog);
    setSelectedTargetId(
      restoredTarget?.id || activeDraft.selectedTargetId || "",
    );
    setDraft({
      ...blankRecord(),
      ...activeDraft.draft,
    });
    setSchemaText(activeDraft.schemaText || "");
    setEditing(restoredEditing);
    setDraftSavedAt(activeDraft.savedAt || null);
    activeDraftKeyRef.current = activeDraft.key;
    setFormOpen(true);

    showToast("Unsaved SEO draft restored", "success");
  }, [fullCatalog, loading, records, showToast]);

  useEffect(() => {
    if (!formOpen || !draftRestoreAttemptedRef.current) return;

    const key = seoDraftKey({
      editing,
      draft,
      entityType,
      selectedTargetId,
    });
    const savedAt = new Date().toISOString();
    const collection = readSeoDraftCollection();

    collection.activeKey = key;
    collection.drafts[key] = {
      key,
      savedAt,
      editingId: editing?._id,
      editingPageKey: editing?.pageKey,
      entityType,
      selectedTargetId,
      draft,
      schemaText,
    };

    writeSeoDraftCollection(collection);
    activeDraftKeyRef.current = key;
    setDraftSavedAt(savedAt);
  }, [draft, editing, entityType, formOpen, schemaText, selectedTargetId]);

  const clearCurrentSeoDraft = () => {
    const collection = readSeoDraftCollection();
    const key =
      activeDraftKeyRef.current ||
      seoDraftKey({
        editing,
        draft,
        entityType,
        selectedTargetId,
      });

    const aliases = new Set([
      key,
      editing?._id ? `record:${editing._id}` : "",
      draft.pageKey ? `page:${draft.pageKey}` : "",
      selectedTargetId ? `target:${entityType}:${selectedTargetId}` : "",
      `new:${entityType}`,
    ]);

    aliases.forEach((alias) => {
      if (alias) delete collection.drafts[alias];
    });

    if (collection.activeKey && aliases.has(collection.activeKey)) {
      collection.activeKey = null;
    }

    writeSeoDraftCollection(collection);
    activeDraftKeyRef.current = null;
    setDraftSavedAt(null);
  };

  const clearSeoDeepLinkParams = () => {
    const nextParams = new URLSearchParams(searchParams);
    SEO_DEEP_LINK_PARAMS.forEach((name) => nextParams.delete(name));
    if (nextParams.toString() !== searchParams.toString()) {
      setSearchParams(nextParams, { replace: true });
    }
  };

  const discardAndClose = () => {
    clearCurrentSeoDraft();
    clearSeoDeepLinkParams();
    setFormOpen(false);
    setEditing(null);
    setDraft(blankRecord());
    setSchemaText("");
    setSelectedTargetId("");
  };

  const activateStoredDraft = (
    storedDraft: StoredSeoDraft,
    editingRecord: SeoRecord | null,
  ) => {
    const restoredType =
      storedDraft.entityType ||
      inferType(
        storedDraft.draft.pageKey ||
          editingRecord?.pageKey ||
          storedDraft.editingPageKey ||
          "",
      );

    setEditing(editingRecord);
    setDraft({
      ...blankRecord(),
      ...storedDraft.draft,
    });
    setSchemaText(storedDraft.schemaText || "");
    setDraftSavedAt(storedDraft.savedAt || null);
    activeDraftKeyRef.current = storedDraft.key;
    setTargetType(
      restoredType,
      storedDraft.draft.pageKey ||
        editingRecord?.pageKey ||
        storedDraft.editingPageKey ||
        "",
    );

    if (storedDraft.selectedTargetId) {
      setSelectedTargetId(storedDraft.selectedTargetId);
    }

    const collection = readSeoDraftCollection();
    collection.activeKey = storedDraft.key;
    writeSeoDraftCollection(collection);

    setFormOpen(true);
    showToast("Unsaved SEO draft restored", "success");
  };

  const openNew = () => {
    setEditing(null);
    setDraft(blankRecord());
    setSchemaText("");
    setDraftSavedAt(null);
    activeDraftKeyRef.current = null;
    setFormOpen(true);
    const staticItems = fullCatalog
      .filter((item) => item.type === "static")
      .map(({ type: _type, ...item }) => item);
    setEntityType("static");
    setCatalog(staticItems.length ? staticItems : STATIC_SEO_PAGES);
    setSelectedTargetId("");
  };

  const openCoverageTarget = (item: CoverageItem) => {
    const existing = recordByKey.get(item.pageKey);
    if (existing) {
      openEdit(existing);
      return;
    }

    const collection = readSeoDraftCollection();
    const storedDraft = collection.drafts[`page:${item.pageKey}`];

    if (storedDraft?.draft) {
      activateStoredDraft(storedDraft, null);
      return;
    }

    setEditing(null);
    setDraft(recommendationRecord(item));
    setSchemaText(recommendationSchemaText(item));
    setDraftSavedAt(null);
    activeDraftKeyRef.current = null;
    setFormOpen(true);
    setTargetType(item.type, item.pageKey);
  };

  const openEdit = (record: SeoRecord) => {
    const collection = readSeoDraftCollection();
    const storedDraft =
      (record._id ? collection.drafts[`record:${record._id}`] : undefined) ||
      collection.drafts[`page:${record.pageKey}`];

    if (storedDraft?.draft) {
      activateStoredDraft(storedDraft, record);
      return;
    }

    const type = inferType(record.pageKey);
    setEditing(record);
    setDraft({ ...blankRecord(), ...record });
    setSchemaText(
      record.schemaJson ? JSON.stringify(record.schemaJson, null, 2) : "",
    );
    setDraftSavedAt(null);
    activeDraftKeyRef.current = null;
    setFormOpen(true);
    setTargetType(type, record.pageKey);
  };

  const selectedTarget = useMemo(
    () => catalog.find((item) => item.id === selectedTargetId) || null,
    [catalog, selectedTargetId],
  );

  // Fills pageKey/route/canonical (and the recommendation) once when a target
  // is picked. It must not re-run while staff type: it used to depend on
  // schemaText, so clearing the canonical URL or schema refilled it at once.
  const appliedTargetKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!selectedTarget) {
      appliedTargetKeyRef.current = null;
      return;
    }
    if (appliedTargetKeyRef.current === selectedTarget.pageKey) return;
    appliedTargetKeyRef.current = selectedTarget.pageKey;

    setDraft((current) => {
      const shouldAutofill =
        !editing &&
        !current.title?.trim() &&
        !current.description?.trim() &&
        !(current.keywords || []).length;

      if (shouldAutofill && selectedTarget.recommendation) {
        return recommendationRecord(selectedTarget);
      }

      return {
        ...current,
        pageKey: selectedTarget.pageKey,
        route: selectedTarget.route,
        canonicalUrl:
          current.canonicalUrl ||
          `https://aquakart.co.in${selectedTarget.route === "/" ? "" : selectedTarget.route}`,
      };
    });

    if (!editing && selectedTarget.recommendation?.schemaJson) {
      setSchemaText((current) =>
        current.trim() ? current : recommendationSchemaText(selectedTarget),
      );
    }
  }, [editing, selectedTarget]);

  // Raw text of the keywords box. Normalising it on every keystroke ate
  // spaces, new lines and commas while typing; the list in the draft is still
  // normalised, and the text follows the draft when it is replaced from
  // outside (recommendation, JSON import, Claude, restored draft).
  const [keywordsText, setKeywordsText] = useState("");
  useEffect(() => {
    const joined = (draft.keywords || []).join("\n");
    setKeywordsText((current) =>
      normalizeSeoKeywords(current).join("\n") === joined ? current : joined,
    );
  }, [draft.keywords]);

  const applySelectedRecommendation = () => {
    if (!selectedTarget?.recommendation) {
      showToast(
        "No SEO recommendation is available for this page yet",
        "error",
      );
      return;
    }

    setDraft(recommendationRecord(selectedTarget));
    setSchemaText(recommendationSchemaText(selectedTarget));
    showToast("Recommended SEO loaded. Review it before approving.", "success");
  };

  const applyPastedSeoJson = () => {
    if (!importJsonText.trim()) {
      showToast("Paste the SEO JSON first", "error");
      return;
    }

    try {
      const parsed = JSON.parse(importJsonText);
      const source =
        parsed?.item && typeof parsed.item === "object"
          ? parsed.item
          : parsed?.data && typeof parsed.data === "object"
            ? parsed.data
            : parsed;

      if (!source || typeof source !== "object" || Array.isArray(source)) {
        throw new Error("SEO JSON must be an object");
      }

      const pageKey = String(source.pageKey || "")
        .trim()
        .toLowerCase();
      if (!pageKey) {
        throw new Error("pageKey is required in the pasted JSON");
      }

      const target = fullCatalog.find(
        (item) => item.pageKey.toLowerCase() === pageKey,
      );

      if (!target) {
        throw new Error(`No SEO target found for ${pageKey}`);
      }

      const existing = recordByKey.get(target.pageKey) || null;
      const base = existing
        ? { ...blankRecord(), ...existing }
        : recommendationRecord(target);

      const keywords = Array.isArray(source.keywords)
        ? source.keywords
            .map((item: unknown) => String(item).trim())
            .filter(Boolean)
        : typeof source.keywords === "string"
          ? normalizeSeoKeywords(source.keywords)
          : base.keywords || [];

      const imported: SeoRecord = {
        ...base,
        pageKey: target.pageKey,
        route: target.route,
        title: String(source.title ?? base.title ?? ""),
        description: String(source.description ?? base.description ?? ""),
        keywords,
        canonicalUrl: String(
          source.canonicalUrl ??
            base.canonicalUrl ??
            `https://aquakart.co.in${target.route === "/" ? "" : target.route}`,
        ),
        robots: String(source.robots ?? base.robots ?? "index,follow"),
        ogTitle: String(source.ogTitle ?? base.ogTitle ?? ""),
        ogDescription: String(source.ogDescription ?? base.ogDescription ?? ""),
        ogImage: String(source.ogImage ?? base.ogImage ?? ""),
        twitterTitle: String(source.twitterTitle ?? base.twitterTitle ?? ""),
        twitterDescription: String(
          source.twitterDescription ?? base.twitterDescription ?? "",
        ),
        twitterImage: String(source.twitterImage ?? base.twitterImage ?? ""),
        schemaJson:
          source.schemaJson && typeof source.schemaJson === "object"
            ? source.schemaJson
            : (base.schemaJson ?? null),
        active:
          source.active === undefined
            ? base.active !== false
            : source.active !== false,
      };

      setEditing(existing);
      setTargetType(target.type, target.pageKey);
      setDraft(imported);
      setSchemaText(
        imported.schemaJson ? JSON.stringify(imported.schemaJson, null, 2) : "",
      );
      setFormOpen(true);
      setImportJsonText("");
      showToast("SEO JSON loaded into the editor", "success");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Unable to parse SEO JSON",
        "error",
      );
    }
  };

  const buildImportedSeoRecord = (
    source: any,
    target: SeoCatalogItem,
    existing: SeoRecord | null,
  ): SeoRecord => {
    const base = existing
      ? { ...blankRecord(), ...existing }
      : recommendationRecord(target);

    const keywords = Array.isArray(source.keywords)
      ? source.keywords
          .map((item: unknown) => String(item).trim())
          .filter(Boolean)
      : typeof source.keywords === "string"
        ? normalizeSeoKeywords(source.keywords)
        : base.keywords || [];

    return {
      ...base,
      pageKey: target.pageKey,
      route: target.route,
      title: String(source.title ?? base.title ?? ""),
      description: String(source.description ?? base.description ?? ""),
      keywords,
      canonicalUrl: String(
        source.canonicalUrl ??
          base.canonicalUrl ??
          `https://aquakart.co.in${target.route === "/" ? "" : target.route}`,
      ),
      robots: String(source.robots ?? base.robots ?? "index,follow"),
      ogTitle: String(source.ogTitle ?? base.ogTitle ?? ""),
      ogDescription: String(source.ogDescription ?? base.ogDescription ?? ""),
      ogImage: String(source.ogImage ?? base.ogImage ?? ""),
      twitterTitle: String(source.twitterTitle ?? base.twitterTitle ?? ""),
      twitterDescription: String(
        source.twitterDescription ?? base.twitterDescription ?? "",
      ),
      twitterImage: String(source.twitterImage ?? base.twitterImage ?? ""),
      schemaJson:
        source.schemaJson && typeof source.schemaJson === "object"
          ? source.schemaJson
          : (base.schemaJson ?? null),
      active:
        source.active === undefined
          ? base.active !== false
          : source.active !== false,
    };
  };

  const saveBulkSeoJson = async () => {
    if (!bulkImportJsonText.trim()) {
      showToast("Paste the SEO JSON array first", "error");
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(bulkImportJsonText);
    } catch {
      showToast("Bulk SEO JSON is invalid", "error");
      return;
    }

    const rows = Array.isArray(parsed)
      ? parsed
      : Array.isArray((parsed as any)?.items)
        ? (parsed as any).items
        : Array.isArray((parsed as any)?.data)
          ? (parsed as any).data
          : null;

    if (!rows) {
      showToast(
        "Paste a JSON array, or an object with an items array",
        "error",
      );
      return;
    }

    setBulkImporting(true);
    setBulkImportResult(null);

    const failed: Array<{ pageKey: string; error: string }> = [];
    let saved = 0;

    for (const raw of rows) {
      const source = raw?.seo && typeof raw.seo === "object" ? raw.seo : raw;
      const pageKey = String(source?.pageKey || raw?.pageKey || "")
        .trim()
        .toLowerCase();

      if (!pageKey) {
        failed.push({ pageKey: "(missing)", error: "pageKey is required" });
        continue;
      }

      const target = fullCatalog.find(
        (item) => item.pageKey.toLowerCase() === pageKey,
      );

      if (!target) {
        failed.push({ pageKey, error: "No matching SEO target was found" });
        continue;
      }

      const existing = recordByKey.get(target.pageKey) || null;
      const payload = buildImportedSeoRecord(source, target, existing);
      const validationErrors = validateSeoPayload(payload);

      if (validationErrors.length) {
        failed.push({
          pageKey,
          error: validationErrors.join(" • "),
        });
        continue;
      }

      const response = existing?._id
        ? await seoMappingService.updateSeo(existing._id, payload)
        : await seoMappingService.createSeo(payload);

      if (response.error) {
        const details = (response.errors || [])
          .map(
            (item) => `${item.field ? `${item.field}: ` : ""}${item.message}`,
          )
          .filter(Boolean);
        failed.push({
          pageKey,
          error: [response.error, ...details].join(" • "),
        });
        continue;
      }

      saved += 1;
    }

    setBulkImporting(false);
    setBulkImportResult({ total: rows.length, saved, failed });

    if (saved > 0) {
      await loadData();
    }

    if (failed.length === 0) {
      setBulkImportJsonText("");
      showToast(`Saved ${saved} SEO records`, "success");
    } else {
      showToast(
        `Saved ${saved}; ${failed.length} need attention`,
        saved > 0 ? "success" : "error",
      );
    }
  };

  const claudeTargetFor = (item: SeoCatalogItem): ClaudeFillTarget => ({
    pageKey: item.pageKey,
    label: item.label,
    status: statusLabel(recordByKey.get(item.pageKey)),
  });

  const visibleClaudeTargets = useMemo(
    () =>
      pickClaudeFillTargets(
        coverage.map((item) => ({
          pageKey: item.pageKey,
          label: item.label,
          status: statusLabel(recordByKey.get(item.pageKey)),
        })),
      ),
    [coverage, recordByKey],
  );

  // Loads one Claude suggestion into the editor for review (not saved).
  const openClaudeSuggestion = (item: ClaudeFillItem) => {
    const target = fullCatalog.find((entry) => entry.pageKey === item.pageKey);
    if (!target) {
      showToast(`No SEO target found for ${item.pageKey}`, "error");
      return;
    }
    const existing = recordByKey.get(item.pageKey) || null;
    draftRestoreAttemptedRef.current = true;
    activeDraftKeyRef.current = null;
    setClaudeTargets(null);
    setEditing(existing);
    setTargetType(target.type, target.pageKey);
    setDraft({
      ...blankRecord(),
      ...item.seo,
      pageKey: target.pageKey,
      route: target.route,
    });
    setSchemaText(
      item.seo.schemaJson ? JSON.stringify(item.seo.schemaJson, null, 2) : "",
    );
    setDraftSavedAt(null);
    setFormOpen(true);
    showToast(
      `Claude filled ${filledText(item.filled)}. Review, then Approve & Save.`,
      "success",
    );
  };

  // Saves reviewed Claude suggestions (same checks as the editor).
  const saveClaudeRecords = async (rows: SeoRecord[]) => {
    const outcome = await saveSeoSuggestions(
      rows,
      (pageKey) => recordByKey.get(pageKey)?._id,
    );
    const failed = outcome.failed;
    const saved = outcome.saved.length;
    // A browser draft for a saved page is now older than what was saved.
    const collection = readSeoDraftCollection();
    outcome.saved.forEach((record) => {
      const aliases = [
        `page:${record.pageKey}`,
        record._id ? `record:${record._id}` : "",
      ].filter(Boolean);
      aliases.forEach((alias) => delete collection.drafts[alias]);
      if (collection.activeKey && aliases.includes(collection.activeKey)) {
        collection.activeKey = null;
      }
    });
    writeSeoDraftCollection(collection);
    if (saved > 0) await loadData();
    showToast(
      failed.length
        ? `Saved ${saved}; ${failed.length} need attention`
        : `Saved ${saved} SEO record${saved === 1 ? "" : "s"} from Claude`,
      failed.length && !saved ? "error" : "success",
    );
    return { saved, failed };
  };

  const onTypeChange = (type: SeoEntityType) => {
    setDraft(blankRecord());
    setSchemaText("");
    setTargetType(type);
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedTarget) {
      showToast(
        "Select the ecommerce page this SEO record belongs to",
        "error",
      );
      return;
    }

    let schemaJson: Record<string, unknown> | null = null;
    if (schemaText.trim()) {
      try {
        const parsed = JSON.parse(schemaText);
        if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") {
          throw new Error("Schema must be a JSON object");
        }
        schemaJson = parsed;
      } catch (error) {
        showToast(
          error instanceof Error ? error.message : "Schema JSON is invalid",
          "error",
        );
        return;
      }
    }

    const payload: SeoRecord = {
      pageKey: selectedTarget.pageKey,
      route: selectedTarget.route,
      title: draft.title.trim(),
      description: (draft.description || "").trim(),
      keywords: Array.isArray(draft.keywords)
        ? [
            ...new Set(
              draft.keywords.map((item) => item.trim()).filter(Boolean),
            ),
          ]
        : [],
      canonicalUrl: (draft.canonicalUrl || "").trim(),
      robots: (draft.robots || "").trim(),
      ogTitle: (draft.ogTitle || "").trim(),
      ogDescription: (draft.ogDescription || "").trim(),
      ogImage: (draft.ogImage || "").trim(),
      twitterTitle: (draft.twitterTitle || "").trim(),
      twitterDescription: (draft.twitterDescription || "").trim(),
      twitterImage: (draft.twitterImage || "").trim(),
      schemaJson,
      active: draft.active !== false,
    };

    const validationErrors = validateSeoPayload(payload);
    if (validationErrors.length) {
      showToast(
        `SEO validation failed: ${validationErrors.join(" • ")}`,
        "error",
      );
      return;
    }

    const response = editing?._id
      ? await seoMappingService.updateSeo(editing._id, payload)
      : await seoMappingService.createSeo(payload);

    if (response.error) {
      const details = response.errors || [];
      const detailText = details
        .map((item) => `${item.field ? `${item.field}: ` : ""}${item.message}`)
        .filter(Boolean);
      const message = [response.error, ...detailText]
        .filter((item, index, items) => item && items.indexOf(item) === index)
        .join(" • ");
      showToast(message, "error");
      return;
    }

    showToast(
      editing ? "SEO review approved and updated" : "SEO review approved",
      "success",
    );
    clearCurrentSeoDraft();
    clearSeoDeepLinkParams();
    setFormOpen(false);
    setEditing(null);
    await loadData();
  };

  const toggleActive = async (record: SeoRecord) => {
    if (!record._id) return;
    const response = await seoMappingService.updateSeo(record._id, {
      active: record.active === false,
    });
    if (response.error) return showToast(response.error, "error");
    await loadData();
  };

  return (
    <SeoFrame layout={layout}>
      <div className="commerce-admin">
        <section className="commerce-panel">
          <div className="commerce-panel-head">
            <div>
              <h3>SEO coverage</h3>
              <p className="text-sm text-slate-500">
                Static pages, products, categories, subcategories and blogs are
                checked against CRM SEO records.
              </p>
              {recommendationSource && (
                <div
                  className={`mt-3 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${
                    recommendationSource.connected
                      ? "border-emerald-500/30 bg-emerald-400/10 text-emerald-800 dark:text-emerald-200"
                      : "border-amber-500/30 bg-amber-400/10 text-amber-800 dark:text-amber-200"
                  }`}
                  title={recommendationSource.error || undefined}
                >
                  {recommendationSource.connected ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <AlertTriangle className="h-4 w-4" />
                  )}
                  {recommendationSource.connected
                    ? `Storefront recommendations connected · ${recommendationSource.count} static pages`
                    : "Storefront recommendations unavailable · using fallback list"}
                </div>
              )}
            </div>
            <div className="commerce-actions">
              <LiquidButton
                type="button"
                variant="soft"
                onClick={() => void loadData()}
              >
                <RefreshCw /> Refresh
              </LiquidButton>
              <LiquidButton
                type="button"
                variant="soft"
                disabled={loading || visibleClaudeTargets.length === 0}
                title="Claude fills the incomplete and needs-SEO pages in the list below (up to 10). You review before saving."
                onClick={() => setClaudeTargets(visibleClaudeTargets)}
              >
                <Sparkles /> Fill with Claude
                {visibleClaudeTargets.length > 0 &&
                  ` (${visibleClaudeTargets.length})`}
              </LiquidButton>
              <LiquidButton type="button" variant="primary" onClick={openNew}>
                <Plus /> Add SEO
              </LiquidButton>
            </div>
          </div>

          <div className="seo-summary-grid">
            <LiquidButton
              type="button"
              variant="ghost"
              className={`commerce-card seo-summary-card ${filter === "all" ? "seo-summary-card-active" : ""}`}
              onClick={() => setFilter("all")}
            >
              <span>Total pages</span>
              <strong>{summary.total}</strong>
            </LiquidButton>
            <LiquidButton
              type="button"
              variant="ghost"
              className={`commerce-card seo-summary-card seo-summary-complete ${filter === "complete" ? "seo-summary-card-active" : ""}`}
              onClick={() => setFilter("complete")}
            >
              <span>Complete</span>
              <strong>{summary.complete}</strong>
            </LiquidButton>
            <LiquidButton
              type="button"
              variant="ghost"
              className={`commerce-card seo-summary-card seo-summary-incomplete ${filter === "incomplete" ? "seo-summary-card-active" : ""}`}
              onClick={() => setFilter("incomplete")}
            >
              <span>Incomplete</span>
              <strong>{summary.incomplete}</strong>
            </LiquidButton>
            <LiquidButton
              type="button"
              variant="ghost"
              className={`commerce-card seo-summary-card seo-summary-missing ${filter === "missing" ? "seo-summary-card-active" : ""}`}
              onClick={() => setFilter("missing")}
            >
              <span>Needs SEO</span>
              <strong>{summary.missing}</strong>
            </LiquidButton>
          </div>

          <div className="seo-toolbar">
            <div className="seo-search-field">
              <SearchCheck aria-hidden="true" />
              <LiquidInput
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search page, pageKey or route"
                aria-label="Search SEO coverage"
              />
            </div>
            <LiquidDropdown
              value={filter}
              options={SEO_STATUS_OPTIONS}
              onChange={(value) => setFilter(value as typeof filter)}
              ariaLabel="Filter SEO status"
            />
          </div>

          {loading ? (
            <div className="commerce-empty">Checking SEO coverage…</div>
          ) : (
            <div className="commerce-table-wrap">
              <table className="commerce-table seo-table">
                <thead>
                  <tr>
                    <th>Page</th>
                    <th>pageKey</th>
                    <th>Route</th>
                    <th>SEO status</th>
                    <th>Missing</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {coverage.map((item) => {
                    const record = recordByKey.get(item.pageKey);
                    const status = statusLabel(record);
                    const missing = seoMissingFields(record);

                    return (
                      <tr key={item.pageKey}>
                        <td>
                          <strong>{item.label}</strong>
                          <small>{ENTITY_LABELS[item.type]}</small>
                        </td>
                        <td>
                          <code>{item.pageKey}</code>
                        </td>
                        <td>{item.route}</td>
                        <td>
                          <span
                            className={`commerce-status ${
                              status === "COMPLETE"
                                ? "commerce-status-active"
                                : status === "INCOMPLETE"
                                  ? "commerce-status-pending"
                                  : "commerce-status-rejected"
                            }`}
                          >
                            {status === "COMPLETE" ? (
                              <CheckCircle2 className="inline h-4 w-4" />
                            ) : status === "INCOMPLETE" ? (
                              <AlertTriangle className="inline h-4 w-4" />
                            ) : (
                              <XCircle className="inline h-4 w-4" />
                            )}{" "}
                            {status}
                          </span>
                        </td>
                        <td>
                          <small>
                            {status === "COMPLETE"
                              ? "Nothing"
                              : missing.join(", ")}
                          </small>
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-2">
                            <LiquidButton
                              type="button"
                              variant={
                                status === "NEEDS SEO" ? "primary" : "soft"
                              }
                              className="seo-action-button"
                              onClick={() => openCoverageTarget(item)}
                            >
                              {record ? <Pencil /> : <Plus />}
                              {record
                                ? "Edit / review"
                                : item.recommendation
                                  ? "Review suggestion"
                                  : "NEEDS SEO"}
                            </LiquidButton>
                            {status !== "COMPLETE" && (
                              <LiquidButton
                                type="button"
                                variant="soft"
                                className="seo-action-button"
                                onClick={() =>
                                  setClaudeTargets([claudeTargetFor(item)])
                                }
                              >
                                <Sparkles />
                                Fill with Claude
                              </LiquidButton>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="commerce-panel">
          <div className="commerce-panel-head">
            <div>
              <h3>Google product readiness</h3>
              <p className="text-sm text-slate-500">
                Products marked READY have the core data needed by the live
                Merchant feed. Fix missing fields from Products.
              </p>
            </div>
            <strong>
              {
                merchantProducts.filter(
                  (product) => merchantMissingFields(product).length === 0,
                ).length
              }
              /{merchantProducts.length} ready
            </strong>
          </div>

          <div className="commerce-table-wrap">
            <table className="commerce-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Merchant status</th>
                  <th>Identifiers</th>
                  <th>Google category</th>
                  <th>Missing</th>
                </tr>
              </thead>
              <tbody>
                {merchantProducts.map((product) => {
                  const missing = merchantMissingFields(product);
                  return (
                    <tr key={product._id || product.slug || product.title}>
                      <td>
                        <strong>{product.title}</strong>
                        <small>{product.slug || product._id}</small>
                      </td>
                      <td>
                        <span
                          className={`commerce-status ${missing.length ? "commerce-status-pending" : "commerce-status-active"}`}
                        >
                          {missing.length ? "Needs fix" : "Ready"}
                        </span>
                      </td>
                      <td>
                        <small>
                          {product.gtin
                            ? `GTIN: ${product.gtin}`
                            : product.mpn
                              ? `MPN: ${product.mpn}`
                              : "None"}
                        </small>
                      </td>
                      <td>
                        <small>
                          {product.googleProductCategory || "Not added"}
                        </small>
                      </td>
                      <td>
                        <small>
                          {missing.length ? missing.join(", ") : "Nothing"}
                        </small>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="commerce-panel">
          <div className="commerce-panel-head">
            <div>
              <h3>Indexing endpoints</h3>
              <p className="text-sm text-slate-500">
                Deploy status targets used by Google and AI/search engines.
              </p>
            </div>
            <SearchCheck />
          </div>
          <div className="commerce-grid seo-endpoint-grid">
            <div className="commerce-card seo-endpoint-card">
              <span>Sitemap</span>
              <strong>/sitemap.xml</strong>
              <small>Google search discovery and page coverage</small>
            </div>
            <div className="commerce-card seo-endpoint-card">
              <span>Google product feed</span>
              <strong>/google-products.xml</strong>
              <small>Merchant Center product source</small>
            </div>
            <div className="commerce-card seo-endpoint-card">
              <span>AI discovery</span>
              <strong>/llms.txt</strong>
              <small>Supplementary AI/search crawler guidance</small>
            </div>
          </div>
        </section>

        <ResizableFloatingSidebar
          open={formOpen}
          onClose={() => {
            // Escape while the Claude dialog is on top closes only that.
            if (!claudeTargets) setFormOpen(false);
          }}
          title={editing ? "Edit SEO configuration" : "Add SEO configuration"}
          subtitle={
            selectedTarget
              ? `${selectedTarget.label} · ${selectedTarget.route}`
              : "Choose the ecommerce page and complete its search metadata"
          }
          widthStorageKey="aquacrm:seo-editor-width"
          initialWidth={760}
          minWidth={520}
          maxWidth={1080}
          footer={
            <div className="flex flex-wrap items-center justify-end gap-3">
              <LiquidButton
                type="button"
                variant="soft"
                onClick={() => setFormOpen(false)}
              >
                Close
              </LiquidButton>

              <LiquidButton
                type="button"
                variant="danger"
                onClick={discardAndClose}
              >
                Discard draft
              </LiquidButton>

              {editing?._id && (
                <LiquidButton
                  type="button"
                  variant={editing.active === false ? "primary" : "danger"}
                  onClick={() => void toggleActive(editing)}
                >
                  {editing.active === false ? "Enable" : "Disable"}
                </LiquidButton>
              )}

              <LiquidButton
                type="button"
                variant="soft"
                disabled={!selectedTarget}
                title={
                  selectedTarget
                    ? "Claude fills this page's SEO; you review before saving"
                    : "Select the page first"
                }
                onClick={() =>
                  selectedTarget &&
                  setClaudeTargets([claudeTargetFor(selectedTarget)])
                }
              >
                <Sparkles />
                Fill with Claude
              </LiquidButton>

              <LiquidButton
                variant="primary"
                type="submit"
                form="seo-page-form"
              >
                <Check />
                Approve & Save
              </LiquidButton>
            </div>
          }
        >
          <form id="seo-page-form" className="space-y-5" onSubmit={save}>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/15 bg-emerald-400/5 px-4 py-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                <span className="text-xs font-bold text-emerald-100">
                  Draft auto-saves in this browser
                </span>
              </div>
              <span className="text-[11px] text-white/40">
                {draftSavedAt
                  ? `Saved ${new Date(draftSavedAt).toLocaleTimeString(
                      "en-IN",
                      {
                        hour: "2-digit",
                        minute: "2-digit",
                      },
                    )}`
                  : "Saving locally…"}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-400/20 bg-violet-400/10 px-4 py-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-violet-100">
                  {selectedTarget
                    ? `Fill ${selectedTarget.label} with Claude`
                    : "Fill with Claude"}
                </p>
                <p className="mt-0.5 text-[11px] leading-5 text-white/50">
                  {selectedTarget
                    ? "Claude writes the title, description, keywords and social text; it asks first and replaces unsaved edits in this form. Nothing is saved until Approve & Save."
                    : "Select the page in SEO target below, then Claude can fill it."}
                </p>
              </div>
              <LiquidButton
                type="button"
                variant="primary"
                disabled={!selectedTarget}
                onClick={() =>
                  selectedTarget &&
                  setClaudeTargets([claudeTargetFor(selectedTarget)])
                }
              >
                <Sparkles />
                Fill with Claude
              </LiquidButton>
            </div>

            <LiquidPanel className="p-5">
              <div className="mb-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-rose-300">
                  Bulk SEO import
                </p>
                <h3 className="mt-1 text-base font-black text-white">
                  Fix multiple NEEDS SEO keys at once
                </h3>
                <p className="mt-1 text-xs leading-5 text-white/45">
                  Paste an array of complete SEO objects, or a readiness-style
                  object with an items array. Existing keys are updated and
                  missing keys are created.
                </p>
              </div>

              <LiquidTextarea
                label="Bulk SEO JSON"
                rows={12}
                value={bulkImportJsonText}
                onChange={(event) => setBulkImportJsonText(event.target.value)}
                placeholder={
                  '[{"pageKey":"category.softeners","title":"..."},{"pageKey":"blog.example","title":"..."}]'
                }
              />

              {bulkImportResult && (
                <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs">
                  <div className="font-bold text-white">
                    Saved {bulkImportResult.saved}/{bulkImportResult.total}
                  </div>
                  {bulkImportResult.failed.length > 0 && (
                    <div className="mt-2 space-y-1 text-rose-200">
                      {bulkImportResult.failed.map((item) => (
                        <div key={`${item.pageKey}:${item.error}`}>
                          <code>{item.pageKey}</code> — {item.error}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="mt-4 flex justify-end">
                <LiquidButton
                  type="button"
                  variant="primary"
                  disabled={bulkImporting}
                  onClick={() => void saveBulkSeoJson()}
                >
                  <Sparkles />
                  {bulkImporting ? "Saving all…" : "Validate & save all"}
                </LiquidButton>
              </div>
            </LiquidPanel>

            <LiquidPanel className="p-5">
              <div className="mb-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-fuchsia-300">
                  Paste SEO JSON
                </p>
                <h3 className="mt-1 text-base font-black text-white">
                  Fill the complete SEO form from JSON
                </h3>
                <p className="mt-1 text-xs leading-5 text-white/45">
                  Paste the full object with pageKey, metadata and schema. The
                  matching target is selected automatically.
                </p>
              </div>

              <LiquidTextarea
                label="SEO JSON"
                rows={10}
                value={importJsonText}
                onChange={(event) => setImportJsonText(event.target.value)}
                placeholder={
                  '{"pageKey":"product.example","title":"...","description":"..."}'
                }
              />

              <div className="mt-4 flex justify-end">
                <LiquidButton
                  type="button"
                  variant="primary"
                  onClick={applyPastedSeoJson}
                >
                  <Sparkles />
                  Load JSON into form
                </LiquidButton>
              </div>
            </LiquidPanel>

            <LiquidPanel className="p-5">
              <div className="mb-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-sky-300">
                  SEO target
                </p>
                <h3 className="mt-1 text-base font-black text-white">
                  Select the page this metadata belongs to
                </h3>
                <p className="mt-1 text-xs leading-5 text-white/45">
                  Product, category, blog and static-page SEO all use the same
                  editor.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <LiquidDropdown
                  label="SEO target type"
                  value={entityType}
                  options={ENTITY_TYPE_OPTIONS}
                  onChange={(value) => onTypeChange(value as SeoEntityType)}
                />

                <LiquidDropdown
                  label={ENTITY_LABELS[entityType]}
                  value={selectedTargetId}
                  options={[
                    { value: "", label: "Select target" },
                    ...catalog.map((item) => ({
                      value: item.id,
                      label: item.label,
                    })),
                  ]}
                  onChange={setSelectedTargetId}
                />

                <LiquidInput label="Page key" value={draft.pageKey} readOnly />
                <LiquidInput label="Route" value={draft.route} readOnly />
              </div>

              {readSeoDeepLinkPrefill(searchParams) && selectedTarget && (
                <div className="mt-4 flex items-center gap-2 rounded-2xl border border-sky-400/20 bg-sky-400/10 px-4 py-3 text-xs font-bold text-sky-100">
                  <Sparkles className="h-4 w-4" />
                  Opened from SEO review link · URL values override
                  saved/recommended values
                </div>
              )}

              {selectedTarget && (
                <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-white">
                        {selectedTarget.label}
                      </p>
                      <p className="mt-1 break-all text-[11px] text-white/45">
                        {draft.canonicalUrl ||
                          `https://aquakart.co.in${selectedTarget.route === "/" ? "" : selectedTarget.route}`}
                      </p>
                    </div>

                    {selectedTarget.recommendation && (
                      <LiquidButton
                        type="button"
                        variant="soft"
                        onClick={applySelectedRecommendation}
                      >
                        <Sparkles />
                        Apply recommendation
                      </LiquidButton>
                    )}
                  </div>

                  {selectedTarget.recommendation && (
                    <p className="mt-3 text-[11px] leading-5 text-emerald-200/70">
                      Recommendation available from the storefront/content data.
                      Review the fields below, adjust anything you want, then
                      approve.
                    </p>
                  )}
                </div>
              )}
            </LiquidPanel>

            <LiquidPanel className="p-5">
              <div className="mb-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-emerald-300">
                  Search result
                </p>
                <h3 className="mt-1 text-base font-black text-white">
                  Core search metadata
                </h3>
              </div>

              <div className="space-y-4">
                <LiquidInput
                  label="SEO title"
                  required
                  maxLength={120}
                  value={draft.title}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                />

                <div>
                  <LiquidTextarea
                    label="Meta description"
                    rows={4}
                    maxLength={500}
                    value={draft.description || ""}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        description: event.target.value,
                      }))
                    }
                  />
                  <p className="mt-1 text-right text-[10px] font-semibold text-white/35">
                    {(draft.description || "").length}/500
                  </p>
                </div>

                <LiquidTextarea
                  label={`Keywords — comma or one per line (${draft.keywords?.length || 0}/50)`}
                  rows={5}
                  value={keywordsText}
                  onChange={(event) => {
                    const text = event.target.value;
                    setKeywordsText(text);
                    setDraft((current) => ({
                      ...current,
                      keywords: normalizeSeoKeywords(text),
                    }));
                  }}
                />

                <LiquidInput
                  label="Canonical URL"
                  type="url"
                  value={draft.canonicalUrl || ""}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      canonicalUrl: event.target.value,
                    }))
                  }
                />

                <LiquidInput
                  label="Robots"
                  value={draft.robots || ""}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      robots: event.target.value,
                    }))
                  }
                  placeholder="index,follow"
                />
              </div>
            </LiquidPanel>

            <LiquidPanel className="p-5">
              <div className="mb-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-violet-300">
                  Social sharing
                </p>
                <h3 className="mt-1 text-base font-black text-white">
                  Open Graph & Twitter
                </h3>
                <p className="mt-1 text-xs leading-5 text-white/45">
                  Control how this page appears when customers share it.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <LiquidInput
                  label="Open Graph title"
                  maxLength={120}
                  value={draft.ogTitle || ""}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      ogTitle: event.target.value,
                    }))
                  }
                />

                <LiquidInput
                  label="Open Graph image"
                  type="url"
                  value={draft.ogImage || ""}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      ogImage: event.target.value,
                    }))
                  }
                />

                <LiquidTextarea
                  label="Open Graph description"
                  wrapperClassName="md:col-span-2"
                  rows={3}
                  maxLength={500}
                  value={draft.ogDescription || ""}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      ogDescription: event.target.value,
                    }))
                  }
                />

                <LiquidInput
                  label="Twitter title"
                  maxLength={120}
                  value={draft.twitterTitle || ""}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      twitterTitle: event.target.value,
                    }))
                  }
                />

                <LiquidInput
                  label="Twitter image"
                  type="url"
                  value={draft.twitterImage || ""}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      twitterImage: event.target.value,
                    }))
                  }
                />

                <LiquidTextarea
                  label="Twitter description"
                  wrapperClassName="md:col-span-2"
                  rows={3}
                  maxLength={500}
                  value={draft.twitterDescription || ""}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      twitterDescription: event.target.value,
                    }))
                  }
                />
              </div>
            </LiquidPanel>

            <LiquidPanel className="p-5">
              <div className="mb-4">
                <p className="text-[11px] font-black uppercase tracking-[0.16em] text-amber-300">
                  Structured data
                </p>
                <h3 className="mt-1 text-base font-black text-white">
                  JSON-LD schema
                </h3>
                <p className="mt-1 text-xs leading-5 text-white/45">
                  Paste a valid JSON object. Invalid JSON is blocked before
                  save.
                </p>
              </div>

              <LiquidTextarea
                label="JSON-LD schema"
                name="schemaJson"
                rows={14}
                spellCheck={false}
                value={schemaText}
                onChange={(event) => setSchemaText(event.target.value)}
                className="font-mono text-xs"
              />
            </LiquidPanel>

            <LiquidPanel className="p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-black text-white">
                    Publishing status
                  </p>
                  <p className="mt-1 text-xs text-white/45">
                    Disabled SEO records stay saved but are not treated as
                    published configuration.
                  </p>
                </div>

                <LiquidCheckbox
                  label="Publish this SEO configuration"
                  checked={draft.active !== false}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      active: event.target.checked,
                    }))
                  }
                />
              </div>
            </LiquidPanel>
          </form>
        </ResizableFloatingSidebar>

        <ClaudeFillDialog
          open={claudeTargets !== null}
          targets={claudeTargets || []}
          onClose={() => setClaudeTargets(null)}
          onOpenInEditor={openClaudeSuggestion}
          onSave={saveClaudeRecords}
        />
      </div>
    </SeoFrame>
  );
}
