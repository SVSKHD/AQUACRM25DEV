import { useMemo } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useJobsAccess } from "../hooks/useJobsAccess";
import { useSettingsAccess } from "../hooks/useSettingsAccess";
import { usePreInvoiceAccess } from "../hooks/usePreInvoiceAccess";
import { resolveStaffPermission } from "../utils/permissions";
import type { Subtab, WorkspaceGate } from "./workspaces";

/*
 * The same permission gates the classic Dashboard applies to its menu:
 * undefined while resolving (hidden), false hidden, true shown.
 */
export type WorkspaceGates = Record<WorkspaceGate, boolean | undefined>;

export function useWorkspaceGates(): WorkspaceGates {
  const { user } = useAuth();
  const { canRead: jobs } = useJobsAccess();
  const { canRead: settings } = useSettingsAccess();
  const { canRead: preinvoices } = usePreInvoiceAccess();
  return useMemo(
    () => ({
      jobs,
      settings,
      preinvoices,
      // Unknown (role not expanded in the login) → shown; the API decides.
      social: resolveStaffPermission(user, "social.read") !== false,
    }),
    [jobs, settings, preinvoices, user],
  );
}

export const isSubtabAllowed = (subtab: Subtab, gates: WorkspaceGates) =>
  !subtab.gate || gates[subtab.gate] === true;
