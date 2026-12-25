import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * A one-shot link parameter (`?job=…`, `?post=…`) set by a notification:
 * the screen reads it, acts once, then clears it so a refresh or Back
 * doesn't repeat the action.
 */
export function useDeepLinkParam(name: string) {
  const [params, setParams] = useSearchParams();
  const value = params.get(name);
  const clear = useCallback(
    () =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.delete(name);
          return next;
        },
        { replace: true },
      ),
    [name, setParams],
  );
  return [value, clear] as const;
}

/** Scroll a card into view and ring it for a moment. */
export function spotlight(element: HTMLElement, reduceMotion: boolean) {
  element.scrollIntoView({
    block: "center",
    behavior: reduceMotion ? "auto" : "smooth",
  });
  if (!element.hasAttribute("tabindex")) element.setAttribute("tabindex", "-1");
  element.focus({ preventScroll: true });
  element.classList.remove("nnt-spotlight");
  // Restart the ring if it is already showing.
  void element.offsetWidth;
  element.classList.add("nnt-spotlight");
  window.setTimeout(() => element.classList.remove("nnt-spotlight"), 2600);
}
