import { beforeEach, describe, expect, it } from "vitest";
import { lastScreenPath, lastSubtab, rememberScreen } from "./resume";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  } as Storage;
});

describe("resume", () => {
  it("remembers the last screen and each workspace's sub-tab", () => {
    expect(lastScreenPath()).toBe(null);
    rememberScreen("billing", "invoices");
    rememberScreen("catalog", "stock");
    expect(lastScreenPath()).toBe("/app/catalog/stock");
    expect(lastSubtab("billing")).toBe("invoices");
    expect(lastSubtab("catalog")).toBe("stock");
    expect(lastSubtab("sales")).toBe(null);
  });

  it("ignores screens that don't exist and broken storage", () => {
    rememberScreen("billing", "nope");
    expect(lastScreenPath()).toBe(null);
    store.set("aquacrm:last-screen", "{not json");
    expect(lastScreenPath()).toBe(null);
    store.set(
      "aquacrm:last-subtabs",
      JSON.stringify({ billing: "removed-screen" }),
    );
    expect(lastSubtab("billing")).toBe(null);
  });
});
