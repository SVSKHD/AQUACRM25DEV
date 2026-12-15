import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { ADMIN_DESCRIPTIONS, appPath, findWorkspace } from "./workspaces";
import { useWorkspaceGates, isSubtabAllowed } from "./useWorkspaceGates";

/** Admin → Overview: one card per administration screen the login can open. */
export default function AdminIndex() {
  const gates = useWorkspaceGates();
  const admin = findWorkspace("admin");
  const items =
    admin?.subtabs.filter(
      (subtab) => subtab.id !== "overview" && isSubtabAllowed(subtab, gates),
    ) ?? [];

  return (
    <section aria-labelledby="nui-admin-title">
      <h1 id="nui-admin-title" className="nui-page-title">
        Administration
      </h1>
      <p className="nui-page-lede">{admin?.description}.</p>
      <ul className="nui-index-grid">
        {items.map((subtab) => {
          const Icon = subtab.icon;
          return (
            <li key={subtab.id}>
              <Link className="nui-index-card" to={appPath("admin", subtab.id)}>
                <span className="nui-index-icon" aria-hidden="true">
                  <Icon />
                </span>
                <span className="nui-index-text">
                  <strong>{subtab.label}</strong>
                  <span>{ADMIN_DESCRIPTIONS[subtab.id]}</span>
                </span>
                <ChevronRight
                  className="nui-index-chevron"
                  aria-hidden="true"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
