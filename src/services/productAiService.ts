import { adminApi, api } from "./api";
import type { ProductImageMode, ProductSeoCopy } from "../utils/productAi";

// Calls behind "Fill with Claude" and "Create with GPT Image" in the product
// form. Results are { data?, error?, code? } like every service here.

export type ProductAiInput = {
  title: string;
  brand?: string;
  category?: string;
  subcategory?: string;
  keywords?: string;
  sku?: string;
  description?: string;
  note?: string;
};

export const productAiService = {
  /** Claude's description, keywords and SEO copy (one paid Claude call). */
  fill: (input: ProductAiInput) => api.post<unknown>("/ai/product-fill", input),

  /** GPT Image switch, problems, budget and price of each mode. */
  imageStatus: () => api.get<unknown>("/ai/product-image"),

  /** One paid picture; the same requestId never pays twice. */
  createImage: (
    input: ProductAiInput & {
      mode: ProductImageMode;
      requestId: string;
      photo?: string;
    },
  ) => api.post<unknown>("/ai/product-image", input),

  /** Saves reviewed SEO copy for the product page (after the product saved). */
  applySeo: (pageKey: string, copy: ProductSeoCopy) =>
    adminApi.post<unknown>("/seo/claude-apply", { pageKey, copy }),
};
