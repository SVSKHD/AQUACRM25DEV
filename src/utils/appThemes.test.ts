import { describe, expect, it } from "vitest";
import {
  APP_THEMES,
  PANEL_ALPHA,
  STATUS,
  THEME_CATEGORIES,
  composite,
  contrast,
  findTheme,
  rgba,
  themeCss,
} from "./appThemes";

const AA = 4.5;

// Every opaque colour a card can end up on: the card fill over each
// wallpaper colour and over each glow on each wallpaper colour.
const cardBackgrounds = (theme: (typeof APP_THEMES)[number]) => {
  const walls = [
    ...theme.wall,
    ...theme.glow.flatMap((glow) =>
      theme.wall.map((wall) => composite(glow, wall)),
    ),
  ];
  const fill = rgba(theme.surface[0], PANEL_ALPHA[theme.base]);
  return walls.map((wall) => composite(fill, wall));
};

describe("app themes", () => {
  it("has unique ids, every category filled, and pairs on the other base", () => {
    const ids = APP_THEMES.map((theme) => theme.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const category of THEME_CATEGORIES)
      expect(APP_THEMES.some((theme) => theme.category === category.id)).toBe(
        true,
      );
    for (const theme of APP_THEMES) {
      const pair = findTheme(theme.pair);
      expect(pair, theme.id).toBeDefined();
      expect(pair?.base, theme.id).not.toBe(theme.base);
      expect(pair?.pair, theme.id).toBe(theme.id);
    }
  });

  it.each(APP_THEMES.map((theme) => [theme.id, theme] as const))(
    "%s keeps text readable (4.5:1)",
    (_id, theme) => {
      const [s1, s2, s3] = theme.surface;
      const cards = cardBackgrounds(theme);
      const soft =
        theme.base === "dark"
          ? composite(rgba(theme.accent, 0.16), s1)
          : theme.tokens["--accent-soft"];
      const failures: string[] = [];
      const need = (label: string, fg: string, bgs: string[]) => {
        for (const bg of bgs) {
          const ratio = contrast(fg, bg);
          if (ratio < AA)
            failures.push(`${label} on ${bg}: ${ratio.toFixed(2)}`);
        }
      };
      need("text", theme.text, [s1, s2, s3, ...cards]);
      need("text-2", theme.text2, [s1, s2, ...cards]);
      need("accent-text", theme.accentText, [s1, s2, soft, ...cards]);
      need(
        "accent-text on shared info chips",
        theme.accentText,
        cards.map((card) => composite(theme.tokens["--aqua-infobg"], card)),
      );
      need("white", "#ffffff", [
        theme.tokens["--liquid-primary-a"],
        theme.tokens["--liquid-primary-b"],
      ]);
      need("on-accent", theme.onAccent, [theme.accent, theme.accentHover]);
      for (const [name, color] of Object.entries(STATUS[theme.base]))
        need(name, color, [s1, s2, ...cards]);
      expect(failures).toEqual([]);
    },
  );

  it("writes overrides only for the non-standard themes", () => {
    const css = themeCss();
    expect(css).not.toContain('"aqua-light"');
    expect(css).not.toContain('"aqua-dark"');
    for (const theme of APP_THEMES.filter((item) => !item.builtIn)) {
      expect(css).toContain(`:root[data-nui-theme="${theme.id}"]`);
      expect(css).toContain(`.nui-swatch.nui-theme-${theme.id}`);
    }
  });
});
