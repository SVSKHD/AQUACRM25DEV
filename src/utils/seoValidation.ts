import type { SeoRecord } from "../services/seoMappingService";

// Client-side SEO checks shared by the SEO editor and "Fill with Claude"
// saves; they mirror the backend limits so errors show before a request.

export const isAbsoluteHttpUrl = (value = "") => {
  if (!value.trim()) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

export const validateSeoPayload = (record: SeoRecord) => {
  const errors: string[] = [];
  const keywords = record.keywords || [];

  if (!record.title?.trim()) errors.push("title: required");
  if ((record.title || "").length > 120) {
    errors.push("title: maximum 120 characters");
  }
  if ((record.description || "").length > 500) {
    errors.push("description: maximum 500 characters");
  }
  if (keywords.length > 50) errors.push("keywords: maximum 50 keywords");

  keywords.forEach((keyword, index) => {
    if (keyword.length > 100) {
      errors.push(`keywords[${index + 1}]: maximum 100 characters`);
    }
  });

  if (!isAbsoluteHttpUrl(record.canonicalUrl || "")) {
    errors.push("canonicalUrl: enter a valid http/https URL");
  }
  if (!isAbsoluteHttpUrl(record.ogImage || "")) {
    errors.push("ogImage: enter a valid http/https URL");
  }
  if (!isAbsoluteHttpUrl(record.twitterImage || "")) {
    errors.push("twitterImage: enter a valid http/https URL");
  }

  return errors;
};
