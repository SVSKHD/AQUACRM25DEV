import { createContext, useContext, useEffect, useState } from "react";

/**
 * Which look drawers (ResizableFloatingSidebar) take. "classic": the
 * always-dark CRM drawer. "newui": the new UI's drawer, which follows the app
 * theme; set by the /app shell, so classic screens keep the classic drawer.
 */
export type DrawerLook = "classic" | "newui";

export const DrawerLookContext = createContext<DrawerLook>("classic");

export const useDrawerLook = () => useContext(DrawerLookContext);

const htmlIsDark = () =>
  typeof document !== "undefined" &&
  document.documentElement.classList.contains("dark");

/** Whether the app theme (the "dark" class on <html>) is dark, kept current. */
export function useHtmlDark(enabled = true) {
  const [dark, setDark] = useState(htmlIsDark);
  useEffect(() => {
    if (!enabled || typeof MutationObserver === "undefined") return;
    setDark(htmlIsDark());
    const observer = new MutationObserver(() => setDark(htmlIsDark()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, [enabled]);
  return dark;
}

/**
 * Class names for a centred dialog (not a drawer). In the new UI it joins the
 * new-UI layer (tokens, app-theme `dark:` styles) and takes its frame from
 * newui/dialogs.css; classic gets empty strings, so it is unchanged.
 */
export function useModalLook() {
  const isNewUi = useDrawerLook() === "newui";
  const pick = (name: string) => (isNewUi ? ` ${name}` : "");
  return {
    isNewUi,
    scrim: pick("nui-layer nui-modal nui-modal-scrim"),
    panel: pick("nui-modal-panel"),
    head: pick("nui-modal-head"),
    title: pick("nui-modal-title"),
    body: pick("nui-modal-body"),
    foot: pick("nui-modal-foot"),
    popover: pick("nui-layer nui-modal nui-modal-popover"),
  };
}
