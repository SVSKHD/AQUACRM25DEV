import { API_ORIGIN, DEV_API_ORIGIN, PRODUCTION_API_ORIGIN } from "./api";

// Which build of the CRM is running, from the stamp vite.config.ts puts in
// at build time (dev server: when it started). Shown in the app header.

const read = <T>(value: () => T, fallback: T): T => {
  try {
    return value();
  } catch {
    return fallback;
  }
};

export type BuildInfo = {
  version: string;
  commit: string;
  branch: string;
  dirty: boolean;
  builtAt: string;
  mode: "development" | "production";
  apiOrigin: string;
};

export const BUILD: BuildInfo = {
  version: read(() => __APP_VERSION__, "0.0.0"),
  commit: read(() => __APP_COMMIT__, ""),
  branch: read(() => __APP_BRANCH__, ""),
  dirty: read(() => __APP_DIRTY__, false),
  builtAt: read(() => __APP_BUILT_AT__, ""),
  mode: import.meta.env.DEV ? "development" : "production",
  apiOrigin: API_ORIGIN,
};

/** Which backend this build talks to, in words. */
export const apiTarget = (origin: string) =>
  origin === PRODUCTION_API_ORIGIN
    ? "Production"
    : origin === DEV_API_ORIGIN
      ? "Local"
      : "Custom";

/** "v1.0.153", plus " dev" when not a production build. */
export const versionLabel = (info: BuildInfo) =>
  `v${info.version}${info.mode === "development" ? " dev" : ""}`;

/** Plain text for "Copy details" (bug reports). */
export const buildDetails = (info: BuildInfo) =>
  [
    `Aquakart CRM v${info.version}`,
    `Commit: ${info.commit || "unknown"}${info.dirty ? " + local changes" : ""}`,
    info.branch && `Branch: ${info.branch}`,
    `Build: ${info.mode}${info.builtAt ? `, ${info.builtAt}` : ""}`,
    `API: ${apiTarget(info.apiOrigin)} (${info.apiOrigin})`,
  ]
    .filter(Boolean)
    .join("\n");
