import { useDeferredValue, useEffect, useState } from "react";

const EMPTY: never[] = [];

/**
 * A list to render without freezing the page.
 *
 * - First render of the screen: starts empty and fills in at background
 *   priority, so switching to a screen with a long list never blocks the
 *   frame (React renders it in slices between frames).
 * - Afterwards: short lists (≤ `threshold`) update at once, so search and
 *   filters feel instant; longer ones stay deferred, so typing never waits
 *   for them.
 *
 * `catchingUp` is true while the first rows aren't ready yet: show the
 * skeleton then, not "no results".
 */
export function useDeferredList<T>(list: T[], threshold = 60) {
  const deferred = useDeferredValue<T[]>(
    list,
    // Static / server rendering has no frames to protect.
    typeof window === "undefined" ? list : EMPTY,
  );
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!settled && deferred === list) setSettled(true);
  }, [settled, deferred, list]);

  const shown = settled && list.length <= threshold ? list : deferred;
  const catchingUp = shown !== list && shown.length === 0 && list.length > 0;
  return { shown, catchingUp };
}
