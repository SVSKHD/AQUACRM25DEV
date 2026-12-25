import { describe, expect, it } from "vitest";
import {
  apiTarget,
  buildDetails,
  versionLabel,
  type BuildInfo,
} from "./version";

const info = (extra: Partial<BuildInfo> = {}): BuildInfo => ({
  version: "1.0.153",
  commit: "abc1234",
  branch: "DEV1",
  dirty: false,
  builtAt: "2026-12-23T10:00:00.000Z",
  mode: "production",
  apiOrigin: "https://api.aquakart.co.in",
  ...extra,
});

describe("version", () => {
  it("labels production and development builds", () => {
    expect(versionLabel(info())).toBe("v1.0.153");
    expect(versionLabel(info({ mode: "development" }))).toBe("v1.0.153 dev");
  });

  it("names the backend", () => {
    expect(apiTarget("https://api.aquakart.co.in")).toBe("Production");
    expect(apiTarget("http://localhost:5300")).toBe("Local");
    expect(apiTarget("http://localhost:5400")).toBe("Custom");
  });

  it("writes details for a bug report", () => {
    expect(buildDetails(info({ dirty: true }))).toBe(
      [
        "Aquakart CRM v1.0.153",
        "Commit: abc1234 + local changes",
        "Branch: DEV1",
        "Build: production, 2026-12-23T10:00:00.000Z",
        "API: Production (https://api.aquakart.co.in)",
      ].join("\n"),
    );
    expect(buildDetails(info({ commit: "", branch: "" }))).toContain(
      "Commit: unknown",
    );
  });
});
