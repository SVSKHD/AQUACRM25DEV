import { useLayoutEffect, useRef, type RefObject } from "react";

/*
 * A short "this changed" motion on an element that stays mounted: when `key`
 * changes, the element plays from `from` (opacity and/or a small offset) to
 * its resting state. Web Animations API, no fill, so nothing (no transform,
 * no opacity) is left on the element afterwards. Nothing remounts, so state
 * and focus are kept. Not on the first render, not with reduced motion; a new
 * change cancels the running one (latest wins).
 */

export type ChangeFrom = { opacity?: number; x?: number; y?: number };

export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Matches --ease-out in newui/newui.css. */
export const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

export default function useChangeMotion(
  ref: RefObject<HTMLElement | null>,
  key: unknown,
  /** Start state for this change, or null to skip it. Read at change time. */
  getFrom: () => ChangeFrom | null,
  duration = 220,
) {
  const first = useRef(true);
  const running = useRef<Animation | null>(null);
  const getFromRef = useRef(getFrom);
  getFromRef.current = getFrom;

  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const element = ref.current;
    if (!element || typeof element.animate !== "function") return;
    if (prefersReducedMotion()) return;
    const from = getFromRef.current();
    if (!from) return;
    running.current?.cancel();
    const x = from.x ?? 0;
    const y = from.y ?? 0;
    const start: Keyframe = { opacity: from.opacity ?? 1 };
    const end: Keyframe = { opacity: 1 };
    if (x || y) {
      start.transform = `translate3d(${x}px, ${y}px, 0)`;
      end.transform = "translate3d(0, 0, 0)";
    }
    running.current = element.animate([start, end], {
      duration,
      easing: EASE_OUT,
    });
    running.current.onfinish = () => {
      running.current = null;
    };
  }, [key, ref, duration]);

  useLayoutEffect(() => () => running.current?.cancel(), []);
}
