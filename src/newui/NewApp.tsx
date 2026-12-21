import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { LayoutGroup, motion, useReducedMotion } from "framer-motion";
import {
  Ellipsis,
  History,
  Lock,
  LogOut,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  Zap,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import CrmPanelErrorBoundary from "../components/CrmPanelErrorBoundary";
import CommandPalette, { type PaletteItem } from "./CommandPalette";
import WorkspacePanel from "./WorkspacePanel";
import { newToLegacyPath } from "./legacyRoutes";
import { setUiPreference } from "./uiPreference";
import { isSubtabAllowed, useWorkspaceGates } from "./useWorkspaceGates";
import {
  DEFAULT_PATH,
  WORKSPACES,
  appPath,
  findSubtab,
  findWorkspace,
  type Workspace,
} from "./workspaces";
import { DrawerLookContext } from "../components/ui/drawerTheme";
import "./newui.css";
import "./drawers.css";
import "./dialogs.css";
import "./drawerContents.css";
import "./tableCards.css";

/*
 * New UI shell (from the "Aquakart CRM prototype 1" design): floating glass
 * header with breadcrumb and search, a pill row of sub-tabs, and a floating
 * dock of workspaces with Easy invoice beside it. Every screen inside is the
 * existing classic tab, so data, permissions and actions are unchanged.
 */

const EASY_INVOICE_PATH = "/invoice/easy";
/** Workspaces kept in the dock on phones; the rest sit behind "More". */
const PHONE_DOCK = ["home", "billing", "customers", "catalog"];

const initials = (email: string | undefined) => {
  const name = (email ?? "")
    .split("@")[0]
    .replace(/[^a-z]/gi, " ")
    .trim();
  const parts = name.split(/\s+/).filter(Boolean);
  return (
    (parts.length > 1
      ? parts[0][0] + parts[1][0]
      : name.slice(0, 2)
    ).toUpperCase() || "AK"
  );
};

function useClickAway(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

export default function NewApp() {
  const { workspace: workspaceId, subtab: subtabId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, lock, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const gates = useWorkspaceGates();
  const reduceMotion = useReducedMotion();

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const closeProfile = useCallback(() => setProfileOpen(false), []);
  const closeMore = useCallback(() => setMoreOpen(false), []);
  const profileRef = useClickAway(profileOpen, closeProfile);
  const moreRef = useClickAway(moreOpen, closeMore);

  useEffect(() => setUiPreference("new"), []);

  const workspace = findWorkspace(workspaceId);
  const subtab = findSubtab(workspace, subtabId);

  const visibleSubtabs = useCallback(
    (ws: Workspace) =>
      ws.subtabs.filter((item) => isSubtabAllowed(item, gates)),
    [gates],
  );
  const firstPath = useCallback(
    (ws: Workspace) => {
      const first = visibleSubtabs(ws)[0] ?? ws.subtabs[0];
      return appPath(ws.id, first.id);
    },
    [visibleSubtabs],
  );

  const openClassic = useCallback(() => {
    setUiPreference("classic");
    navigate(
      workspace && subtab
        ? newToLegacyPath(workspace.id, subtab.id, location.search)
        : "/dashboard",
    );
  }, [location.search, navigate, subtab, workspace]);

  const go = useCallback((path: string) => navigate(path), [navigate]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (mod && !event.altKey && key === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      } else if (mod && !event.altKey && key === "l") {
        event.preventDefault();
        lock();
      } else if (
        event.altKey &&
        !mod &&
        (event.code === "KeyQ" || key === "q")
      ) {
        event.preventDefault();
        go(EASY_INVOICE_PATH);
      } else if (
        event.altKey &&
        !mod &&
        (event.code === "KeyB" || key === "b")
      ) {
        event.preventDefault();
        go(appPath("content", "slots"));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, lock]);

  const paletteItems = useMemo<PaletteItem[]>(() => {
    const screens: PaletteItem[] = WORKSPACES.flatMap((ws) =>
      visibleSubtabs(ws).map((item) => ({
        id: `${ws.id}/${item.id}`,
        group: "Go to" as const,
        label: `${ws.label} › ${item.label}`,
        icon: item.icon,
        keywords: `${ws.label} ${item.keywords ?? ""}`,
        run: () => go(appPath(ws.id, item.id)),
      })),
    );
    const commands: PaletteItem[] = [
      {
        id: "easy",
        group: "Commands",
        label: "Easy invoice",
        icon: Zap,
        hint: "Alt Q",
        keywords: "quick create invoice",
        run: () => go(EASY_INVOICE_PATH),
      },
      {
        id: "theme",
        group: "Commands",
        label: theme === "dark" ? "Use light theme" : "Use dark theme",
        icon: theme === "dark" ? Sun : Moon,
        keywords: "theme dark light",
        run: toggleTheme,
      },
      {
        id: "classic",
        group: "Commands",
        label: "Open this screen in the classic UI",
        icon: History,
        keywords: "old classic switch",
        run: openClassic,
      },
      {
        id: "lock",
        group: "Commands",
        label: "Lock",
        icon: Lock,
        hint: "Ctrl L",
        run: lock,
      },
      {
        id: "signout",
        group: "Commands",
        label: "Sign out",
        icon: LogOut,
        run: () => void signOut(),
      },
    ];
    return [...screens, ...commands];
  }, [go, lock, openClassic, signOut, theme, toggleTheme, visibleSubtabs]);

  if (!workspace) return <Navigate to={DEFAULT_PATH} replace />;
  if (!subtab) return <Navigate to={firstPath(workspace)} replace />;

  const gate = subtab.gate ? gates[subtab.gate] : true;
  if (gate === false) return <Navigate to={firstPath(workspace)} replace />;

  const subtabs = visibleSubtabs(workspace);
  const dockItems = WORKSPACES.filter((ws) => ws.inDock);
  const glide = reduceMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 520, damping: 42, mass: 0.9 };
  // Home → Overview and Billing → Invoices have Easy invoice in their own
  // toolbar; Quotations and Pre-invoices have their own New button there
  // instead (as in the prototype).
  const showEasyInvoice =
    (workspace.id === "billing" &&
      subtab.id !== "invoices" &&
      subtab.id !== "quotations" &&
      subtab.id !== "pre-invoices") ||
    (workspace.id === "home" && subtab.id !== "overview");

  return (
    <DrawerLookContext.Provider value="newui">
      <div className="nui">
        <a className="nui-skip" href="#nui-main">
          Skip to content
        </a>
        <header className="nui-header">
          <div className="nui-bar nui-glass">
            <Link
              to={DEFAULT_PATH}
              className="nui-brand"
              aria-label="Aquakart CRM home"
            >
              <img src="/aquakart.png" alt="" />
            </Link>
            <nav aria-label="Breadcrumb" className="nui-crumbs">
              <Link to={firstPath(workspace)}>{workspace.label}</Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{subtab.label}</span>
            </nav>
            <button
              type="button"
              className="nui-search"
              onClick={() => setPaletteOpen(true)}
            >
              <Search aria-hidden="true" />
              <span>Go to a screen or run a command…</span>
              <kbd>Ctrl K</kbd>
            </button>
            <div className="nui-bar-actions">
              <button
                type="button"
                className="nui-icon-btn nui-search-compact"
                aria-label="Search (Ctrl K)"
                onClick={() => setPaletteOpen(true)}
              >
                <Search aria-hidden="true" />
              </button>
              <button
                type="button"
                className="nui-icon-btn"
                aria-label={
                  theme === "dark" ? "Use light theme" : "Use dark theme"
                }
                onClick={toggleTheme}
              >
                {theme === "dark" ? (
                  <Sun aria-hidden="true" />
                ) : (
                  <Moon aria-hidden="true" />
                )}
              </button>
              <div className="nui-menu-anchor" ref={profileRef}>
                <button
                  type="button"
                  className="nui-avatar"
                  aria-haspopup="menu"
                  aria-expanded={profileOpen}
                  aria-label={`Profile: ${user?.email ?? "signed in"}. Lock, sign out and classic UI`}
                  onClick={() => setProfileOpen((open) => !open)}
                >
                  {initials(user?.email)}
                </button>
                {profileOpen && (
                  <div className="nui-menu nui-glass-strong" role="menu">
                    <div className="nui-menu-caption">{user?.email}</div>
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        closeProfile();
                        go(appPath("admin", "overview"));
                      }}
                    >
                      <ShieldCheck aria-hidden="true" /> Admin
                    </button>
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        closeProfile();
                        openClassic();
                      }}
                    >
                      <History aria-hidden="true" /> Classic UI
                    </button>
                    <hr />
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        closeProfile();
                        lock();
                      }}
                    >
                      <Lock aria-hidden="true" /> Lock <kbd>Ctrl L</kbd>
                    </button>
                    <button
                      role="menuitem"
                      type="button"
                      className="is-danger"
                      onClick={() => {
                        closeProfile();
                        void signOut();
                      }}
                    >
                      <LogOut aria-hidden="true" /> Sign out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <div className="nui-toolbar">
          <LayoutGroup id="nui-subtabs">
            <nav
              className="nui-subtabs nui-glass"
              aria-label={`${workspace.label} screens`}
            >
              {subtabs.map((item) => {
                const Icon = item.icon;
                const current = item.id === subtab.id;
                return (
                  <Link
                    key={item.id}
                    to={appPath(workspace.id, item.id)}
                    className="nui-subtab"
                    aria-current={current ? "page" : undefined}
                  >
                    {current && (
                      <motion.span
                        layoutId="nui-subtab-glider"
                        className="nui-glider"
                        transition={glide}
                      />
                    )}
                    <Icon aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </LayoutGroup>
          {showEasyInvoice && (
            <Link to={EASY_INVOICE_PATH} className="nui-pill-btn is-primary">
              <Zap aria-hidden="true" /> Easy invoice <kbd>Alt Q</kbd>
            </Link>
          )}
        </div>

        <main id="nui-main" className="nui-main" tabIndex={-1}>
          {gate === undefined ? (
            <p className="nui-page-lede" role="status">
              Checking your access…
            </p>
          ) : (
            <CrmPanelErrorBoundary resetKey={location.pathname}>
              <WorkspacePanel workspaceId={workspace.id} subtabId={subtab.id} />
            </CrmPanelErrorBoundary>
          )}
        </main>

        <div className="nui-dock-wrap">
          <LayoutGroup id="nui-dock">
            <nav className="nui-dock nui-glass" aria-label="Workspaces">
              {dockItems.map((ws) => {
                const Icon = ws.icon;
                const current = ws.id === workspace.id;
                return (
                  <Link
                    key={ws.id}
                    to={firstPath(ws)}
                    className={`nui-dock-btn${PHONE_DOCK.includes(ws.id) ? "" : " is-desktop-only"}`}
                    aria-current={current ? "page" : undefined}
                    aria-label={ws.label}
                    title={ws.label}
                  >
                    {current && (
                      <motion.span
                        layoutId="nui-dock-glider"
                        className="nui-glider"
                        transition={glide}
                      />
                    )}
                    <Icon aria-hidden="true" />
                  </Link>
                );
              })}
              <div className="nui-menu-anchor is-phone-only" ref={moreRef}>
                <button
                  type="button"
                  className="nui-dock-btn"
                  aria-haspopup="menu"
                  aria-expanded={moreOpen}
                  aria-label="More workspaces"
                  aria-current={
                    !PHONE_DOCK.includes(workspace.id) ? "page" : undefined
                  }
                  onClick={() => setMoreOpen((open) => !open)}
                >
                  <Ellipsis aria-hidden="true" />
                </button>
                {moreOpen && (
                  <div
                    className="nui-menu nui-menu-up nui-glass-strong"
                    role="menu"
                  >
                    {WORKSPACES.filter((ws) => !PHONE_DOCK.includes(ws.id)).map(
                      (ws) => {
                        const Icon = ws.icon;
                        return (
                          <button
                            key={ws.id}
                            role="menuitem"
                            type="button"
                            aria-current={
                              ws.id === workspace.id ? "page" : undefined
                            }
                            onClick={() => {
                              closeMore();
                              go(firstPath(ws));
                            }}
                          >
                            <Icon aria-hidden="true" /> {ws.label}
                          </button>
                        );
                      },
                    )}
                  </div>
                )}
              </div>
            </nav>
          </LayoutGroup>
          <Link
            to={EASY_INVOICE_PATH}
            className="nui-dock-accessory"
            aria-label="Easy invoice (Alt Q)"
            title="Easy invoice (Alt Q)"
          >
            <Zap aria-hidden="true" />
          </Link>
        </div>

        {paletteOpen && (
          <CommandPalette
            items={paletteItems}
            onClose={() => setPaletteOpen(false)}
          />
        )}
      </div>
    </DrawerLookContext.Provider>
  );
}
