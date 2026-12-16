import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Camera, Link2, RefreshCw, ShieldCheck } from "lucide-react";
import {
  LiquidBadge,
  LiquidButton,
  LiquidPanel,
  SidebarRequestBanner,
} from "../../ui/liquid";
import { useToast } from "../../Toast";
import { useAuth } from "../../../contexts/AuthContext";
import { resolveStaffPermission } from "../../../utils/permissions";
import { metaConnectionService } from "../../../services/metaConnectionService";
import {
  CONNECTION_LABELS,
  REQUIRED_SCOPES,
  callbackMessage,
  connectionState,
  type ConnectionState,
  type MetaStatus,
} from "../../../utils/metaConnection";

// Instagram connection (Meta OAuth) at the top of Social Posts: status,
// account, token details, last successful check, and with settings.manage
// Connect / Reconnect / Test connection. Connect sends the admin to Meta;
// the backend validates the token before replacing the stored one and sends
// them back here with ?meta=connected|error&reason=…  No token is ever shown.

const STATE_CLASSES: Record<ConnectionState, string> = {
  connected:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200",
  check_failed:
    "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200",
  unchecked:
    "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200",
  not_connected:
    "bg-neutral-100 text-neutral-700 dark:bg-white/10 dark:text-white/70",
  setup_needed:
    "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200",
  deauthorized:
    "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200",
};

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

const Row = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div className="min-w-0">
    <dt className="text-xs text-neutral-500 dark:text-white/50">{label}</dt>
    <dd className="break-words text-sm text-neutral-900 dark:text-white">
      {children}
    </dd>
  </div>
);

export default function InstagramConnectionPanel() {
  const { user } = useAuth();
  const canManage = resolveStaffPermission(user, "settings.manage") !== false;
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [status, setStatus] = useState<MetaStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const handledReturn = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await metaConnectionService.status();
    setLoading(false);
    if (result.status === 403) {
      setHidden(true);
      return;
    }
    if (result.error || !result.data) {
      setError(
        result.status === 404
          ? "Connect Instagram isn't available on the server yet."
          : result.error || "Couldn't load the Instagram connection.",
      );
      return;
    }
    setError(null);
    setStatus(result.data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Coming back from Meta: say what happened once, then clean the URL.
  // Returns from Connect Threads carry &platform=threads (ThreadsConnectionPanel).
  useEffect(() => {
    const meta = searchParams.get("meta");
    const platform = searchParams.get("platform");
    if (platform && platform !== "instagram") return;
    if (!meta || handledReturn.current) return;
    handledReturn.current = true;
    if (meta === "connected")
      showToast(
        "Instagram connected. The new token was checked and saved.",
        "success",
      );
    else showToast(callbackMessage(searchParams.get("reason")), "error");
    const next = new URLSearchParams(searchParams);
    next.delete("meta");
    next.delete("reason");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, showToast]);

  const connect = async () => {
    setConnecting(true);
    const result = await metaConnectionService.authorizeUrl(
      window.location.origin,
    );
    if (result.error || !result.data) {
      setConnecting(false);
      const missing = result.details?.missing;
      showToast(
        Array.isArray(missing) && missing.length
          ? `Set ${missing.join(", ")} in Settings → Environment, then restart the backend.`
          : result.status === 403
            ? "You need the settings.manage permission to connect Instagram."
            : result.error || "Couldn't start Connect Instagram.",
        "error",
      );
      return;
    }
    window.location.assign(result.data);
  };

  const test = async () => {
    setTesting(true);
    const result = await metaConnectionService.test();
    setTesting(false);
    if (result.error || !result.data) {
      showToast(
        result.code === "NOT_CONNECTED"
          ? "No Instagram token is stored yet. Use Connect Instagram."
          : result.error || "The test couldn't run.",
        "error",
      );
      return;
    }
    setStatus(result.data);
    const ok = result.data.connection?.lastCheckOk;
    showToast(
      ok
        ? "Instagram connection works."
        : `Instagram connection failed: ${result.data.connection?.lastError || "unknown reason"}`,
      ok ? "success" : "error",
    );
  };

  if (hidden) return null;

  const state = status ? connectionState(status) : null;
  const c = status?.connection;
  const missingScopes = c
    ? REQUIRED_SCOPES.filter((scope) => !c.scopes.includes(scope))
    : [];

  return (
    <LiquidPanel className="mb-6 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Camera className="h-5 w-5 shrink-0" aria-hidden="true" />
          <h2 className="text-base font-semibold text-neutral-900 dark:text-white">
            Instagram connection
          </h2>
          {state && (
            <LiquidBadge className={STATE_CLASSES[state]}>
              {CONNECTION_LABELS[state]}
            </LiquidBadge>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {canManage && status && (
            <LiquidButton
              type="button"
              variant={state === "connected" ? "soft" : "primary"}
              onClick={() => void connect()}
              disabled={!status.ready}
              requestState={connecting ? "loading" : "idle"}
              loadingLabel="Opening Meta…"
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              {status.tokenStored ? "Reconnect Instagram" : "Connect Instagram"}
            </LiquidButton>
          )}
          {canManage && status?.tokenStored && (
            <LiquidButton
              type="button"
              variant="soft"
              onClick={() => void test()}
              requestState={testing ? "loading" : "idle"}
              loadingLabel="Testing…"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Test connection
            </LiquidButton>
          )}
          <LiquidButton
            type="button"
            variant="ghost"
            onClick={() => void load()}
            requestState={loading ? "loading" : "idle"}
            loadingLabel="Loading…"
            aria-label="Refresh Instagram connection"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </LiquidButton>
        </div>
      </div>

      <SidebarRequestBanner
        state={error ? "error" : "idle"}
        message={error}
        title="Instagram connection"
      />

      {status && !status.ready && (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
          {status.missing.length > 0 &&
            `Missing in Settings → Environment: ${status.missing.join(", ")}. `}
          {status.problems.join(" ")}
        </p>
      )}

      {status?.restartRequired && (
        <p className="mt-3 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-100">
          A new token is saved. Restart the backend so publishing uses it.
        </p>
      )}

      {status && (
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Row label="Account">
            {c?.username
              ? `@${c.username}`
              : status.configuredUsername
                ? `@${status.configuredUsername} (configured)`
                : "—"}
            <span className="block font-mono text-xs text-neutral-500 dark:text-white/50">
              {c?.accountId || status.configuredAccountId || "—"}
            </span>
          </Row>
          <Row label="Token type">{c?.tokenType || "—"}</Row>
          <Row label="Token expires">
            {c?.neverExpires ? "Never" : c?.expiresAt ? when(c.expiresAt) : "—"}
          </Row>
          <Row label="Data access expires">
            {c?.dataAccessExpiresAt ? when(c.dataAccessExpiresAt) : "—"}
          </Row>
          <Row label="Last successful API connection">
            {when(c?.lastSuccessAt || null)}
          </Row>
          <Row label="Last checked">
            {when(c?.lastCheckedAt || null)}
            {status.currentTokenFingerprint && (
              <span className="block font-mono text-xs text-neutral-500 dark:text-white/50">
                token …{status.currentTokenFingerprint}
              </span>
            )}
          </Row>
          <div className="sm:col-span-2 lg:col-span-3">
            <dt className="text-xs text-neutral-500 dark:text-white/50">
              Granted permissions
            </dt>
            <dd className="mt-1 flex flex-wrap gap-1">
              {c?.scopes.length ? (
                c.scopes.map((scope) => (
                  <LiquidBadge
                    key={scope}
                    className="bg-neutral-100 font-mono text-xs text-neutral-700 dark:bg-white/10 dark:text-white/70"
                  >
                    {scope}
                  </LiquidBadge>
                ))
              ) : (
                <span className="text-sm">—</span>
              )}
            </dd>
            {c && c.scopes.length > 0 && missingScopes.length > 0 && (
              <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">
                Missing for publishing: {missingScopes.join(", ")}
              </p>
            )}
          </div>
        </dl>
      )}

      {c?.lastCheckOk === false && c.lastError && (
        <p className="mt-3 text-sm text-rose-700 dark:text-rose-300">
          Last check failed: {c.lastError}
        </p>
      )}
      {c?.lastAttemptError && (
        <p className="mt-2 text-xs text-neutral-500 dark:text-white/50">
          Last connect attempt ({when(c.lastAttemptAt)}) failed:{" "}
          {c.lastAttemptError}
        </p>
      )}
    </LiquidPanel>
  );
}
