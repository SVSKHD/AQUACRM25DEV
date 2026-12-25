import { useCallback, useEffect, useState } from "react";

// Recent searches for one screen's search box, kept in this browser
// (localStorage "aquacrm:recent-searches:<screen>"). Only what was typed in
// the search box is stored: never values, ids from the URL or results.

export const RECENT_LIMIT = 8;
const PREFIX = "aquacrm:recent-searches:";

/** Newest first, without duplicates (case-insensitive), at most `limit`. */
export const addRecent = (
  list: string[],
  query: string,
  limit = RECENT_LIMIT,
): string[] => {
  const text = query.trim();
  if (text.length < 2) return list;
  const lower = text.toLowerCase();
  return [text, ...list.filter((item) => item.toLowerCase() !== lower)].slice(
    0,
    limit,
  );
};

export const readRecent = (screen: string): string[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFIX + screen) || "[]");
    return Array.isArray(raw)
      ? raw
          .filter((item): item is string => typeof item === "string")
          .slice(0, RECENT_LIMIT)
      : [];
  } catch {
    return [];
  }
};

const writeRecent = (screen: string, list: string[]) => {
  try {
    if (list.length)
      localStorage.setItem(PREFIX + screen, JSON.stringify(list));
    else localStorage.removeItem(PREFIX + screen);
  } catch {
    // Storage full or blocked: recent searches just aren't kept.
  }
};

/**
 * Remembers `query` once it has stayed the same for `settleMs` (so each
 * keystroke isn't saved), or at once through `remember`.
 */
export function useRecentSearches(
  screen: string,
  query: string,
  settleMs = 1200,
) {
  const [recent, setRecent] = useState<string[]>(() => readRecent(screen));

  const remember = useCallback(
    (text: string) => {
      setRecent((current) => {
        const next = addRecent(current, text);
        if (next !== current) writeRecent(screen, next);
        return next;
      });
    },
    [screen],
  );

  useEffect(() => {
    if (query.trim().length < 2) return;
    const timer = window.setTimeout(() => remember(query), settleMs);
    return () => window.clearTimeout(timer);
  }, [query, settleMs, remember]);

  const clear = useCallback(() => {
    writeRecent(screen, []);
    setRecent([]);
  }, [screen]);

  const forget = useCallback(
    (text: string) => {
      setRecent((current) => {
        const next = current.filter((item) => item !== text);
        writeRecent(screen, next);
        return next;
      });
    },
    [screen],
  );

  return { recent, remember, clear, forget };
}
