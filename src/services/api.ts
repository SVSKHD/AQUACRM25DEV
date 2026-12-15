import { triggerInvalidTokenEvent } from "../utils/authEvents";
// Local backend in `npm run dev`, production in builds; see config/api.ts.
import {
  ADMIN_API_BASE_URL,
  API_BASE_URL,
  ECOM_API_BASE_URL,
} from "../config/api";

interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiResponse<T> {
  data?: T;
  error?: string;
  errors?: ApiErrorDetail[];
  status?: number;
  /** Backend error code (e.g. IMAGE_TOO_LARGE), or TIMEOUT / NETWORK_ERROR when no response arrived. */
  code?: string;
  /** Backend error stage (request, validation, cloudinary_upload, database, server). */
  stage?: string;
  /** Index of the failing photo in the order the request sent them. */
  photoIndex?: number;
  /** Backend error details (e.g. field → message for VALIDATION_FAILED, or { preInvoiceId }). */
  details?: Record<string, unknown>;
}

// `details` object from an error body. A few routes (e.g. convert-to-invoice's
// QUOTATION_MOVED_TO_PRE_INVOICE) send preInvoiceId at the top level instead;
// it is folded into details so callers read it in one place.
const errorDetails = (
  errorData: Record<string, unknown>,
): { details?: Record<string, unknown> } => {
  const raw = errorData.details;
  const details =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? { ...(raw as Record<string, unknown>) }
      : {};
  if (typeof errorData.preInvoiceId === "string" && !details.preInvoiceId)
    details.preInvoiceId = errorData.preInvoiceId;
  return Object.keys(details).length ? { details } : {};
};

// Error body → ApiResponse (shared by fetch and XHR requests).
const errorResponse = <T>(
  status: number,
  errorData: Record<string, any>,
): ApiResponse<T> => {
  if (errorData.message === "Token is not valid") {
    triggerInvalidTokenEvent();
  }
  const rawErrors = errorData.errors;
  const errors = Array.isArray(rawErrors)
    ? rawErrors
        .map((item: any) => ({
          field: item?.field ? String(item.field) : undefined,
          message: String(item?.message || "").trim(),
        }))
        .filter((item: ApiErrorDetail) => item.message)
    : rawErrors && typeof rawErrors === "object"
      ? Object.entries(rawErrors)
          .map(([field, message]) => ({
            field,
            message: String(message || "").trim(),
          }))
          .filter((item: ApiErrorDetail) => item.message)
      : undefined;

  return {
    error: errorData.message || `Request failed (HTTP ${status})`,
    errors,
    status: status,
    ...(typeof errorData.code === "string" && { code: errorData.code }),
    ...(typeof errorData.stage === "string" && {
      stage: errorData.stage,
    }),
    ...(Number.isInteger(errorData.photoIndex) && {
      photoIndex: errorData.photoIndex,
    }),
    ...errorDetails(errorData),
  };
};

class ApiService {
  constructor(private baseUrl: string) {}

  private async request<T>(
    endpoint: string,
    options?: RequestInit,
  ): Promise<ApiResponse<T>> {
    try {
      const token = localStorage.getItem("auth_token");
      // FormData: the browser sets multipart/form-data with its boundary.
      const isForm =
        typeof FormData !== "undefined" && options?.body instanceof FormData;
      const headers: HeadersInit = {
        ...(!isForm && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options?.headers,
      };

      const requestUrl = `${this.baseUrl.replace(/\/+$/, "")}/${endpoint.replace(/^\/+/, "")}`;

      const response = await fetch(requestUrl, {
        ...options,
        headers,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return errorResponse<T>(response.status, errorData);
      }

      const data = await response.json();
      if (
        data &&
        (data as { message?: string }).message === "Token is not valid"
      ) {
        triggerInvalidTokenEvent();
      }
      return { data };
    } catch (error) {
      const name = (error as { name?: string } | null)?.name;
      // No response: an aborted/timed-out request, or fetch's TypeError for a
      // network/CORS failure.
      const code =
        name === "TimeoutError" || name === "AbortError"
          ? "TIMEOUT"
          : error instanceof TypeError
            ? "NETWORK_ERROR"
            : undefined;
      return {
        error: error instanceof Error ? error.message : "Unknown error",
        ...(code && { code }),
      };
    }
  }

  async get<T>(
    endpoint: string,
    options?: RequestInit,
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: "GET", ...(options || {}) });
  }

  async post<T>(endpoint: string, body?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  async put<T>(endpoint: string, body?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "PUT",
      body: JSON.stringify(body),
    });
  }

  async patch<T>(endpoint: string, body?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
  }

  async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: "DELETE" });
  }

  /** multipart/form-data POST; aborts after timeoutMs. */
  async postForm<T>(
    endpoint: string,
    form: FormData,
    { timeoutMs }: { timeoutMs?: number } = {},
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "POST",
      body: form,
      ...(timeoutMs && { signal: AbortSignal.timeout(timeoutMs) }),
    });
  }

  /** multipart/form-data PUT; aborts after timeoutMs. */
  async putForm<T>(
    endpoint: string,
    form: FormData,
    { timeoutMs }: { timeoutMs?: number } = {},
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "PUT",
      body: form,
      ...(timeoutMs && { signal: AbortSignal.timeout(timeoutMs) }),
    });
  }

  /**
   * JSON request that reports upload progress (fetch can't). `onProgress`
   * gets the share of the request body sent, 0-1; after 1 the server is
   * still working (e.g. storing photos). Same result shape as `request`.
   */
  sendWithProgress<T>(
    method: "POST" | "PUT" | "PATCH",
    endpoint: string,
    body: unknown,
    onProgress?: (fraction: number) => void,
  ): Promise<ApiResponse<T>> {
    return new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open(
        method,
        `${this.baseUrl.replace(/\/+$/, "")}/${endpoint.replace(/^\/+/, "")}`,
      );
      xhr.setRequestHeader("Content-Type", "application/json");
      const token = localStorage.getItem("auth_token");
      if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0)
          onProgress?.(Math.min(1, event.loaded / event.total));
      };
      xhr.upload.onload = () => onProgress?.(1);
      const parse = () => {
        try {
          return xhr.responseText ? JSON.parse(xhr.responseText) : {};
        } catch {
          return {};
        }
      };
      xhr.onload = () => {
        const data = parse();
        if (xhr.status < 200 || xhr.status >= 300) {
          resolve(errorResponse<T>(xhr.status, data));
          return;
        }
        if (data?.message === "Token is not valid") triggerInvalidTokenEvent();
        resolve({ data: data as T });
      };
      xhr.onerror = () =>
        resolve({ error: "Couldn't reach the server", code: "NETWORK_ERROR" });
      xhr.ontimeout = () =>
        resolve({ error: "The request timed out", code: "TIMEOUT" });
      xhr.send(JSON.stringify(body));
    });
  }
}

export const api = new ApiService(API_BASE_URL);
export const ecomApi = new ApiService(ECOM_API_BASE_URL);
export const adminApi = new ApiService(ADMIN_API_BASE_URL);
