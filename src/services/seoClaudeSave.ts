import { seoMappingService, type SeoRecord } from "./seoMappingService";
import { validateSeoPayload } from "../utils/seoValidation";

// Saves SEO suggestions staff approved from "Fill with Claude" (same checks
// as the SEO editor). Existing records are patched, new ones created.

export type SeoSaveOutcome = {
  saved: SeoRecord[];
  failed: Array<{ pageKey: string; error: string }>;
};

export const saveSeoSuggestions = async (
  rows: SeoRecord[],
  existingIdFor: (pageKey: string) => string | undefined,
): Promise<SeoSaveOutcome> => {
  const saved: SeoRecord[] = [];
  const failed: SeoSaveOutcome["failed"] = [];

  for (const row of rows) {
    const payload: SeoRecord = { ...row };
    delete payload._id;
    const validationErrors = validateSeoPayload(payload);
    if (validationErrors.length) {
      failed.push({
        pageKey: row.pageKey,
        error: validationErrors.join(" • "),
      });
      continue;
    }
    const id = existingIdFor(row.pageKey);
    const response = id
      ? await seoMappingService.updateSeo(id, payload)
      : await seoMappingService.createSeo(payload);
    if (response.error || !response.data?.data) {
      const details = (response.errors || [])
        .map((item) => `${item.field ? `${item.field}: ` : ""}${item.message}`)
        .filter(Boolean);
      failed.push({
        pageKey: row.pageKey,
        error: [response.error || "Not saved", ...details].join(" • "),
      });
      continue;
    }
    saved.push(response.data.data);
  }
  return { saved, failed };
};
