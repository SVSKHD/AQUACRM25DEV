import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  Edit2,
  Eye,
  EyeOff,
  FileKey2,
  FileUp,
  Info,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import {
  EnvironmentSettings,
  type EnvironmentViewProps,
} from "../../components/tabs/EnvironmentSettings";
import { useSettingsAccess } from "../../hooks/useSettingsAccess";
import {
  aquaEnvService,
  type EnvRevealed,
} from "../../services/aquaEnvService";
import NuiDialog from "../NuiDialog";
import { RecentSearchesButton } from "../RecentSearches";
import { useRecentSearches } from "../useRecentSearches";
import {
  displayEnvValue,
  envStatusChips,
  type EnvVariable,
} from "../../utils/aquaEnv";
import "../billing/invoicesScreen.css";
import "./adminScreens.css";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const formatDateTime = (value: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
};

/**
 * Admin → Environment in the new UI. Access, loading, saves, imports and
 * the dialogs come from EnvironmentSettings (shared with the classic
 * SettingsTab); this file only draws the page. Values are credentials: the
 * search matches keys only, as in classic.
 */
export default function EnvironmentScreen() {
  const { canRead, canManage } = useSettingsAccess();

  if (canRead === undefined) {
    return (
      <section className="ni" aria-busy="true" aria-label="Environment">
        <p className="nadm-empty">Loading…</p>
      </section>
    );
  }

  if (!canRead) {
    return (
      <section className="ni" aria-labelledby="nenv-title">
        <header className="ni-head">
          <div className="ni-head-text">
            <h1 id="nenv-title" className="ni-title">
              Environment
            </h1>
          </div>
        </header>
        <div className="nadm-card nadm-locked">
          <Lock aria-hidden="true" />
          <p>
            You need the <code>settings.read</code> permission to view
            environment settings.
          </p>
        </div>
      </section>
    );
  }

  return (
    <EnvironmentSettings
      canManage={canManage === true}
      View={EnvironmentScreenView}
    />
  );
}

type Kind = "all" | "secret" | "plain" | "attention" | "stored" | "server";

const fromServer = (variable: EnvVariable) => variable.source === "server";

/** How long values stay shown after the password. */
export const REVEAL_MS = 60_000;

/**
 * Values shown in full after "Show values". Memory only (never storage or
 * URLs); hidden after REVEAL_MS, when the browser tab is hidden, when the
 * list reloads (an edit or refresh) and when the screen closes.
 */
function useRevealedValues(variables: EnvVariable[]) {
  const [shown, setShown] = useState<{
    values: Map<string, EnvRevealed>;
    until: number;
  } | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const hide = useCallback(() => setShown(null), []);
  const show = useCallback((rows: EnvRevealed[]) => {
    const at = Date.now();
    setNow(at);
    setShown({
      values: new Map(rows.map((row) => [row.key, row])),
      until: at + REVEAL_MS,
    });
  }, []);

  useEffect(() => {
    setShown(null);
  }, [variables]);

  useEffect(() => {
    if (!shown) return;
    const tick = window.setInterval(() => {
      const at = Date.now();
      if (at >= shown.until) setShown(null);
      else setNow(at);
    }, 1000);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") setShown(null);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [shown]);

  const secondsLeft = shown
    ? Math.max(0, Math.ceil((shown.until - now) / 1000))
    : 0;
  return { values: shown?.values ?? null, secondsLeft, show, hide };
}

function CopyValue({ name, value }: { name: string; value: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return (
    <button
      type="button"
      className="ni-icon-btn nenv-copy"
      aria-label={copied ? `${name} copied` : `Copy ${name}`}
      title={copied ? "Copied" : "Copy"}
      onClick={(event) => {
        event.stopPropagation();
        void navigator.clipboard
          ?.writeText(value)
          .then(() => setCopied(true))
          .catch(() => undefined);
      }}
    >
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
    </button>
  );
}

const revealError = (result: {
  error?: string;
  code?: string;
  status?: number;
}) => {
  if (result.code === "WRONG_PASSWORD") return "That password is not right.";
  if (result.code === "TOO_MANY_ATTEMPTS")
    return "Too many wrong passwords. Try again in 15 minutes.";
  if (result.status === 403 || result.status === 401)
    return "You need the settings.manage permission to show values.";
  if (result.status === 404)
    return "This server can't show values yet (update the backend).";
  return result.error || "Could not show the values.";
};

function RevealDialog({
  open,
  onClose,
  onRevealed,
}: {
  open: boolean;
  onClose: () => void;
  onRevealed: (rows: EnvRevealed[]) => void;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setPassword("");
    setError("");
    const timer = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError("");
    const typed = password;
    setPassword("");
    const result = await aquaEnvService.reveal(typed);
    setBusy(false);
    if (result.data) {
      onRevealed(result.data);
      onClose();
    } else {
      setError(revealError(result));
      inputRef.current?.focus();
    }
  };

  return (
    <NuiDialog
      open={open}
      onClose={onClose}
      size="sm"
      title="Show values"
      subtitle="Enter your password to see every value in full. They hide again after a minute."
      footer={
        <>
          <button type="button" className="nui-pill-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            form="nenv-reveal-form"
            className="nui-pill-btn is-primary"
            disabled={!password || busy}
          >
            <Eye aria-hidden="true" /> {busy ? "Checking…" : "Show values"}
          </button>
        </>
      }
    >
      <form id="nenv-reveal-form" className="nenv-reveal" onSubmit={submit}>
        <label className="nenv-reveal-label" htmlFor="nenv-reveal-password">
          Your password
        </label>
        <input
          ref={inputRef}
          id="nenv-reveal-password"
          type="password"
          className="nenv-reveal-input"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "nenv-reveal-error" : undefined}
        />
        {error && (
          <p id="nenv-reveal-error" role="alert" className="nenv-reveal-error">
            {error}
          </p>
        )}
        <p className="nenv-reveal-note">
          Anyone who can see your screen can read them. Each time is recorded in
          the audit log (key names only).
        </p>
      </form>
    </NuiDialog>
  );
}

const NO_VARIABLES: EnvVariable[] = [];

function EnvironmentScreenView({
  canManage,
  variables,
  serverVariables = NO_VARIABLES,
  status,
  loading,
  loadError,
  restartNote,
  onDismissRestartNote,
  onRefresh,
  onCreate,
  onEdit,
  onDelete,
  onImport,
  onImportFirebase,
}: EnvironmentViewProps) {
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<Kind>("all");
  const searchRef = useRef<HTMLInputElement>(null);
  const failed = status?.lastLoad?.failed || [];
  const keyMissing = status?.keyConfigured === false;
  const [asking, setAsking] = useState(false);
  const all = useMemo(
    () => [...variables, ...serverVariables],
    [variables, serverVariables],
  );
  const reveal = useRevealedValues(all);
  const revealed = reveal.values;
  const recentSearches = useRecentSearches("environment", search);
  const [recentOpen, setRecentOpen] = useState(false);

  const listed = useMemo(() => {
    const value = search.trim().toLowerCase();
    return all.filter((variable) => {
      if (kind === "secret" && (!variable.secret || fromServer(variable)))
        return false;
      if (kind === "plain" && (variable.secret || fromServer(variable)))
        return false;
      if (kind === "stored" && fromServer(variable)) return false;
      if (kind === "server" && !fromServer(variable)) return false;
      if (kind === "attention" && !envStatusChips(variable).length)
        return false;
      // Search is by key only; values are never matched.
      return !value || variable.key.toLowerCase().includes(value);
    });
  }, [all, search, kind]);

  const attention = variables.filter(
    (variable) => envStatusChips(variable).length,
  ).length;

  // "/" focuses search and "N" adds a variable (not while typing, with
  // modifiers, or while a dialog is open).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.defaultPrevented ||
        isTyping(event.target) ||
        document.querySelector('[aria-modal="true"], [role="dialog"]')
      )
        return;
      if (event.key === "/") {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (event.key.toLowerCase() === "n" && canManage && !keyMissing) {
        event.preventDefault();
        onCreate();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canManage, keyMissing, onCreate]);

  const columns: AquaTableColumn<EnvVariable>[] = [
    {
      key: "key",
      header: "Key",
      wrap: true,
      headerClassName: "min-w-[14rem]",
      render: (variable) => (
        <span className="ni-cell-stack">
          <strong className="ni-mono nenv-key">{variable.key}</strong>
          {fromServer(variable) ? (
            <span className="ni-muted">Server environment</span>
          ) : (
            variable.description && (
              <span className="ni-muted">{variable.description}</span>
            )
          )}
        </span>
      ),
      sortValue: (variable) => variable.key,
    },
    {
      key: "value",
      header: "Value",
      wrap: true,
      render: (variable) => {
        if (variable.withheld)
          return (
            <span className="ni-mono nenv-value is-withheld">
              •••• never shown
            </span>
          );
        const full = revealed?.get(variable.key);
        if (full?.readable && full.value !== null)
          return (
            <span className="nenv-value-row">
              <span className="ni-mono nenv-value is-shown">
                {full.value || "(empty)"}
              </span>
              <CopyValue name={variable.key} value={full.value} />
            </span>
          );
        return (
          <span
            className={`ni-mono nenv-value${variable.readable ? "" : " is-bad"}`}
          >
            {displayEnvValue(variable)}
          </span>
        );
      },
    },
    {
      key: "secret",
      header: "Type",
      render: (variable) =>
        fromServer(variable) ? (
          <span className="ni-chip">Server</span>
        ) : variable.secret ? (
          <span className="ni-chip is-info">Secret</span>
        ) : (
          <span className="ni-chip">Plain</span>
        ),
    },
    {
      key: "updatedAt",
      header: "Updated",
      wrap: true,
      render: (variable) => (
        <span className="ni-cell-stack">
          <span>{formatDateTime(variable.updatedAt)}</span>
          {variable.updatedBy && (
            <span className="ni-muted">{variable.updatedBy}</span>
          )}
        </span>
      ),
      sortValue: (variable) => variable.updatedAt || "",
    },
    {
      key: "status",
      header: "Status",
      render: (variable) => {
        if (fromServer(variable))
          return <span className="ni-chip is-good">In effect</span>;
        const chips = envStatusChips(variable);
        return chips.length ? (
          <span className="nenv-chips">
            {chips.map((chip) => (
              <span
                key={chip}
                className={`ni-chip ${chip === "Not readable" ? "is-bad" : "is-warn"}`}
              >
                {chip}
              </span>
            ))}
          </span>
        ) : (
          <span className="ni-chip is-good">In effect</span>
        );
      },
    },
  ];

  const actions: AquaTableAction<EnvVariable>[] | undefined = canManage
    ? [
        {
          label: "Edit",
          icon: <Edit2 aria-hidden="true" />,
          onClick: onEdit,
          hidden: fromServer,
        },
        {
          label: "Delete",
          icon: <Trash2 aria-hidden="true" />,
          onClick: onDelete,
          tone: "danger",
          hidden: fromServer,
        },
      ]
    : undefined;

  return (
    <section className="ni" aria-labelledby="nenv-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nenv-title" className="ni-title">
            Environment
          </h1>
          <p className="ni-lede">
            Backend configuration stored encrypted in the database (aqua-env).
          </p>
        </div>
        {canManage && (
          <div className="ni-head-actions">
            {revealed ? (
              <button
                type="button"
                className="nui-pill-btn"
                onClick={reveal.hide}
              >
                <EyeOff aria-hidden="true" /> Hide values
              </button>
            ) : (
              <button
                type="button"
                className="nui-pill-btn"
                onClick={() => setAsking(true)}
                disabled={keyMissing || loading || !all.length}
              >
                <Eye aria-hidden="true" /> Show values
              </button>
            )}
            <button
              type="button"
              className="nui-pill-btn"
              onClick={onImport}
              disabled={keyMissing || loading}
            >
              <FileUp aria-hidden="true" /> Import .env / JSON
            </button>
            <button
              type="button"
              className="nui-pill-btn"
              onClick={onImportFirebase}
              disabled={keyMissing || loading}
            >
              <FileKey2 aria-hidden="true" /> Firebase service account
            </button>
            <button
              type="button"
              className="nui-pill-btn is-primary"
              onClick={onCreate}
              disabled={keyMissing}
            >
              <Plus aria-hidden="true" /> New variable <kbd>N</kbd>
            </button>
          </div>
        )}
      </header>

      {keyMissing && (
        <div role="alert" className="nenv-note is-bad">
          <ShieldAlert aria-hidden="true" />
          <p>
            Encryption key missing on server; values can&apos;t be saved or
            read.
          </p>
        </div>
      )}

      {failed.length > 0 && (
        <div role="alert" className="nenv-note is-warn">
          <AlertTriangle aria-hidden="true" />
          <div>
            <p className="nenv-note-title">
              {failed.length === 1
                ? "1 variable failed to load at the last server start:"
                : `${failed.length} variables failed to load at the last server start:`}
            </p>
            <p className="ni-mono nenv-failed">{failed.join(", ")}</p>
          </div>
        </div>
      )}

      {loadError && (
        <div role="alert" className="nenv-note is-bad">
          <AlertTriangle aria-hidden="true" />
          <p>{loadError}</p>
          <button type="button" className="nui-pill-btn" onClick={onRefresh}>
            Try again
          </button>
        </div>
      )}

      {revealed && (
        <div role="status" className="nenv-note is-warn is-reveal">
          <Eye aria-hidden="true" />
          <p>
            Values are shown in full. They hide in{" "}
            <span className="ni-mono">
              {Math.floor(reveal.secondsLeft / 60)}:
              {String(reveal.secondsLeft % 60).padStart(2, "0")}
            </span>
            , or when you leave this screen or tab.
          </p>
          <button type="button" className="nui-pill-btn" onClick={reveal.hide}>
            <EyeOff aria-hidden="true" /> Hide now
          </button>
        </div>
      )}

      <RevealDialog
        open={asking}
        onClose={() => setAsking(false)}
        onRevealed={reveal.show}
      />

      {restartNote && (
        <div role="status" className="nenv-note is-info">
          <Info aria-hidden="true" />
          <p>{restartNote}</p>
          <button
            type="button"
            className="ni-icon-btn"
            onClick={onDismissRestartNote}
            aria-label="Dismiss restart note"
            title="Dismiss"
          >
            <X aria-hidden="true" />
          </button>
        </div>
      )}

      <p className="nenv-help">
        Values apply to the running server right away; settings read at startup
        (Cloudinary, WhatsApp, MCP, scheduler, CORS) need a backend restart.
        Give <code>settings.manage</code> only to trusted admins: it controls
        credentials such as <code>JWT_SECRET</code>.
      </p>

      <div className="ni-filterbar" role="group" aria-label="Find variables">
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") recentSearches.remember(search);
              else if (
                event.key === "ArrowDown" &&
                !event.altKey &&
                recentSearches.recent.length
              ) {
                event.preventDefault();
                setRecentOpen(true);
              }
            }}
            onBlur={() => recentSearches.remember(search)}
            placeholder="Search by key"
            aria-label="Search variables by key"
            aria-keyshortcuts="/"
            autoComplete="off"
            spellCheck={false}
          />
          {!search && <kbd aria-hidden="true">/</kbd>}
        </label>
        <RecentSearchesButton
          recent={recentSearches.recent}
          onPick={setSearch}
          onForget={recentSearches.forget}
          onClear={recentSearches.clear}
          inputRef={searchRef}
          open={recentOpen}
          setOpen={setRecentOpen}
        />
        <div className="ni-filters">
          <label className={`ni-filter${kind !== "all" ? " is-active" : ""}`}>
            <span className="ni-filter-label">Kind:</span>
            <select
              value={kind}
              onChange={(event) => setKind(event.target.value as Kind)}
            >
              <option value="all">All</option>
              <option value="secret">Secret</option>
              <option value="plain">Plain</option>
              <option value="attention">Needs attention ({attention})</option>
              <option value="stored">Stored in CRM ({variables.length})</option>
              <option value="server">
                Server environment ({serverVariables.length})
              </option>
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          <button
            type="button"
            className="ni-icon-btn"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Refresh variables"
            title="Refresh variables"
          >
            <RefreshCw
              aria-hidden="true"
              className={loading ? "ni-spin" : undefined}
            />
          </button>
        </div>
      </div>

      <AquaGenericTable
        heading="Variables"
        subHeading={
          canManage
            ? "Secret values are masked. Show values asks for your password and hides them again after a minute."
            : "Read-only: editing needs the settings.manage permission."
        }
        columns={columns}
        data={listed}
        isLoading={loading}
        getRowId={(variable) => variable.key}
        emptyMessage={
          all.length
            ? "No variables match these filters"
            : "No variables stored yet"
        }
        onRowClick={
          canManage
            ? (variable) => {
                if (!fromServer(variable)) onEdit(variable);
              }
            : undefined
        }
        actions={actions}
        rowFooter={
          canManage
            ? (variable) =>
                fromServer(variable) ? (
                  <p className="nenv-server-note">
                    {variable.withheld
                      ? "The server's encryption key. It is never shown here."
                      : variable.reserved
                        ? "From the server's own environment. It can only be changed on the server."
                        : "From the server's own environment. Add a variable with this key to override it here."}
                  </p>
                ) : (
                  <div
                    className="ni-row-actions"
                    role="group"
                    aria-label={`Actions for ${variable.key}`}
                  >
                    {actions?.map((action) => (
                      <button
                        key={action.label}
                        type="button"
                        className={`ni-row-action${action.tone === "danger" ? " is-danger" : ""}`}
                        aria-label={`${action.label} ${variable.key}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          action.onClick(variable);
                        }}
                      >
                        {action.icon}
                        {action.label}
                      </button>
                    ))}
                  </div>
                )
            : undefined
        }
        pageSizeOptions={[25, 50, 100]}
      />
    </section>
  );
}
