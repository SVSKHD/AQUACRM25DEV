import {
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { GripVertical, X } from "lucide-react";
import { LiquidIconButton } from "./liquid";
import { useDrawerLook, useHtmlDark } from "./drawerTheme";
import useExitGhost from "./useExitGhost";

/** Length of the new-UI closing animation (newui/drawers.css). */
const NUI_DRAWER_EXIT_MS = 200;

type ResizableFloatingSidebarProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  /** Fixed bar between the header and the scroll area (section nav, filters). */
  toolbar?: ReactNode;
  /** Fixed action bar below the scroll area; it never overlaps the content. */
  footer?: ReactNode;
  widthStorageKey?: string;
  initialWidth?: number;
  minWidth?: number;
  maxWidth?: number;
  resizable?: boolean;
  /**
   * false: no backdrop and no scroll lock, so the page stays usable beside
   * the drawer; outside clicks don't close it and Escape only does while
   * focus is inside it.
   */
  modal?: boolean;
  /** Current width in px while open (e.g. to make room for a docked drawer). */
  onWidthChange?: (width: number) => void;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

export default function ResizableFloatingSidebar({
  open,
  onClose,
  title,
  subtitle,
  children,
  toolbar,
  footer,
  widthStorageKey = "aquacrm:floating-sidebar-width",
  initialWidth = 480,
  minWidth = 400,
  maxWidth = 960,
  resizable = true,
  modal = true,
  onWidthChange,
}: ResizableFloatingSidebarProps) {
  // Inside the new UI (/app) the drawer takes the new-UI look and follows the
  // app theme; elsewhere it is the always-dark classic drawer.
  const isNewUi = useDrawerLook() === "newui";
  const appDark = useHtmlDark(isNewUi);
  const [width, setWidth] = useState(initialWidth);
  const [mobileViewportHeight, setMobileViewportHeight] = useState<
    number | null
  >(null);
  const widthRef = useRef(initialWidth);
  const resizingRef = useRef(false);
  const startXRef = useRef(0);
  const startWidthRef = useRef(initialWidth);
  const asideRef = useRef<HTMLElement>(null);
  // New UI: animate out when it closes or its parent removes it. Classic
  // closes at once, as before.
  const overlayRef = useRef<HTMLDivElement>(null);
  useExitGhost(overlayRef, open && isNewUi, NUI_DRAWER_EXIT_MS);
  // Callers usually pass an inline onClose; keeping it in a ref stops the
  // open effect below from re-running (and resetting state) on every
  // keystroke in the drawer's fields.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const viewportMaxWidth = () =>
    typeof window === "undefined"
      ? maxWidth
      : Math.min(maxWidth, Math.max(minWidth, window.innerWidth - 80));

  const setSidebarWidth = (next: number) => {
    widthRef.current = next;
    setWidth(next);
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = Number(window.localStorage.getItem(widthStorageKey));
    if (Number.isFinite(saved) && saved > 0) {
      setSidebarWidth(clamp(saved, minWidth, viewportMaxWidth()));
    }
  }, [minWidth, maxWidth, widthStorageKey]);

  useEffect(() => {
    if (!open) return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousBodyPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;

    if (modal) {
      document.body.style.overflow = "hidden";
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`;
      }
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Non-modal: Escape in the page belongs to the page.
      if (!modal && !asideRef.current?.contains(document.activeElement)) return;
      onCloseRef.current();
    };

    const onResize = () => {
      setSidebarWidth(clamp(widthRef.current, minWidth, viewportMaxWidth()));
    };

    const updateMobileViewportHeight = () => {
      const viewport = window.visualViewport;
      setMobileViewportHeight(viewport?.height || window.innerHeight);
    };

    updateMobileViewportHeight();

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    window.visualViewport?.addEventListener(
      "resize",
      updateMobileViewportHeight,
    );
    window.visualViewport?.addEventListener(
      "scroll",
      updateMobileViewportHeight,
    );

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      window.visualViewport?.removeEventListener(
        "resize",
        updateMobileViewportHeight,
      );
      window.visualViewport?.removeEventListener(
        "scroll",
        updateMobileViewportHeight,
      );
      setMobileViewportHeight(null);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      if (modal) {
        document.body.style.overflow = previousBodyOverflow;
        document.body.style.paddingRight = previousBodyPaddingRight;
      }
    };
  }, [open, minWidth, maxWidth, modal]);

  useEffect(() => {
    if (open) onWidthChange?.(width);
  }, [open, width, onWidthChange]);

  const beginResize = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!resizable || window.innerWidth < 768) return;

    resizingRef.current = true;
    startXRef.current = event.clientX;
    startWidthRef.current = widthRef.current;
    event.currentTarget.setPointerCapture(event.pointerId);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  };

  const resize = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!resizingRef.current) return;

    // The drawer is anchored to the right, so dragging left increases width.
    const delta = startXRef.current - event.clientX;
    const next = clamp(
      startWidthRef.current + delta,
      minWidth,
      viewportMaxWidth(),
    );
    setSidebarWidth(next);
  };

  const endResize = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!resizingRef.current) return;

    resizingRef.current = false;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer capture may already be released by the browser.
    }

    document.body.style.cursor = "";
    document.body.style.userSelect = "";

    if (typeof window !== "undefined") {
      window.localStorage.setItem(widthStorageKey, String(widthRef.current));
    }
  };

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={overlayRef}
      className={
        modal
          ? isNewUi
            ? "aquacrm-dialog-overlay nui-drawer-scrim fixed inset-0 z-[9999]"
            : "aquacrm-dialog-overlay fixed inset-0 z-[9999] bg-black/70 backdrop-blur-[3px]"
          : "aquacrm-dialog-docked pointer-events-none fixed inset-0 z-[9999]"
      }
      onMouseDown={modal ? onClose : undefined}
    >
      <aside
        ref={asideRef}
        className={`aquacrm-dialog-shell ${isNewUi ? `nui-layer nui-drawer${appDark ? " dark" : ""} fixed bottom-3 right-3 top-3 w-[calc(100vw-1.5rem)]` : "dark fixed bottom-2 right-2 top-2 w-[calc(100vw-1rem)]"} md:w-auto${modal ? "" : " pointer-events-auto"}`}
        style={{
          width: isNewUi
            ? `min(calc(100vw - 1.5rem), ${width}px)`
            : `min(calc(100vw - 1rem), ${width}px)`,
          ...(mobileViewportHeight &&
          typeof window !== "undefined" &&
          window.innerWidth < 768
            ? { height: `${mobileViewportHeight}px` }
            : {}),
        }}
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal={modal}
      >
        <div
          className={`aquacrm-dialog-surface ${footer ? "aquacrm-dialog-has-footer " : ""}relative flex h-full min-h-0 flex-col ${isNewUi ? "nui-drawer-surface" : "overflow-hidden rounded-[20px] border border-white/15 bg-slate-950/95 shadow-[0_24px_80px_rgba(0,0,0,0.55)] ring-1 ring-black/20 backdrop-blur-2xl"}`}
        >
          {resizable && (
            <button
              type="button"
              aria-label="Resize sidebar"
              title="Drag to resize"
              onPointerDown={beginResize}
              onPointerMove={resize}
              onPointerUp={endResize}
              onPointerCancel={endResize}
              className={
                isNewUi
                  ? "nui-drawer-resize hidden touch-none md:block"
                  : "group absolute inset-y-0 left-0 z-30 hidden w-6 -translate-x-1/2 cursor-col-resize touch-none items-center justify-center md:flex"
              }
            >
              {!isNewUi && (
                <span className="flex h-28 w-4 items-center justify-center rounded-full border border-white/15 bg-slate-800/95 text-white/80 shadow-2xl transition group-hover:bg-sky-600 group-hover:text-white">
                  <GripVertical className="h-4 w-4" />
                </span>
              )}
            </button>
          )}

          {isNewUi ? (
            <header className="aquacrm-dialog-header nui-drawer-head">
              <div className="nui-drawer-head-text">
                <h2 className="nui-drawer-title">{title}</h2>
                {subtitle && <p className="nui-drawer-sub">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sidebar"
                className="nui-drawer-close"
              >
                <X aria-hidden="true" />
              </button>
            </header>
          ) : (
            <header className="aquacrm-dialog-header flex flex-shrink-0 items-start justify-between gap-4 border-b border-white/10 bg-slate-950/90 px-5 py-4 backdrop-blur-2xl">
              <div className="min-w-0">
                <h2 className="truncate text-lg font-black text-white sm:text-xl">
                  {title}
                </h2>
                {subtitle && (
                  <p className="mt-1 text-xs leading-relaxed text-white/45">
                    {subtitle}
                  </p>
                )}
              </div>
              <LiquidIconButton
                type="button"
                onClick={onClose}
                aria-label="Close sidebar"
                className="flex-shrink-0"
              >
                <X className="h-5 w-5" />
              </LiquidIconButton>
            </header>
          )}

          {toolbar && (
            <div
              className={
                isNewUi
                  ? "aquacrm-dialog-toolbar nui-drawer-toolbar"
                  : "aquacrm-dialog-toolbar flex-shrink-0 border-b border-white/10 bg-slate-950/90 px-5 py-2 backdrop-blur-2xl"
              }
            >
              {toolbar}
            </div>
          )}

          <div
            className={`aquacrm-dialog-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain ${isNewUi ? "nui-drawer-body" : "scrollbar-hide px-5 py-5"}`}
          >
            {children}
          </div>

          {footer && (
            <footer
              className={
                isNewUi
                  ? "aquacrm-dialog-footer nui-drawer-foot"
                  : "aquacrm-dialog-footer flex-shrink-0 border-t border-white/10 bg-slate-950/95 px-5 py-3 backdrop-blur-2xl"
              }
            >
              {footer}
            </footer>
          )}
        </div>
      </aside>
    </div>,
    document.body,
  );
}
