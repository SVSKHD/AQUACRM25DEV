import { describe, expect, it } from "vitest";
import { cycleIndex, navHotkeyAction } from "./useNavHotkeys";

const key = (
  k: string,
  mods: Partial<{
    altKey: boolean;
    ctrlKey: boolean;
    metaKey: boolean;
    shiftKey: boolean;
    code: string;
  }> = {},
) => ({
  key: k,
  code: mods.code ?? "",
  altKey: !!mods.altKey,
  ctrlKey: !!mods.ctrlKey,
  metaKey: !!mods.metaKey,
  shiftKey: !!mods.shiftKey,
});

describe("navHotkeyAction", () => {
  it("maps Alt+Up/Down to the main menu", () => {
    expect(navHotkeyAction(key("ArrowUp", { altKey: true }))).toEqual({
      type: "prevMain",
    });
    expect(navHotkeyAction(key("ArrowDown", { altKey: true }))).toEqual({
      type: "nextMain",
    });
  });

  it("maps Alt+digit to a main-menu position", () => {
    expect(navHotkeyAction(key("1", { altKey: true, code: "Digit1" }))).toEqual(
      { type: "jumpMain", index: 0 },
    );
    expect(navHotkeyAction(key("0", { altKey: true, code: "Digit0" }))).toBe(
      null,
    );
  });

  it("maps [ ] to the secondary menu and ? to help", () => {
    expect(navHotkeyAction(key("["))).toEqual({ type: "prevSub" });
    expect(navHotkeyAction(key("]"))).toEqual({ type: "nextSub" });
    expect(navHotkeyAction(key("?", { shiftKey: true }))).toEqual({
      type: "help",
    });
  });

  it("leaves browser and screen keys alone", () => {
    expect(navHotkeyAction(key("ArrowLeft", { altKey: true }))).toBe(null);
    expect(navHotkeyAction(key("ArrowRight", { altKey: true }))).toBe(null);
    expect(navHotkeyAction(key("ArrowUp"))).toBe(null);
    expect(navHotkeyAction(key("/"))).toBe(null);
    expect(navHotkeyAction(key("n"))).toBe(null);
    expect(navHotkeyAction(key("k", { ctrlKey: true }))).toBe(null);
    expect(navHotkeyAction(key("[", { ctrlKey: true }))).toBe(null);
    expect(
      navHotkeyAction(key("ArrowUp", { altKey: true, shiftKey: true })),
    ).toBe(null);
  });
});

describe("cycleIndex", () => {
  it("wraps both ways", () => {
    expect(cycleIndex(0, -1, 3)).toBe(2);
    expect(cycleIndex(2, 1, 3)).toBe(0);
    expect(cycleIndex(-1, 1, 3)).toBe(1);
    expect(cycleIndex(0, 1, 0)).toBe(0);
  });
});
