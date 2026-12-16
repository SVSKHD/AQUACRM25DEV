import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AtSign, Link2, RefreshCw, RotateCw, ShieldCheck } from "lucide-react";
import {
  LiquidBadge,
  LiquidButton,
  LiquidCheckbox,
  LiquidPanel,
  SidebarRequestBanner,
} from "../../ui/liquid";
import { useToast } from "../../Toast";
import { useAuth } from "../../../contexts/AuthContext";
import { resolveStaffPermission } from "../../../utils/permissions";
import { metaConnectionService } from "../../../services/metaConnectionService";
import { contentAutomationService } from "../../../services/contentAutomationService";
import { setThreadsCrossPostCache } from "../../../hooks/useThreadsCrossPost";
import {
  CONNECTION_LABELS,
  THREADS_REQUIRED_SCOPES,
  callbackMessage,
  connectionState,
  type ConnectionState,
  type MetaStatus,
} from "../../../utils/metaConnection";

// Threads connection under the Instagram one on Social Posts: the account
// the stored THREADS_ACCESS_TOKEN belongs to (the server checks it by itself
// after a deploy; no new login needed), token expiry and automatic renewal,
// and the "publish to Threads too" switch (Blog Automation setting
// social.threads.crossPost). With settings.manage: Test connection, Renew
// token now, Connect / Reconnect Threads. No token is ever shown.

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

const RENEW_REASONS: Record<string, string> = {
  not_due: "The token isn't close to expiry yet.",
  no_token: "No Threads token is stored.",
  disabled: "Threads is switched off on the server (THREADS_ENABLED).",
  deauthorized: "The Threads account removed the app. Reconnect Threads.",
  expired: "The token has expired. Reconnect Threads.",
  locked: "A renewal is already running. Try again in a few minutes.",
  refresh_failed: "Threads refused the renewal; the current token was kept.",
  verify_failed:
    "The renewed token failed its checks; the current token was kept.",
  store_failed:
    "The renewed token couldn't be saved; the current one was kept.",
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

const daysLeft = (iso: string | null) => {
  if (!iso) return null;
  return Math.floor((new Date(iso).getTime() - Date.now()) / 86400000);
};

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

export default function ThreadsConnectionPanel() {
  const { user } = useAuth();
  const canManage = resolveStaffPermission(user, "settings.manage") !== false;
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [status, setStatus] = useState<MetaStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"test" | "renew" | "connect" | null>(null);
  // null: unknown (older server or no settings.read on Blog Automation).
  const [crossPost, setCrossPost] = useState<boolean | null>(null);
  const [savingCrossPost, setSavingCrossPost] = useState(false);
  const handledReturn = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [result, settings] = await Promise.all([
      metaConnectionService.status("threads"),
      contentAutomationService.get(),
    ]);
    setLoading(false);
    if (result.status === 403) {
      setHidden(true);
      return;
    }
    if (result.error || !result.data) {
      setError(
        result.status === 404 || result.code === "UNSUPPORTED_PLATFORM"
          ? "Threads isn't available on the server yet."
          : result.error || "Couldn't load the Threads connection.",
      );
      return;
    }
    setError(null);
    setStatus(result.data);
    const threads = settings.data?.settings.social?.threads;
    const value = threads ? threads.crossPost === true : null;
    setCrossPost(value);
    setThreadsCrossPostCache(value);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Coming back from Connect Threads (?meta=…&platform=threads).
  useEffect(() => {
    const meta = searchParams.get("meta");
    if (searchParams.get("platform") !== "threads") return;
    if (!meta || handledReturn.current) return;
    handledReturn.current = true;
    if (meta === "connected")
      showToast(
        "Threads connected. The new token was checked and saved.",
        "success",
      );
    else
      showToast(
        callbackMessage(searchParams.get("reason"), "threads"),
        "error",
      );
    const next = new URLSearchParams(searchParams);
    next.delete("meta");
    next.delete("reason");
    next.delete("platform");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, showToast]);

  const connect = async () => {
    setBusy("connect");
    const result = await metaConnectionService.authorizeUrl(
      window.location.origin,
      "threads",
    );
    if (result.error || !result.data) {
      setBusy(null);
      const missing = result.details?.missing;
      showToast(
        Array.isArray(missing) && missing.length
          ? `Set ${missing.join(", ")} in Settings → Environment.`
          : result.status === 403
            ? "You need the settings.manage permission to connect Threads."
            : result.error || "Couldn't start Connect Threads.",
        "error",
      );
      return;
    }
    window.location.assign(result.data);
  };

  const test = async () => {
    setBusy("test");
    const result = await metaConnectionService.test("threads");
    setBusy(null);
    if (result.error || !result.data) {
      showToast(
        result.code === "NOT_CONNECTED"
          ? "No Threads token is stored yet (THREADS_ACCESS_TOKEN)."
          : result.error || "The test couldn't run.",
        "error",
      );
      return;
    }
    setStatus(result.data);
    const c = result.data.connection;
    showToast(
      c?.lastCheckOk
        ? `Threads connection works${c.username ? ` (@${c.username})` : ""}.`
        : `Threads connection failed: ${c?.lastError || "unknown reason"}`,
      c?.lastCheckOk ? "success" : "error",
    );
  };

  const renew = async () => {
    setBusy("renew");
    const result = await metaConnectionService.renew();
    setBusy(null);
    if (result.error || !result.data) {
      showToast(result.error || "The renewal couldn't run.", "error");
      return;
    }
    setStatus(result.data.status);
    showToast(
      result.data.renewed
        ? "Threads token renewed and saved."
        : RENEW_REASONS[result.data.reason || ""] ||
            "The token wasn't renewed; the current one was kept.",
      result.data.renewed ? "success" : "error",
    );
  };

  const saveCrossPost = async (enabled: boolean) => {
    setSavingCrossPost(true);
    const result = await contentAutomationService.patchSettings({
      social: { threads: { crossPost: enabled } },
    });
    setSavingCrossPost(false);
    if (result.error || !result.data) {
      showToast(
        result.status === 403
          ? "You need the settings.manage permission to change this."
          : result.error || "Couldn't save the Threads setting.",
        "error",
      );
      return;
    }
    const saved = result.data.settings.social?.threads?.crossPost === true;
    setCrossPost(saved);
    setThreadsCrossPostCache(saved);
    showToast(
      enabled
        ? "Published Instagram posts will also go to Threads."
        : "Published Instagram posts will no longer go to Threads.",
      "success",
    );
  };

  if (hidden) return null;

  const state = status ? connectionState(status) : null;
  const c = status?.connection;
  const missingScopes = c?.scopes.length
    ? THREADS_REQUIRED_SCOPES.filter((scope) => !c.scopes.includes(scope))
    : [];
  const left = daysLeft(c?.expiresAt || null);
  const canConnect = Boolean(status?.ready);

  return (
    <LiquidPanel className="mb-6 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <AtSign className="h-5 w-5 shrink-0" aria-hidden="true" />
          <h2 className="text-base font-semibold text-neutral-900 dark:text-white">
            Threads connection
          </h2>
          {state && (
            <LiquidBadge className={STATE_CLASSES[state]}>
              {CONNECTION_LABELS[state]}
            </LiquidBadge>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {canManage && status?.tokenStored && (
            <LiquidButton
              type="button"
              variant="soft"
              onClick={() => void test()}
              disabled={busy !== null}
              requestState={busy === "test" ? "loading" : "idle"}
              loadingLabel="Testing…"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Test connection
            </LiquidButton>
          )}
          {canManage && status?.tokenStored && c?.lastCheckOk && (
            <LiquidButton
              type="button"
              variant="soft"
              onClick={() => void renew()}
              disabled={busy !== null}
              requestState={busy === "renew" ? "loading" : "idle"}
              loadingLabel="Renewing…"
            >
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              Renew token now
            </LiquidButton>
          )}
          {canManage && status && (
            <LiquidButton
              type="button"
              variant={state === "connected" ? "ghost" : "primary"}
              onClick={() => void connect()}
              disabled={!canConnect || busy !== null}
              title={
                canConnect
                  ? undefined
                  : "Set THREADS_APP_ID, THREADS_APP_SECRET and THREADS_REDIRECT_URI first"
              }
              requestState={busy === "connect" ? "loading" : "idle"}
              loadingLabel="Opening Threads…"
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              {status.tokenStored ? "Reconnect Threads" : "Connect Threads"}
            </LiquidButton>
          )}
          <LiquidButton
            type="button"
            variant="ghost"
            onClick={() => void load()}
            requestState={loading ? "loading" : "idle"}
            loadingLabel="Loading…"
            aria-label="Refresh Threads connection"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </LiquidButton>
        </div>
      </div>

      <SidebarRequestBanner
        state={error ? "error" : "idle"}
        message={error}
        title="Threads connection"
      />

      {status && (status.missing.length > 0 || status.problems.length > 0) && (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
          {status.missing.length > 0 &&
            `Missing in Settings → Environment: ${status.missing.join(", ")}. `}
          {status.problems.join(" ")}
          {status.tokenStored &&
            " Publishing still works with the stored token; Connect / Reconnect needs these."}
        </p>
      )}

      {state === "unchecked" && status?.tokenStored && (
        <p className="mt-3 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-100">
          The stored token hasn't been checked yet. The server checks it within
          a minute;{" "}
          {canManage
            ? "or use Test connection now."
            : "refresh to see the result."}
        </p>
      )}

      {c?.deauthorizedAt && (
        <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-100">
          Meta reported on {when(c.deauthorizedAt)} that the Threads account
          removed the Aquakart app. Nothing goes to Threads until someone
          reconnects it.
        </p>
      )}

      {crossPost !== null && (
        <div className="mt-4 rounded-xl border border-neutral-200 p-3 dark:border-white/10">
          <LiquidCheckbox
            checked={crossPost}
            disabled={!canManage || savingCrossPost}
            onChange={(event) => void saveCrossPost(event.target.checked)}
            label={
              <span>
                <strong>Also publish to Threads</strong> every picture post and
                Reel published to Instagram, with the same caption
              </span>
            }
          />
          <p className="mt-1 pl-7 text-xs text-neutral-500 dark:text-white/50">
            Captions over 500 characters lose their hashtags first, then are
            shortened. Each post can override this before publishing. Posts
            already published aren't sent.
            {crossPost &&
              state !== "connected" &&
              " Threads isn't connected and checked yet, so posts will wait as failed until it is."}
          </p>
        </div>
      )}

      {status && (
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Row label="Account">
            {c?.username ? `@${c.username}` : "—"}
            <span className="block font-mono text-xs text-neutral-500 dark:text-white/50">
              {c?.accountId || status.configuredAccountId || "—"}
            </span>
          </Row>
          <Row label="Token expires">
            {c?.expiresAt ? when(c.expiresAt) : "Not known yet"}
            {left !== null && (
              <span
                className={`block text-xs ${
                  left < 7
                    ? "text-rose-700 dark:text-rose-300"
                    : "text-neutral-500 dark:text-white/50"
                }`}
              >
                {left < 0 ? "expired" : `${left} days left`}
                {status.renewBeforeDays
                  ? ` · renewed automatically ${status.renewBeforeDays} days before`
                  : ""}
              </span>
            )}
          </Row>
          <Row label="Last renewed">{when(c?.lastRefreshedAt || null)}</Row>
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
          <Row label="Permissions">
            {c?.scopes.length ? c.scopes.join(", ") : "—"}
            {missingScopes.length > 0 && (
              <span className="block text-xs text-rose-700 dark:text-rose-300">
                Missing for publishing: {missingScopes.join(", ")}
              </span>
            )}
          </Row>
        </dl>
      )}

      {c?.lastCheckOk === false && c.lastError && !c.deauthorizedAt && (
        <p className="mt-3 text-sm text-rose-700 dark:text-rose-300">
          Last check failed: {c.lastError}
        </p>
      )}
      {c?.lastRefreshError && (
        <p className="mt-2 text-xs text-rose-700 dark:text-rose-300">
          Last renewal attempt ({when(c.lastRefreshAttemptAt)}) failed; the
          current token was kept: {c.lastRefreshError}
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
