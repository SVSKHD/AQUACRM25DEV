import { type RefObject, useLayoutEffect } from "react";

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/** Elements whose scroll position the copy keeps (drawer and dialog bodies). */
const SCROLLERS = ".aquacrm-dialog-scroll, .nui-dlg-body, .nui-dlg-table-wrap";

/**
 * Closing animation for a portal-rendered drawer or dialog.
 *
 * While `active`, `ref` points at the element the portal renders. When it
 * leaves the page (closed, or its parent unmounts it), a static copy of it
 * takes its place for `durationMs` with the "is-closing" class, so CSS can
 * animate it out, then the copy is removed. The copy is inert, hidden from
 * assistive tech and lets clicks through, so the page is usable at once;
 * nothing of the real drawer or its components stays mounted.
 *
 * With reduced motion there is no copy: it disappears at once.
 */
export default function useExitGhost(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  durationMs: number,
) {
  useLayoutEffect(() => {
    if (!active) return;
    const node = ref.current;
    const parent = node?.parentNode;
    if (!node || !parent) return;
    // When `active` turns false React has already removed the node by the
    // time this cleanup runs, and a detached node reports scrollTop 0, so
    // remember the scroll positions as they change.
    const scrolled = new Map<Element, number>();
    const onScroll = (event: Event) => {
      const target = event.target as Element;
      if (target instanceof Element && target.matches(SCROLLERS)) {
        scrolled.set(target, target.scrollTop);
      }
    };
    node.addEventListener("scroll", onScroll, true);
    return () => {
      node.removeEventListener("scroll", onScroll, true);
      if (prefersReducedMotion()) return;
      // Decide once React has finished this commit: a drawer that is still
      // on the page wasn't closed (React Strict Mode re-runs effects on
      // mount in development), so no closing copy, which would otherwise
      // animate out on top of every drawer as it opens.
      queueMicrotask(() => {
        if (node.isConnected) return;
        showGhost();
      });
    };

    function showGhost() {
      if (!node || !parent) return;
      const ghost = node.cloneNode(true) as HTMLElement;
      ghost.classList.add("is-closing");
      ghost.setAttribute("inert", "");
      ghost.setAttribute("aria-hidden", "true");
      ghost.style.pointerEvents = "none";
      ghost.removeAttribute("id");
      ghost.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
      // Only a picture of the drawer: screens that skip shortcuts while a
      // dialog is open (role="dialog" / aria-modal) shouldn't see it as one.
      [ghost, ...ghost.querySelectorAll("[role], [aria-modal]")].forEach(
        (el) => {
          el.removeAttribute("role");
          el.removeAttribute("aria-modal");
        },
      );
      if (node.parentNode === parent) {
        parent.insertBefore(ghost, node.nextSibling);
      } else {
        parent.appendChild(ghost);
      }
      // A fresh copy starts scrolled to the top; keep where the user was.
      const from = node.querySelectorAll<HTMLElement>(SCROLLERS);
      const to = ghost.querySelectorAll<HTMLElement>(SCROLLERS);
      from.forEach((el, index) => {
        if (to[index]) to[index].scrollTop = scrolled.get(el) ?? el.scrollTop;
      });
      // Typed values live in properties, which a copy doesn't carry.
      const fields = "input, textarea, select";
      const ghostFields = ghost.querySelectorAll<HTMLInputElement>(fields);
      node.querySelectorAll<HTMLInputElement>(fields).forEach((el, index) => {
        const copy = ghostFields[index];
        if (!copy || el.type === "file") return;
        if (el.type === "checkbox" || el.type === "radio") {
          copy.checked = el.checked;
        } else {
          copy.value = el.value;
        }
      });
      window.setTimeout(() => ghost.remove(), durationMs);
    }
  }, [active, durationMs, ref]);
}
