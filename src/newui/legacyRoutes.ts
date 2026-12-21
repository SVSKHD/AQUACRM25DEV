import {
  DEFAULT_PATH,
  WORKSPACES,
  appPath,
  findSubtab,
  findWorkspace,
  type LegacyAddress,
} from "./workspaces";

/*
 * Maps classic `/dashboard?tab=…` addresses to new-UI paths and back, so old
 * links (bookmarks, navigate() calls inside classic tabs, Quick nav) keep
 * working in the new UI and "Classic UI" opens the same screen.
 */

const RECORD_PARAMS = ["preInvoice", "quotation", "productId", "entityId"];

const matches = (
  address: LegacyAddress,
  tab: string,
  view: string | null,
  sub: string | null,
  exact: boolean,
) => {
  if (address.tab !== tab) return false;
  if (exact) {
    return (address.view ?? null) === view && (address.sub ?? null) === sub;
  }
  return (
    (!address.view || address.view === view) &&
    (!address.sub || address.sub === sub)
  );
};

/** `/dashboard` search params → `/app/<workspace>/<subtab>[?record=…]`. */
export function legacyToNewPath(search: URLSearchParams | string): string {
  const params =
    typeof search === "string" ? new URLSearchParams(search) : search;
  const tab = params.get("tab");
  if (!tab) return DEFAULT_PATH;
  const view = params.get("view");
  const sub = params.get("sub");

  for (const exact of [true, false]) {
    for (const workspace of WORKSPACES) {
      for (const subtab of workspace.subtabs) {
        if (
          !subtab.legacy.some((address) =>
            matches(address, tab, view, sub, exact),
          )
        )
          continue;
        const next = new URLSearchParams();
        const record = RECORD_PARAMS.map((name) => params.get(name)).find(
          Boolean,
        );
        if (record) next.set("record", record);
        const pageKey = params.get("pageKey");
        if (pageKey) next.set("pageKey", pageKey);
        const query = next.toString();
        return `${appPath(workspace.id, subtab.id)}${query ? `?${query}` : ""}`;
      }
    }
  }
  return DEFAULT_PATH;
}

/** New-UI screen → the classic `/dashboard?tab=…` address it came from. */
export function newToLegacyPath(
  workspaceId: string,
  subtabId: string,
  search: URLSearchParams | string = "",
): string {
  const subtab = findSubtab(findWorkspace(workspaceId), subtabId);
  const address = subtab?.legacy[0];
  if (!address) return "/dashboard";
  const params = new URLSearchParams({ tab: address.tab });
  if (address.view) params.set("view", address.view);
  const current =
    typeof search === "string" ? new URLSearchParams(search) : search;
  const record = current.get("record");
  if (record && address.tab === "pre-invoices")
    params.set("preInvoice", record);
  if (record && address.tab === "quotations") params.set("quotation", record);
  return `/dashboard?${params.toString()}`;
}
