import React, {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useState,
} from "react";
import { flushSync } from "react-dom";
import {
  DEFAULT_THEME,
  ensureThemeStyles,
  findTheme,
  type AppTheme,
} from "../utils/appThemes";

type Theme = "light" | "dark";
/** Where a theme change starts (a click), for the reveal animation. */
export type ThemeOrigin = { x: number; y: number } | null | undefined;

interface ThemeContextType {
  /** Light or dark base of the theme on screen (a preview counts). */
  theme: Theme;
  /** Switches to the chosen theme's light / dark partner. */
  toggleTheme: (origin?: ThemeOrigin) => void;
  /** The chosen colour theme (utils/appThemes.ts). */
  palette: AppTheme;
  /** The theme being previewed, if any; not saved. */
  preview: AppTheme | null;
  setPalette: (id: string, origin?: ThemeOrigin) => void;
  previewPalette: (id: string | null, origin?: ThemeOrigin) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const PALETTE_KEY = "aquacrm:palette";

const getInitialPalette = (): string => {
  if (typeof window === "undefined") return DEFAULT_THEME.light;
  const stored = window.localStorage.getItem(PALETTE_KEY);
  if (findTheme(stored)) return stored as string;
  // Before themes: "theme" held light / dark.
  const saved = window.localStorage.getItem("theme");
  if (saved === "light" || saved === "dark") return DEFAULT_THEME[saved];
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? DEFAULT_THEME.dark
    : DEFAULT_THEME.light;
};

const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/*
 * The new theme spreads out from where it was picked, like dye in water
 * (View Transitions API; themePicker.css). Instant where the API is missing,
 * with reduced motion, or without an origin.
 */
function withReveal(origin: ThemeOrigin, update: () => void) {
  const doc = document as Document & {
    startViewTransition?: (callback: () => void) => {
      finished: Promise<void>;
    };
  };
  if (!origin || !doc.startViewTransition || reducedMotion()) {
    update();
    return;
  }
  const x = origin.x || window.innerWidth / 2;
  const y = origin.y || window.innerHeight / 2;
  const radius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );
  const root = document.documentElement;
  root.style.setProperty("--theme-x", `${x}px`);
  root.style.setProperty("--theme-y", `${y}px`);
  root.style.setProperty("--theme-r", `${Math.ceil(radius)}px`);
  root.classList.add("theme-reveal");
  const transition = doc.startViewTransition(() => flushSync(update));
  transition.finished.finally(() => root.classList.remove("theme-reveal"));
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [paletteId, setPaletteId] = useState<string>(getInitialPalette);
  const [previewId, setPreviewId] = useState<string | null>(null);

  const palette =
    findTheme(paletteId) ?? (findTheme(DEFAULT_THEME.light) as AppTheme);
  const preview = findTheme(previewId) ?? null;
  const shown = preview ?? palette;
  const theme: Theme = shown.base;

  // Layout effect, so the classes are in place inside flushSync (the reveal
  // captures the new look straight after).
  useLayoutEffect(() => {
    ensureThemeStyles();
    const root = window.document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(shown.base);
    if (shown.builtIn) root.removeAttribute("data-nui-theme");
    else root.setAttribute("data-nui-theme", shown.id);

    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute(
        "content",
        shown.builtIn
          ? shown.base === "dark"
            ? "#020617"
            : "#4a70a9"
          : shown.wall[0],
      );
    }
  }, [shown]);

  useLayoutEffect(() => {
    window.localStorage.setItem(PALETTE_KEY, palette.id);
    window.localStorage.setItem("theme", palette.base);
  }, [palette]);

  const setPalette = useCallback((id: string, origin?: ThemeOrigin) => {
    if (!findTheme(id)) return;
    withReveal(origin, () => {
      setPaletteId(id);
      setPreviewId(null);
    });
  }, []);

  const previewPalette = useCallback(
    (id: string | null, origin?: ThemeOrigin) => {
      withReveal(origin, () => setPreviewId(id && findTheme(id) ? id : null));
    },
    [],
  );

  const toggleTheme = useCallback(
    (origin?: ThemeOrigin) => {
      const next =
        findTheme(palette.pair)?.id ??
        DEFAULT_THEME[palette.base === "dark" ? "light" : "dark"];
      // Classic passes the click event straight through: it has x / y too.
      const point =
        origin && typeof origin.x === "number" && typeof origin.y === "number"
          ? { x: origin.x, y: origin.y }
          : null;
      setPalette(next, point);
    },
    [palette, setPalette],
  );

  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggleTheme,
        palette,
        preview,
        setPalette,
        previewPalette,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};
