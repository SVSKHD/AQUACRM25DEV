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
 * Class names for a floating pop-up outside the drawers (the field AI
 * popover). In the new UI it joins the new-UI layer (tokens, app-theme
 * `dark:` styles) and takes its look from newui/dialogs.css; classic gets
 * empty strings, so it is unchanged. Centred dialogs in the new UI use
 * newui/NuiDialog instead.
 */
export function useModalLook() {
  const isNewUi = useDrawerLook() === "newui";
  return {
    isNewUi,
    popover: isNewUi ? " nui-layer nui-modal nui-modal-popover" : "",
  };
}
