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
  Keyboard,
  Lock,
  LogOut,
  Moon,
  Palette,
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
import KeyboardShortcutsDialog from "../components/KeyboardShortcutsDialog";
import ThemePicker, { ThemePreviewBar } from "./ThemePicker";
import GlassFieldPopovers from "./GlassFieldPopovers";
import TaskWatcher from "./notifications/TaskWatcher";
import {
  NotificationBell,
  NotificationToasts,
} from "./notifications/Notifications";
import useNavHotkeys, { menuArrowKeyHandler } from "../hooks/useNavHotkeys";
import { lastScreenPath, lastSubtab, rememberScreen } from "./resume";
import useChangeMotion, {
  prefersReducedMotion,
} from "../components/ui/useChangeMotion";

/** Position of a screen in menu order, to tell which way a switch goes. */
const screenOrder = (workspaceId?: string, subtabId?: string) => {
  const wsIndex = WORKSPACES.findIndex((ws) => ws.id === workspaceId);
  if (wsIndex < 0) return -1;
  const subIndex = WORKSPACES[wsIndex].subtabs.findIndex(
    (item) => item.id === subtabId,
  );
  return wsIndex * 100 + Math.max(0, subIndex);
};
import "./newui.css";
import { VersionBadge } from "./VersionBadge";
import "./drawers.css";
import "./dialogs.css";
import "./drawerContents.css";
import "./tableCards.css";
import "./cardMotion.css";
import "./glassControls.css";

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
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  // Themes: the drawer, or a full-screen preview with its bar (ThemePicker).
  const [themes, setThemes] = useState<"closed" | "open" | "preview">("closed");
  const closeThemes = useCallback(() => setThemes("closed"), []);
  const closeProfile = useCallback(() => setProfileOpen(false), []);
  const closeMore = useCallback(() => setMoreOpen(false), []);
  const profileRef = useClickAway(profileOpen, closeProfile);
  const moreRef = useClickAway(moreOpen, closeMore);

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

  // The dock reopens the sub-tab last used in that workspace (resume.ts),
  // unless the login can no longer open it.
  const resumePath = useCallback(
    (ws: Workspace) => {
      const id = lastSubtab(ws.id);
      const item = id
        ? visibleSubtabs(ws).find((entry) => entry.id === id)
        : undefined;
      return item ? appPath(ws.id, item.id) : firstPath(ws);
    },
    [firstPath, visibleSubtabs],
  );

  // Screen switch: the new screen fades in from the side it came from
  // (a later tab or workspace from the right). Enter only, nothing remounts.
  const screenRef = useRef<HTMLDivElement>(null);
  const subtabsRef = useRef<HTMLElement>(null);
  const order = screenOrder(workspace?.id, subtab?.id);
  const previousOrder = useRef(order);
  useChangeMotion(screenRef, `${workspace?.id}/${subtab?.id}`, () => {
    const before = previousOrder.current;
    previousOrder.current = order;
    if (before < 0 || order < 0 || before === order) return null;
    return { opacity: 0, x: order > before ? 10 : -10 };
  });

  // Keep the current sub-tab in view when the row scrolls sideways (phones),
  // e.g. after [ or ].
  useEffect(() => {
    const row = subtabsRef.current;
    const current = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !current || row.scrollWidth <= row.clientWidth) return;
    const rowBox = row.getBoundingClientRect();
    const box = current.getBoundingClientRect();
    const left = box.left - rowBox.left + row.scrollLeft;
    const right = left + box.width;
    const target =
      left < row.scrollLeft
        ? left - 8
        : right > row.scrollLeft + row.clientWidth
          ? right - row.clientWidth + 8
          : null;
    if (target === null) return;
    row.scrollTo({
      left: target,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }, [workspace?.id, subtab?.id]);

  const screenAllowed =
    Boolean(workspace && subtab) &&
    (subtab?.gate ? gates[subtab.gate] === true : true);
  useEffect(() => {
    if (workspace && subtab && screenAllowed)
      rememberScreen(workspace.id, subtab.id);
  }, [workspace, subtab, screenAllowed]);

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

  // Alt ↑/↓ and Alt 1–8: workspaces in dock order; [ and ]: sub-tabs;
  // ?: shortcuts manual (hooks/useNavHotkeys.ts).
  const dockList = useMemo(() => WORKSPACES.filter((ws) => ws.inDock), []);
  const stepWorkspace = (step: -1 | 1) => {
    if (!workspace) return;
    const index = dockList.findIndex((ws) => ws.id === workspace.id);
    const next =
      index < 0
        ? step === 1
          ? 0
          : dockList.length - 1
        : (index + step + dockList.length) % dockList.length;
    go(resumePath(dockList[next]));
  };
  const stepSubtab = (step: -1 | 1) => {
    if (!workspace || !subtab) return;
    const list = visibleSubtabs(workspace);
    if (list.length < 2) return;
    const index = Math.max(
      0,
      list.findIndex((item) => item.id === subtab.id),
    );
    const next = list[(index + step + list.length) % list.length];
    go(appPath(workspace.id, next.id));
  };
  useNavHotkeys({
    onPrevMain: () => stepWorkspace(-1),
    onNextMain: () => stepWorkspace(1),
    onJumpMain: (index) => {
      const ws = dockList[index];
      if (ws) go(resumePath(ws));
    },
    onPrevSub: () => stepSubtab(-1),
    onNextSub: () => stepSubtab(1),
    onHelp: () => setShortcutsOpen(true),
  });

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
        id: "themes",
        group: "Commands",
        label: "Themes",
        icon: Palette,
        keywords: "theme colour color palette light dark colourful appearance",
        run: () => setThemes("open"),
      },
      {
        id: "shortcuts",
        group: "Commands",
        label: "Keyboard shortcuts",
        icon: Keyboard,
        hint: "?",
        keywords: "keys hotkeys help manual arrows",
        run: () => setShortcutsOpen(true),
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
  }, [go, lock, signOut, theme, toggleTheme, visibleSubtabs]);

  // /app alone reopens the last screen (resume.ts); an unknown workspace goes
  // Home.
  if (!workspace)
    return (
      <Navigate
        to={(!workspaceId && lastScreenPath()) || DEFAULT_PATH}
        replace
      />
    );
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
            <VersionBadge />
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
              <NotificationBell />
              <button
                type="button"
                className="nui-icon-btn nui-theme-btn"
                aria-label="Themes"
                title="Themes"
                onClick={() => setThemes("open")}
              >
                <Palette aria-hidden="true" />
              </button>
              <button
                type="button"
                className="nui-icon-btn"
                aria-label={
                  theme === "dark" ? "Use light theme" : "Use dark theme"
                }
                onClick={(event) => {
                  const box = event.currentTarget.getBoundingClientRect();
                  toggleTheme({
                    x: box.left + box.width / 2,
                    y: box.top + box.height / 2,
                  });
                }}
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
                  aria-label={`Profile: ${user?.email ?? "signed in"}. Lock and sign out`}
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
                        setThemes("open");
                      }}
                    >
                      <Palette aria-hidden="true" /> Themes
                    </button>
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        closeProfile();
                        setShortcutsOpen(true);
                      }}
                    >
                      <Keyboard aria-hidden="true" /> Keyboard shortcuts{" "}
                      <kbd>?</kbd>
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
              ref={subtabsRef}
              className="nui-subtabs nui-glass"
              aria-label={`${workspace.label} screens`}
              onKeyDown={menuArrowKeyHandler("a.nui-subtab")}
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
            <div ref={screenRef}>
              <CrmPanelErrorBoundary resetKey={location.pathname}>
                <WorkspacePanel
                  workspaceId={workspace.id}
                  subtabId={subtab.id}
                />
              </CrmPanelErrorBoundary>
            </div>
          )}
        </main>

        <div className="nui-dock-wrap">
          <LayoutGroup id="nui-dock">
            <nav
              className="nui-dock nui-glass"
              aria-label="Workspaces"
              onKeyDown={menuArrowKeyHandler("a.nui-dock-btn")}
            >
              {dockItems.map((ws) => {
                const Icon = ws.icon;
                const current = ws.id === workspace.id;
                return (
                  <Link
                    key={ws.id}
                    to={resumePath(ws)}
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
                              go(resumePath(ws));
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

        {/* Mounted only while open: closed, they rebuilt their whole
            contents on every screen switch. The drawer's exit ghost still
            animates the close. */}
        {shortcutsOpen && (
          <KeyboardShortcutsDialog
            open
            onClose={() => setShortcutsOpen(false)}
            ui="new"
          />
        )}
        <GlassFieldPopovers />
        <TaskWatcher />
        <NotificationToasts />
        {themes === "open" && (
          <ThemePicker
            open
            onClose={closeThemes}
            onFullPreview={() => setThemes("preview")}
          />
        )}
        {themes === "preview" && (
          <ThemePreviewBar
            onBack={() => setThemes("open")}
            onDone={closeThemes}
          />
        )}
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
