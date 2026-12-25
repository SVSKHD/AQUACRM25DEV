import { appPath, findSubtab, findWorkspace } from "./workspaces";

/*
 * Resume where the user was, in this browser:
 *   - the last screen, which /, /dashboard and /app reopen;
 *   - the last sub-tab of each workspace, which its dock icon reopens.
 * Only workspace and sub-tab ids are stored (no record ids or filters).
 */

const LAST_KEY = "aquacrm:last-screen";
const SUBTABS_KEY = "aquacrm:last-subtabs";

const read = <T>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage refused (private mode): nothing is remembered */
  }
};

const isScreen = (workspaceId: unknown, subtabId: unknown) =>
  typeof workspaceId === "string" &&
  typeof subtabId === "string" &&
  Boolean(findSubtab(findWorkspace(workspaceId), subtabId));

export function rememberScreen(workspaceId: string, subtabId: string) {
  if (!isScreen(workspaceId, subtabId)) return;
  write(LAST_KEY, { workspace: workspaceId, subtab: subtabId });
  const subtabs = read<Record<string, string>>(SUBTABS_KEY, {});
  if (subtabs[workspaceId] !== subtabId) {
    write(SUBTABS_KEY, { ...subtabs, [workspaceId]: subtabId });
  }
}

/** The last screen as an /app path, or null. */
export function lastScreenPath(): string | null {
  const last = read<{ workspace?: unknown; subtab?: unknown }>(LAST_KEY, {});
  return isScreen(last.workspace, last.subtab)
    ? appPath(last.workspace as string, last.subtab as string)
    : null;
}

/** The sub-tab last open in a workspace, if it still exists. */
export function lastSubtab(workspaceId: string): string | null {
  const id = read<Record<string, unknown>>(SUBTABS_KEY, {})[workspaceId];
  return isScreen(workspaceId, id) ? (id as string) : null;
}
