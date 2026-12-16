import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import useExitGhost from "../components/ui/useExitGhost";

/** Length of the closing animation (newui/dialogs.css). */
const EXIT_MS = 160;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface NuiDialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Line under the title. */
  subtitle?: ReactNode;
  /** Chips or status shown beside the title. */
  meta?: ReactNode;
  /** Footer buttons, right-aligned (stacked on phones). */
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  closeLabel?: string;
  children: ReactNode;
}

/**
 * The new UI's centred dialog (prototype `.dialog`): new-UI surface over a
 * plain scrim, header with title and round close button, scrolling body and a
 * footer bar; a bottom sheet on phones. Escape and a scrim click close it,
 * Tab stays inside, and focus returns to where it was. Rendered in a portal
 * with the new-UI tokens (.nui-layer) and app-theme `dark:` styles
 * (.nui-modal). Styles: newui/dialogs.css.
 */
export default function NuiDialog({
  open,
  onClose,
  title,
  subtitle,
  meta,
  footer,
  size = "md",
  closeLabel = "Close",
  children,
}: NuiDialogProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const scrimRef = useRef<HTMLDivElement | null>(null);
  useExitGhost(scrimRef, open, EXIT_MS);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      // Bubble phase: an open Liquid menu inside handles Escape first and
      // stops it here.
      if (event.key === "Escape") {
        if (event.defaultPrevented) return;
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const items = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE),
      ).filter((item) => item.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panelRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (previous && document.contains(previous)) previous.focus();
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={scrimRef}
      className="nui-layer nui-modal nui-modal-scrim nui-dlg-scrim"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`nui-dlg is-${size}`}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="nui-dlg-head">
          <div className="nui-dlg-head-text">
            <h2 id={titleId} className="nui-dlg-title">
              {title}
            </h2>
            {subtitle && <p className="nui-dlg-sub">{subtitle}</p>}
            {meta && <div className="nui-dlg-meta">{meta}</div>}
          </div>
          <button
            type="button"
            className="nui-dlg-close"
            onClick={onClose}
            aria-label={closeLabel}
          >
            <X aria-hidden="true" />
          </button>
        </header>
        <div className="nui-dlg-body">{children}</div>
        {footer && <footer className="nui-dlg-foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

/** A labelled section inside a dialog body. */
export function NuiDialogSection({
  title,
  aside,
  children,
}: {
  title: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="nui-dlg-section">
      <div className="nui-dlg-section-head">
        <h3>{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Label / value rows (a definition list). */
export function NuiFacts({
  items,
}: {
  items: Array<{ label: string; value: ReactNode; wide?: boolean }>;
}) {
  return (
    <dl className="nui-facts">
      {items.map((item) => (
        <div key={item.label} className={item.wide ? "is-wide" : undefined}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
