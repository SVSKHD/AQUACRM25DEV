import { useState } from "react";

export type CatalogView = "grid" | "table";

/** Cards or table, remembered in this browser under `storageKey`. */
export function useCatalogView(storageKey: string, fallback: CatalogView) {
  const [view, setView] = useState<CatalogView>(() => {
    const saved = localStorage.getItem(storageKey);
    return saved === "grid" || saved === "table" ? saved : fallback;
  });
  const chooseView = (next: CatalogView) => {
    setView(next);
    localStorage.setItem(storageKey, next);
  };
  return [view, chooseView] as const;
}
