/*
 * Colour themes for the new UI (/app), grouped as Light, Dark and Colourful.
 *
 * Each theme sits on a light or dark base: the base decides html.dark (so
 * Tailwind `dark:` styles and the classic UI follow it), and the theme's
 * tokens override the app colour tokens of styles/tokens.css. The two Aquakart
 * themes are the existing look and add no overrides, so choosing them
 * changes nothing.
 *
 * The tokens are built here, written into one <style> element
 * (ensureThemeStyles) and checked for contrast in appThemes.test.ts.
 */

export type ThemeBase = "light" | "dark";
export type ThemeCategory = "light" | "dark" | "colourful";

export const THEME_CATEGORIES: { id: ThemeCategory; label: string }[] = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "colourful", label: "Colourful" },
];

type Spec = {
  id: string;
  name: string;
  category: ThemeCategory;
  base: ThemeBase;
  description: string;
  /** The theme of the other base that the header's sun / moon switches to. */
  pair: string;
  /** Built in: the look styles/tokens.css already has; no overrides are written. */
  builtIn?: boolean;
  /** Wallpaper: three colours of the background gradient, then three glows. */
  wall: [string, string, string];
  glow: [string, string, string];
  surface: [string, string, string];
  text: string;
  text2: string;
  accent: string;
  accentHover: string;
  onAccent: string;
  accentText: string;
  /** Second wave colour (charts, meters, progress). */
  water2: string;
};

export type AppTheme = Spec & { tokens: Record<string, string> };

// Status colours of styles/tokens.css, per base (checked for contrast on every theme).
export const STATUS = {
  light: { good: "#0a5c1b", warn: "#7a4100", bad: "#a31f1f" },
  dark: { good: "#6ee7a0", warn: "#fcd27a", bad: "#fca5a5" },
} as const;

const SPECS: Spec[] = [
  // ---------- Light ----------
  {
    id: "aqua-light",
    name: "Aquakart",
    category: "light",
    base: "light",
    description: "Clear water blue. The standard look.",
    pair: "aqua-dark",
    builtIn: true,
    wall: ["#e4f2fc", "#cbe2f6", "#dceff3"],
    glow: [
      "rgba(43, 163, 201, 0.42)",
      "rgba(5, 80, 162, 0.22)",
      "rgba(20, 184, 166, 0.3)",
    ],
    surface: ["#ffffff", "#f2f7fc", "#e6eff7"],
    text: "#0b1f33",
    text2: "#46586a",
    accent: "#0550a2",
    accentHover: "#04346b",
    onAccent: "#ffffff",
    accentText: "#0a57a9",
    water2: "#1b7f9e",
  },
  {
    id: "mist",
    name: "Mist",
    category: "light",
    base: "light",
    description: "Quiet greys with a slate accent. Easy on long days.",
    pair: "midnight",
    wall: ["#f1f3f5", "#e3e7eb", "#eef0f2"],
    glow: [
      "rgba(148, 163, 184, 0.35)",
      "rgba(100, 116, 139, 0.18)",
      "rgba(203, 213, 225, 0.4)",
    ],
    surface: ["#ffffff", "#f4f6f8", "#e9edf1"],
    text: "#14202b",
    text2: "#4b5a68",
    accent: "#2f4a63",
    accentHover: "#1f3346",
    onAccent: "#ffffff",
    accentText: "#2f4a63",
    water2: "#5b7a94",
  },
  {
    id: "sand",
    name: "Sand",
    category: "light",
    base: "light",
    description: "Warm paper tones with a terracotta accent.",
    pair: "graphite",
    wall: ["#f7f1e6", "#efe3cf", "#f5ece0"],
    glow: [
      "rgba(234, 179, 8, 0.18)",
      "rgba(180, 120, 60, 0.18)",
      "rgba(245, 222, 179, 0.5)",
    ],
    surface: ["#fffdf8", "#f8f2e8", "#efe6d6"],
    text: "#2b2118",
    text2: "#5e5143",
    accent: "#8a4b12",
    accentHover: "#6b3a0e",
    onAccent: "#ffffff",
    accentText: "#8a4b12",
    water2: "#b7791f",
  },
  {
    id: "mint",
    name: "Mint",
    category: "light",
    base: "light",
    description: "Fresh greens, like filtered water.",
    pair: "deep-sea",
    wall: ["#e8f6ef", "#d2eee1", "#e6f4f1"],
    glow: [
      "rgba(16, 185, 129, 0.28)",
      "rgba(13, 148, 136, 0.2)",
      "rgba(132, 204, 22, 0.15)",
    ],
    surface: ["#ffffff", "#f1f9f5", "#e2f2ea"],
    text: "#0f2a20",
    text2: "#45604f",
    accent: "#0b6b4f",
    accentHover: "#084f3a",
    onAccent: "#ffffff",
    accentText: "#0b6b4f",
    water2: "#0d9488",
  },
  // ---------- Dark ----------
  {
    id: "aqua-dark",
    name: "Aquakart night",
    category: "dark",
    base: "dark",
    description: "Deep blue water at night. The standard dark look.",
    pair: "aqua-light",
    builtIn: true,
    wall: ["#061226", "#0a1b36", "#071a2a"],
    glow: [
      "rgba(37, 99, 235, 0.55)",
      "rgba(14, 116, 144, 0.38)",
      "rgba(6, 182, 212, 0.34)",
    ],
    surface: ["#0e2038", "#122843", "#18324f"],
    text: "#e6eef8",
    text2: "#9fb2c8",
    accent: "#6fb1f5",
    accentHover: "#9ccbfa",
    onAccent: "#071426",
    accentText: "#8cc2f7",
    water2: "#5ed8db",
  },
  {
    id: "midnight",
    name: "Midnight",
    category: "dark",
    base: "dark",
    description: "Near black and neutral. Least glare in a dark room.",
    pair: "mist",
    wall: ["#05070a", "#0b0f14", "#07090c"],
    glow: [
      "rgba(56, 72, 96, 0.35)",
      "rgba(30, 41, 59, 0.4)",
      "rgba(71, 85, 105, 0.2)",
    ],
    surface: ["#0f1419", "#151b22", "#1c242d"],
    text: "#e8edf2",
    text2: "#9aa6b2",
    accent: "#8fb4d9",
    accentHover: "#b3cde6",
    onAccent: "#06080b",
    accentText: "#a9c6e3",
    water2: "#7c93ab",
  },
  {
    id: "deep-sea",
    name: "Deep sea",
    category: "dark",
    base: "dark",
    description: "Dark teal with a bright aqua accent.",
    pair: "mint",
    wall: ["#031a1c", "#06282b", "#042023"],
    glow: [
      "rgba(13, 148, 136, 0.45)",
      "rgba(8, 145, 178, 0.3)",
      "rgba(20, 184, 166, 0.28)",
    ],
    surface: ["#0a2a2e", "#0e3438", "#133f44"],
    text: "#e3f4f2",
    text2: "#93b9b5",
    accent: "#4fd1c5",
    accentHover: "#81e6d9",
    onAccent: "#04201f",
    accentText: "#6fdcd1",
    water2: "#38bdf8",
  },
  {
    id: "graphite",
    name: "Graphite",
    category: "dark",
    base: "dark",
    description: "Warm charcoal with a soft amber accent.",
    pair: "sand",
    wall: ["#121110", "#1b1a18", "#141312"],
    glow: [
      "rgba(120, 113, 108, 0.3)",
      "rgba(87, 83, 78, 0.35)",
      "rgba(168, 162, 158, 0.12)",
    ],
    surface: ["#1d1c1a", "#252321", "#2e2c29"],
    text: "#efebe6",
    text2: "#aaa39b",
    accent: "#e2b07a",
    accentHover: "#edc89e",
    onAccent: "#1a1410",
    accentText: "#e8bd8e",
    water2: "#c9a27a",
  },
  // ---------- Colourful ----------
  {
    id: "lagoon",
    name: "Lagoon",
    category: "colourful",
    base: "light",
    description: "Vivid turquoise shallows.",
    pair: "aurora",
    wall: ["#d9f7f4", "#b5ece8", "#cdeefb"],
    glow: [
      "rgba(6, 182, 212, 0.5)",
      "rgba(20, 184, 166, 0.45)",
      "rgba(59, 130, 246, 0.3)",
    ],
    surface: ["#ffffff", "#effbfa", "#dcf4f2"],
    text: "#062a2e",
    text2: "#355b5f",
    accent: "#00727a",
    accentHover: "#005359",
    onAccent: "#ffffff",
    accentText: "#00666d",
    water2: "#0891b2",
  },
  {
    id: "coral",
    name: "Coral",
    category: "colourful",
    base: "light",
    description: "Peach and coral, like a sunset over the sea.",
    pair: "ember",
    wall: ["#ffeee6", "#ffd9c9", "#ffe9dc"],
    glow: [
      "rgba(251, 113, 133, 0.35)",
      "rgba(249, 115, 22, 0.3)",
      "rgba(251, 191, 36, 0.3)",
    ],
    surface: ["#ffffff", "#fff5f0", "#fde7dc"],
    text: "#2e1510",
    text2: "#6a4a40",
    accent: "#b23a2a",
    accentHover: "#8c2c20",
    onAccent: "#ffffff",
    accentText: "#a5352a",
    water2: "#d97706",
  },
  {
    id: "aurora",
    name: "Aurora",
    category: "colourful",
    base: "dark",
    description: "Night sky with green and cyan light.",
    pair: "lagoon",
    wall: ["#030f12", "#05181a", "#041214"],
    glow: [
      "rgba(34, 197, 94, 0.4)",
      "rgba(6, 182, 212, 0.35)",
      "rgba(16, 185, 129, 0.3)",
    ],
    surface: ["#0b1f22", "#10292c", "#163437"],
    text: "#e6f7ef",
    text2: "#98c0ad",
    accent: "#5ee39a",
    accentHover: "#8ff0b9",
    onAccent: "#04150c",
    accentText: "#74e8a8",
    water2: "#22d3ee",
  },
  {
    id: "ember",
    name: "Ember",
    category: "colourful",
    base: "dark",
    description: "Glowing orange on dark embers.",
    pair: "coral",
    wall: ["#140906", "#1f0f09", "#170b07"],
    glow: [
      "rgba(234, 88, 12, 0.45)",
      "rgba(220, 38, 38, 0.3)",
      "rgba(245, 158, 11, 0.3)",
    ],
    surface: ["#22120c", "#2b1810", "#361f15"],
    text: "#fbeee6",
    text2: "#c9a594",
    accent: "#ff9a52",
    accentHover: "#ffb67f",
    onAccent: "#1d0c04",
    accentText: "#ffab72",
    water2: "#fbbf24",
  },
];

// ---------- Colour helpers ----------

export type Rgba = [number, number, number, number];

export function parseColor(value: string): Rgba {
  const text = value.trim();
  if (text.startsWith("#")) {
    let hex = text.slice(1);
    if (hex.length === 3)
      hex = hex
        .split("")
        .map((c) => c + c)
        .join("");
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
      1,
    ];
  }
  const match = text.match(/rgba?\(([^)]+)\)/);
  if (!match) throw new Error(`Unknown colour ${value}`);
  const [r, g, b, a = "1"] = match[1].split(",").map((part) => part.trim());
  return [Number(r), Number(g), Number(b), Number(a)];
}

export const rgba = (color: string, alpha: number) => {
  const [r, g, b] = parseColor(color);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

/** Paints `top` over an opaque `bottom`. */
export function composite(top: string, bottom: string): string {
  const [r1, g1, b1, a] = parseColor(top);
  const [r2, g2, b2] = parseColor(bottom);
  const mix = (x: number, y: number) => Math.round(x * a + y * (1 - a));
  return `rgb(${mix(r1, r2)}, ${mix(g1, g2)}, ${mix(b1, b2)})`;
}

const luminance = (color: string) => {
  const [r, g, b] = parseColor(color).map((channel, index) => {
    if (index === 3) return channel;
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast ratio of two opaque colours. */
export function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** The colour, darkened just enough for white text on it (4.5:1). */
export function forWhiteText(color: string): string {
  let result = composite(color, "#000000");
  for (let i = 0; i < 40 && contrast("#ffffff", result) < 4.5; i += 1)
    result = composite("rgba(0, 0, 0, 0.05)", result);
  return result;
}

// ---------- Tokens ----------

/**
 * The shared controls' tokens (--aqua-*, --liquid-*; styles/tokens.css) in the
 * theme's colours, so tables, tick boxes and fields match the rest of /app.
 */
function sharedControlTokens(spec: Spec): Record<string, string> {
  const dark = spec.base === "dark";
  const [s1] = spec.surface;
  const tokens: Record<string, string> = {
    "--aqua-tx": spec.text,
    "--aqua-tx2": spec.text2,
    "--aqua-tx3": spec.text2,
    "--aqua-acc": spec.accent,
    "--aqua-acctx": spec.accentText,
    "--aqua-accsoft": rgba(spec.accent, dark ? 0.12 : 0.08),
    "--aqua-accsoft2": rgba(spec.accent, dark ? 0.3 : 0.22),
    "--aqua-sel": rgba(spec.accent, dark ? 0.09 : 0.06),
    "--aqua-neufg": spec.text2,
    "--aqua-infofg": spec.accentText,
    "--aqua-infobg": rgba(spec.accent, dark ? 0.15 : 0.1),
    // Under white text (tick boxes, the invoice mode switch).
    "--liquid-primary-a": forWhiteText(spec.accent),
    "--liquid-primary-b": forWhiteText(spec.accentHover),
    "--liquid-control-text": spec.text,
    "--liquid-control-focus": rgba(spec.accent, 0.3),
    "--liquid-control-option-bg": s1,
    "--liquid-control-option-text": spec.text,
  };
  if (!dark) {
    tokens["--aqua-hov"] = rgba(spec.accent, 0.04);
    tokens["--aqua-card"] = rgba(s1, 0.88);
    tokens["--aqua-cardbd"] = rgba(spec.text, 0.06);
    tokens["--aqua-ctl"] = rgba(s1, 0.9);
    tokens["--aqua-ctlhov"] = s1;
    tokens["--aqua-ctlbd"] = rgba(spec.text, 0.1);
    tokens["--aqua-sunk"] = rgba(spec.text, 0.045);
    tokens["--aqua-line"] = rgba(spec.text, 0.07);
    tokens["--aqua-line2"] = rgba(spec.text, 0.14);
    tokens["--aqua-neubg"] = rgba(spec.text, 0.06);
  }
  return tokens;
}

const wallpaper = (spec: Spec) =>
  [
    `radial-gradient(60vmax 48vmax at 6% 4%, ${spec.glow[0]}, transparent 62%)`,
    `radial-gradient(52vmax 44vmax at 96% 8%, ${spec.glow[1]}, transparent 60%)`,
    `radial-gradient(54vmax 46vmax at 82% 92%, ${spec.glow[2]}, transparent 62%)`,
    `linear-gradient(160deg, ${spec.wall[0]} 0%, ${spec.wall[1]} 46%, ${spec.wall[2]} 100%)`,
  ].join(", ");

/** How opaque cards are over the wallpaper (styles/tokens.css --panel-fill). */
export const PANEL_ALPHA = { light: 0.58, dark: 0.5 } as const;

function buildTokens(spec: Spec): Record<string, string> {
  const dark = spec.base === "dark";
  const [s1, s2, s3] = spec.surface;
  const tokens: Record<string, string> = {
    "--wallpaper": wallpaper(spec),
    "--bg": spec.wall[0],
    "--bg-image": `linear-gradient(165deg, ${spec.wall[0]} 0%, ${spec.wall[1]} 55%, ${spec.wall[2]} 100%)`,
    "--surface": s1,
    "--surface-2": s2,
    "--surface-3": s3,
    "--glass": rgba(s1, 0.62),
    "--glass-strong": rgba(s1, dark ? 0.82 : 0.8),
    "--content": rgba(s1, dark ? 0.96 : 0.94),
    "--chrome-fill": rgba(s1, dark ? 0.5 : 0.46),
    "--panel-fill": rgba(s1, PANEL_ALPHA[spec.base]),
    "--th-fill": rgba(s2, dark ? 0.86 : 0.82),
    "--text": spec.text,
    "--text-2": spec.text2,
    "--neutral": spec.text2,
    "--accent": spec.accent,
    "--accent-hover": spec.accentHover,
    "--on-accent": spec.onAccent,
    "--accent-soft": dark
      ? rgba(spec.accent, 0.16)
      : composite(rgba(spec.accent, 0.12), s1),
    "--accent-text": spec.accentText,
    "--focus": spec.accentText,
    "--info": spec.accentText,
    "--info-bg": rgba(spec.accent, dark ? 0.16 : 0.1),
    "--water-1": spec.accent,
    "--water-2": spec.water2,
    // Cards on Home and Billing, and light drawer buttons.
    "--theme-card-fill": rgba(s1, dark ? 0.78 : 0.9),
    "--theme-primary": spec.accent,
    "--theme-primary-2": spec.accentHover,
    "--theme-focus-ring": rgba(spec.accent, 0.3),
    "--palette-fill": rgba(s1, 0.96),
    ...sharedControlTokens(spec),
  };
  if (!dark) {
    tokens["--line"] = rgba(spec.text, 0.09);
    tokens["--line-2"] = rgba(spec.text, 0.16);
    tokens["--neutral-bg"] = rgba(spec.text, 0.07);
    tokens["--shadow-2"] = `0 8px 24px ${rgba(spec.accent, 0.12)}`;
  }
  return tokens;
}

export const APP_THEMES: AppTheme[] = SPECS.map((spec) => ({
  ...spec,
  tokens: buildTokens(spec),
}));

export const DEFAULT_THEME = {
  light: "aqua-light",
  dark: "aqua-dark",
} as const;

export const findTheme = (
  id: string | null | undefined,
): AppTheme | undefined => APP_THEMES.find((theme) => theme.id === id);

export const themesIn = (category: ThemeCategory) =>
  APP_THEMES.filter((theme) => theme.category === category);

// ---------- Stylesheet ----------

const declarations = (tokens: Record<string, string>) =>
  Object.entries(tokens)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join("\n");

/**
 * CSS for every theme. The app takes a theme through
 * `<html data-nui-theme="id">`; a preview card through the classes
 * `nui-swatch nui-swatch-{base} nui-theme-{id}`. `:root[…] :is(…)` outranks
 * tokens.css's `html.dark .nui`, whatever order the sheets load in.
 */
export function themeCss(): string {
  return APP_THEMES.filter((theme) => !theme.builtIn)
    .map(
      (theme) =>
        `:root[data-nui-theme="${theme.id}"] :is(.nui, .nui-layer),\n.nui-swatch.nui-theme-${theme.id} {\n${declarations(theme.tokens)}\n}`,
    )
    .join("\n\n");
}

export function ensureThemeStyles() {
  if (typeof document === "undefined") return;
  if (document.getElementById("aquacrm-themes")) return;
  const style = document.createElement("style");
  style.id = "aquacrm-themes";
  style.textContent = themeCss();
  document.head.appendChild(style);
}
