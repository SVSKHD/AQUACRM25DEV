import { ecomApi, type ApiResponse } from "./api";

// /v1/product-ar: 3D and AR settings of products (staff only). Calls never
// throw. Every write sends the `revision` it was based on; the server refuses
// it with AR_REVISION_CONFLICT when somebody else saved in between.

export type ArStatus =
  | "pending_dimensions"
  | "pending_references"
  | "ready_for_generation"
  | "generating"
  | "pending_validation"
  | "ready_for_approval"
  | "ar_enabled"
  | "disabled"
  | "failed";
export type ArPlacement = "wall" | "floor" | "counter" | "under_counter";
export type ArFrontAxis = "length" | "width";
export type ArSourceType = "catalogue" | "manufacturer" | "measured" | "other";
export type ArAssetKind = "glb" | "usdz" | "poster";

export interface ArDimensions {
  length: number;
  width: number;
  height: number;
}

export interface ArAsset {
  id: string;
  secure_url: string;
  bytes?: number;
  uploadedAt?: string;
  stats?: { triangles?: number };
}

export interface ArItem {
  productId: string;
  title: string;
  slug: string | null;
  sku: string | null;
  brand: string;
  photo: string | null;
  category: string | null;
  categoryId: string | null;
  subCategory: string | null;
  subCategoryMismatch: boolean;
  status: ArStatus;
  blockers: string[];
  enabled: boolean;
  placement: ArPlacement | null;
  dimensionsMm: ArDimensions | null;
  frontAxis: ArFrontAxis | null;
  dimensionsVerified: boolean;
  catalogueDimensions: {
    status: string;
    dimensionsMm: ArDimensions | null;
    sourceText?: string | null;
    issues?: string[];
  } | null;
  glb: ArAsset | null;
  usdz: ArAsset | null;
  poster: ArAsset | null;
  modelVersion: number;
  validationErrors: { code: string; message: string }[];
  generation: {
    state: string;
    message?: string;
    missingReferences?: string[];
  };
  review: {
    decision: "approved" | "rejected";
    by?: string;
    at?: string;
    note?: string;
  } | null;
  revision: number;
  updatedAt: string | null;
}

export interface ArDetail extends ArItem {
  dimensionSource: { type?: ArSourceType; reference?: string } | null;
  verifiedAt: string | null;
  verifiedBy: string | null;
  history: { at: string; by: string; action: string; detail: string }[];
}

export interface ArOverview {
  summary: {
    total: number;
    dimensionsComplete: number;
    dimensionsMissing: number;
    modelsGenerated: number;
    pendingReview: number;
    enabled: number;
    blocked: number;
    storageBytes: number;
  };
  items: ArItem[];
}

export interface ArConfigPatch {
  placement?: ArPlacement;
  dimensionsMm?: ArDimensions;
  frontAxis?: ArFrontAxis;
  dimensionSource?: { type: ArSourceType; reference: string };
  verifyDimensions?: boolean;
  enabled?: boolean;
}

export interface GenerationResult {
  productId: string;
  accepted: boolean;
  reason?: string;
}

type Result<T> = Pick<ApiResponse<T>, "data" | "error" | "status" | "code">;
type Transport = Pick<
  typeof ecomApi,
  "get" | "post" | "put" | "delete" | "postForm"
>;

const unwrap = <T>(response: ApiResponse<{ data?: T }>): Result<T> => {
  if (response.error)
    return {
      error: response.error,
      status: response.status,
      code: response.code,
    };
  return response.data?.data
    ? { data: response.data.data }
    : { error: "The server sent an unexpected response." };
};

// Models go through our server to storage; slow uplinks need time.
const UPLOAD_TIMEOUT_MS = 180_000;
const path = (id: string, rest = "") =>
  `product-ar/${encodeURIComponent(id)}${rest}`;

export const createProductArService = (transport: Transport = ecomApi) => ({
  overview: async () => unwrap<ArOverview>(await transport.get("product-ar")),

  detail: async (id: string) => unwrap<ArDetail>(await transport.get(path(id))),

  save: async (id: string, revision: number, patch: ArConfigPatch) =>
    unwrap<ArDetail>(await transport.put(path(id), { revision, ...patch })),

  upload: async (
    id: string,
    revision: number,
    files: Partial<Record<ArAssetKind, File>>,
  ) => {
    const form = new FormData();
    form.append("revision", String(revision));
    Object.entries(files).forEach(([kind, file]) => {
      if (file) form.append(kind, file);
    });
    return unwrap<ArDetail>(
      await transport.postForm(path(id, "/assets"), form, {
        timeoutMs: UPLOAD_TIMEOUT_MS,
      }),
    );
  },

  removeAsset: async (id: string, revision: number, kind: ArAssetKind) =>
    unwrap<ArDetail>(
      await transport.delete(path(id, `/assets/${kind}?revision=${revision}`)),
    ),

  review: async (
    id: string,
    revision: number,
    decision: "approved" | "rejected",
    note: string,
  ) =>
    unwrap<ArDetail>(
      await transport.post(path(id, "/review"), { revision, decision, note }),
    ),

  /** Queues model builds. Never approves or publishes anything. */
  requestGeneration: async (productIds: string[]) =>
    unwrap<GenerationResult[]>(
      await transport.post("product-ar/generation-requests", { productIds }),
    ),
});

export const productArService = createProductArService();
