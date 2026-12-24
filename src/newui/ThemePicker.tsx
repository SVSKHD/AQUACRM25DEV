import { useEffect, useRef, type MouseEvent } from "react";
import { Check, Eye } from "lucide-react";
import SidebarDialog from "../components/ui/SidebarDialog";
import { LiquidButton } from "../components/ui/liquid";
import { useTheme, type ThemeOrigin } from "../contexts/ThemeContext";
import { THEME_CATEGORIES, themesIn, type AppTheme } from "../utils/appThemes";
import "./themePicker.css";

/*
 * Themes drawer (new UI). Picking a theme previews it on the whole app at
 * once; nothing is saved until "Use this theme". Cancel, Escape or closing
 * the drawer goes back to the theme in use. "Preview full screen" hides the
 * drawer and leaves a small bar (ThemePreviewBar) to keep or cancel.
 */

const originOf = (event: MouseEvent<HTMLElement>): ThemeOrigin => {
  const box = event.currentTarget.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};

/** A small picture of the app in a theme: wallpaper, bar, card, dock. */
export function ThemeSwatch({ theme }: { theme: AppTheme }) {
  return (
    <span
      aria-hidden="true"
      className={`nui-swatch nui-swatch-${theme.base} nui-theme-${theme.id} ntp-swatch`}
    >
      <span className="ntp-bar">
        <i className="ntp-logo" />
        <i className="ntp-line is-short" />
        <i className="ntp-pill" />
      </span>
      <span className="ntp-card">
        <span className="ntp-label">Sales</span>
        <span className="ntp-figure">₹1,24,800</span>
        <span className="ntp-row">
          <span className="ntp-btn">New</span>
          <i className="ntp-chip is-good" />
          <i className="ntp-chip is-warn" />
          <i className="ntp-chip is-bad" />
        </span>
      </span>
      <span className="ntp-dock">
        <i className="is-on" />
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}

export default function ThemePicker({
  open,
  onClose,
  onFullPreview,
}: {
  open: boolean;
  onClose: () => void;
  onFullPreview: () => void;
}) {
  const { palette, preview, setPalette, previewPalette } = useTheme();
  const selected = preview ?? palette;

  const cancel = () => {
    previewPalette(null);
    onClose();
  };

  return (
    <SidebarDialog
      open={open}
      onClose={cancel}
      title="Themes"
      description="Pick a theme to preview it on the whole app. Nothing changes until you choose Use this theme."
      size="md"
      widthStorageKey="aquacrm:themes-width"
      footer={
        <>
          <span className="ntp-status" role="status">
            {preview ? `Previewing ${preview.name}` : `In use: ${palette.name}`}
          </span>
          <LiquidButton type="button" variant="ghost" onClick={cancel}>
            Cancel
          </LiquidButton>
          <LiquidButton
            type="button"
            variant="soft"
            disabled={!preview}
            onClick={onFullPreview}
          >
            <Eye aria-hidden="true" className="h-4 w-4" /> Preview full screen
          </LiquidButton>
          <LiquidButton
            type="button"
            variant="primary"
            disabled={!preview}
            onClick={(event) => {
              setPalette(selected.id, originOf(event));
              onClose();
            }}
          >
            Use this theme
          </LiquidButton>
        </>
      }
    >
      <div className="ntp">
        {THEME_CATEGORIES.map((category) => (
          <section key={category.id} aria-labelledby={`ntp-${category.id}`}>
            <h3 id={`ntp-${category.id}`} className="ntp-heading">
              {category.label}
            </h3>
            <ul className="ntp-grid">
              {themesIn(category.id).map((theme) => {
                const inUse = theme.id === palette.id;
                const previewing = preview?.id === theme.id;
                return (
                  <li key={theme.id}>
                    <button
                      type="button"
                      className="ntp-option"
                      aria-pressed={selected.id === theme.id}
                      onClick={(event) =>
                        previewPalette(inUse ? null : theme.id, originOf(event))
                      }
                    >
                      <ThemeSwatch theme={theme} />
                      <span className="ntp-name">
                        {theme.name}
                        {inUse && (
                          <span className="ntp-tag">
                            <Check aria-hidden="true" /> In use
                          </span>
                        )}
                        {previewing && (
                          <span className="ntp-tag is-preview">Previewing</span>
                        )}
                      </span>
                      <span className="ntp-desc">{theme.description}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </SidebarDialog>
  );
}

/** Shown while a theme is previewed full screen: keep it, cancel, or go back. */
export function ThemePreviewBar({
  onBack,
  onDone,
}: {
  onBack: () => void;
  onDone: () => void;
}) {
  const { preview, setPalette, previewPalette } = useTheme();
  const keepRef = useRef<HTMLButtonElement>(null);

  useEffect(() => keepRef.current?.focus(), []);
  useEffect(() => {
    if (!preview) onDone();
  }, [preview, onDone]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (document.querySelector('[aria-modal="true"], [role="dialog"]'))
        return;
      previewPalette(null);
      onDone();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDone, previewPalette]);

  if (!preview) return null;
  return (
    <div
      className="ntp-preview-bar nui-glass-strong"
      role="region"
      aria-label="Theme preview"
    >
      <span className="ntp-preview-text" role="status">
        Previewing <strong>{preview.name}</strong>
        <span className="ntp-preview-note"> · not saved yet</span>
      </span>
      <button type="button" className="nui-pill-btn" onClick={onBack}>
        Back to themes
      </button>
      <button
        type="button"
        className="nui-pill-btn"
        onClick={() => {
          previewPalette(null);
          onDone();
        }}
      >
        Cancel <kbd>Esc</kbd>
      </button>
      <button
        ref={keepRef}
        type="button"
        className="nui-pill-btn is-primary"
        onClick={(event) => {
          setPalette(preview.id, originOf(event));
          onDone();
        }}
      >
        Use this theme
      </button>
    </div>
  );
}
