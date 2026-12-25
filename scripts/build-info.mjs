// Build stamp for the app header (see vite.config.ts and src/config/version.ts):
// version from package.json, commit, branch, uncommitted changes, build time.
// CI can pass VITE_COMMIT / VITE_BRANCH when the build has no .git folder
// (e.g. a Docker build context without it).
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const git = (args) => {
  try {
    return execSync(`git ${args}`, { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  } catch {
    return "";
  }
};

export function buildInfo() {
  const env = process.env;
  const pkg = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  const commit = (
    env.VITE_COMMIT ||
    env.GIT_COMMIT ||
    env.GITHUB_SHA ||
    env.VERCEL_GIT_COMMIT_SHA ||
    git("rev-parse HEAD")
  ).slice(0, 7);
  const branch =
    env.VITE_BRANCH ||
    env.GIT_BRANCH?.replace(/^origin\//, "") ||
    env.GITHUB_REF_NAME ||
    env.VERCEL_GIT_COMMIT_REF ||
    git("rev-parse --abbrev-ref HEAD");
  return {
    version: pkg.version || "0.0.0",
    commit,
    branch,
    dirty: !env.VITE_COMMIT && git("status --porcelain").length > 0,
    builtAt: new Date().toISOString(),
  };
}
