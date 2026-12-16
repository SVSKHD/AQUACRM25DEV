import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  Edit2,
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
} from "../../components/tabs/SettingsTab";
import { useSettingsAccess } from "../../hooks/useSettingsAccess";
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

type Kind = "all" | "secret" | "plain" | "attention";

function EnvironmentScreenView({
  canManage,
  variables,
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

  const listed = useMemo(() => {
    const value = search.trim().toLowerCase();
    return variables.filter((variable) => {
      if (kind === "secret" && !variable.secret) return false;
      if (kind === "plain" && variable.secret) return false;
      if (kind === "attention" && !envStatusChips(variable).length)
        return false;
      // Search is by key only; values are never matched.
      return !value || variable.key.toLowerCase().includes(value);
    });
  }, [variables, search, kind]);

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
          {variable.description && (
            <span className="ni-muted">{variable.description}</span>
          )}
        </span>
      ),
      sortValue: (variable) => variable.key,
    },
    {
      key: "value",
      header: "Value",
      wrap: true,
      render: (variable) => (
        <span
          className={`ni-mono nenv-value${variable.readable ? "" : " is-bad"}`}
        >
          {displayEnvValue(variable)}
        </span>
      ),
    },
    {
      key: "secret",
      header: "Type",
      render: (variable) =>
        variable.secret ? (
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
        { label: "Edit", icon: <Edit2 aria-hidden="true" />, onClick: onEdit },
        {
          label: "Delete",
          icon: <Trash2 aria-hidden="true" />,
          onClick: onDelete,
          tone: "danger",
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
            placeholder="Search by key"
            aria-label="Search variables by key"
            aria-keyshortcuts="/"
            autoComplete="off"
            spellCheck={false}
          />
          {!search && <kbd aria-hidden="true">/</kbd>}
        </label>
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
            ? "Secret values are always masked; the server never sends them in full."
            : "Read-only: editing needs the settings.manage permission."
        }
        columns={columns}
        data={listed}
        isLoading={loading}
        getRowId={(variable) => variable.key}
        emptyMessage={
          variables.length
            ? "No variables match these filters"
            : "No variables stored yet"
        }
        onRowClick={canManage ? onEdit : undefined}
        actions={actions}
        rowFooter={
          canManage
            ? (variable) => (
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
