import {
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

/*
 * Keyboard navigation between the main menu and the secondary menu, shared by
 * the classic shell (pages/Dashboard.tsx) and the new UI (newui/NewApp.tsx).
 *
 *   Alt + ↑ / Alt + ↓   previous / next main-menu entry
 *   Alt + 1 … 9         main-menu entry by position (only when onJumpMain)
 *   [ / ]               previous / next secondary (sub-tab) entry
 *   ?                   keyboard shortcuts manual
 *
 * Like the screens' own "/" and "N" keys, these are ignored while typing in a
 * field, while a dialog or drawer is open, with a key held down (repeat), and
 * when something else already handled the key. Alt + ← / → are left alone:
 * they are the browser's Back and Forward.
 */

export interface NavHotkeyHandlers {
  onPrevMain?: () => void;
  onNextMain?: () => void;
  /** Zero-based position. */
  onJumpMain?: (index: number) => void;
  onPrevSub?: () => void;
  onNextSub?: () => void;
  onHelp?: () => void;
}

export const isTypingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) ||
    target.getAttribute("role") === "combobox");

export const isDialogOpen = () =>
  typeof document !== "undefined" &&
  Boolean(document.querySelector('[aria-modal="true"], [role="dialog"]'));

/** Which handler a key press asks for, or null. Exported for tests. */
export function navHotkeyAction(event: {
  key: string;
  code: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}):
  | { type: "prevMain" | "nextMain" | "prevSub" | "nextSub" | "help" }
  | { type: "jumpMain"; index: number }
  | null {
  if (event.ctrlKey || event.metaKey) return null;
  if (event.altKey) {
    if (event.shiftKey) return null;
    if (event.key === "ArrowUp") return { type: "prevMain" };
    if (event.key === "ArrowDown") return { type: "nextMain" };
    const digit = /^Digit([1-9])$/.exec(event.code);
    if (digit) return { type: "jumpMain", index: Number(digit[1]) - 1 };
    return null;
  }
  if (event.key === "?") return { type: "help" };
  if (event.shiftKey) return null;
  if (event.key === "[") return { type: "prevSub" };
  if (event.key === "]") return { type: "nextSub" };
  return null;
}

export default function useNavHotkeys(handlers: NavHotkeyHandlers) {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat) return;
      const action = navHotkeyAction(event);
      if (!action) return;
      if (isTypingTarget(event.target) || isDialogOpen()) return;
      const h = ref.current;
      const run =
        action.type === "jumpMain"
          ? h.onJumpMain && (() => h.onJumpMain!(action.index))
          : {
              prevMain: h.onPrevMain,
              nextMain: h.onNextMain,
              prevSub: h.onPrevSub,
              nextSub: h.onNextSub,
              help: h.onHelp,
            }[action.type];
      if (!run) return;
      event.preventDefault();
      run();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** Next index in a list of `length`, wrapping around. */
export const cycleIndex = (current: number, step: -1 | 1, length: number) =>
  length ? (Math.max(0, current) + step + length) % length : 0;

/**
 * Arrow keys inside a horizontal menu of links or buttons: ← / → move to the
 * previous / next visible entry and open it, Home / End the first / last.
 * Entries are the elements matching `selector` inside the menu.
 */
export function menuArrowKeyHandler(selector: string) {
  return (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const entries = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(selector),
    ).filter((entry) => entry.offsetParent !== null);
    const index = entries.findIndex((entry) =>
      entry.contains(event.target as Node),
    );
    if (index < 0 || !entries.length) return;
    event.preventDefault();
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? entries.length - 1
          : cycleIndex(
              index,
              event.key === "ArrowLeft" ? -1 : 1,
              entries.length,
            );
    entries[next].focus();
    entries[next].click();
  };
}
