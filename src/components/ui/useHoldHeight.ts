import { useEffect, useLayoutEffect, useRef } from "react";

/*
 * Keeps a results area from shrinking when a filter changes (month → quarter,
 * another period, …). Without it the page gets shorter, the browser pulls
 * the scroll position up and everything below the filters jumps.
 *
 * Attach the returned ref to a plain wrapper around the results. Each time
 * `key` changes, the wrapper keeps at least the height it had just before the
 * change (set before paint, so nothing flickers). It can still grow. A
 * remount (leaving the screen) starts afresh.
 */
export default function useHoldHeight<T extends HTMLElement = HTMLDivElement>(
  key: unknown,
) {
  const ref = useRef<T>(null);
  const lastHeight = useRef(0);
  const firstKey = useRef(true);

  // Watch the element's height. Checked after every render, because the
  // element may mount later (e.g. once data has loaded) or be replaced.
  const observed = useRef<{ element: T; observer: ResizeObserver } | null>(
    null,
  );
  useEffect(() => {
    const element = ref.current;
    if (observed.current?.element === element) return;
    observed.current?.observer.disconnect();
    observed.current = null;
    lastHeight.current = 0;
    if (!element || typeof ResizeObserver === "undefined") return;
    // Contain the children's margins from the start (flow-root lays out like
    // block otherwise). A held min-height can stop the last child's bottom
    // margin collapsing through the element, so without this the first held
    // change would itself shift the page by that margin.
    if (getComputedStyle(element).display === "block")
      element.style.display = "flow-root";
    lastHeight.current = element.offsetHeight;
    const observer = new ResizeObserver(() => {
      lastHeight.current = element.offsetHeight;
    });
    observer.observe(element);
    observed.current = { element, observer };
  });
  useEffect(
    () => () => {
      // Forget it too, so a remount (React Strict Mode) attaches again.
      observed.current?.observer.disconnect();
      observed.current = null;
    },
    [],
  );

  useLayoutEffect(() => {
    if (firstKey.current) {
      firstKey.current = false;
      return;
    }
    const element = ref.current;
    if (!element || !lastHeight.current) return;
    const held = Number.parseFloat(element.style.minHeight) || 0;
    element.style.minHeight = `${Math.max(held, lastHeight.current)}px`;
  }, [key]);

  return ref;
}
