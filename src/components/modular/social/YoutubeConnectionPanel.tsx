import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Link2,
  RefreshCw,
  ShieldCheck,
  SquarePlay,
  Unlink,
} from "lucide-react";
import {
  LiquidBadge,
  LiquidButton,
  LiquidPanel,
  SidebarRequestBanner,
} from "../../ui/liquid";
import { useToast } from "../../Toast";
import { useAuth } from "../../../contexts/AuthContext";
import { resolveStaffPermission } from "../../../utils/permissions";
import { youtubeConnectionService } from "../../../services/youtubeConnectionService";
import {
  YOUTUBE_HEALTH_LABELS,
  type YoutubeHealth,
  type YoutubeStatus,
} from "../../../utils/youtube";
import JobConfirmDialog from "../jobs/JobConfirmDialog";

// YouTube connection beside Instagram and Threads on Social Posts: the
// channel (name, picture), connection health and, with settings.manage,
// Connect / Reconnect, Test and Disconnect. The refresh token stays on the
// server (encrypted); the CRM only opens Google's consent page.

const HEALTH_CLASSES: Record<YoutubeHealth, string> = {
  connected: "bg-emerald-500/20 text-emerald-700 dark:text-emerald-200",
  unchecked: "bg-sky-500/20 text-sky-700 dark:text-sky-200",
  needs_reconnect: "bg-amber-500/20 text-amber-700 dark:text-amber-200",
  error: "bg-rose-500/20 text-rose-700 dark:text-rose-200",
  not_connected: "bg-neutral-500/15 text-neutral-600 dark:text-white/60",
  not_configured: "bg-neutral-500/15 text-neutral-600 dark:text-white/60",
};

const CALLBACK_MESSAGES: Record<string, string> = {
  denied: "YouTube wasn't connected: access was declined on Google's page.",
  missing_permissions:
    "YouTube wasn't connected: allow both upload and view access on Google's page.",
  wrong_account:
    "That channel isn't the one set in YOUTUBE_CHANNEL_ID; nothing was saved.",
  exchange_failed:
    "Google didn't return a usable token. Try Connect YouTube again.",
  expired_state: "The Connect link expired. Start Connect YouTube again.",
  replayed_state: "That Connect link was already used. Start it again.",
  not_configured:
    "Set YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET and YOUTUBE_REDIRECT_URI first.",
  store_failed: "The token couldn't be saved. Try again.",
  invalid_state: "That Connect link isn't valid. Start Connect YouTube again.",
  authorization_failed:
    "Google refused the request. Try Connect YouTube again.",
  missing_code: "Google sent no authorization code. Try Connect YouTube again.",
  check_failed: "The YouTube channel couldn't be read. Try again.",
};

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      })
    : "—";

export default function YoutubeConnectionPanel() {
  const { user } = useAuth();
  const canManage = resolveStaffPermission(user, "settings.manage") !== false;
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [status, setStatus] = useState<YoutubeStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"connect" | "test" | "disconnect" | null>(
    null,
  );
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const handledReturn = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await youtubeConnectionService.status();
    setLoading(false);
    if (result.status === 403) {
      setHidden(true);
      return;
    }
    if (result.error || !result.data) {
      setError(
        result.status === 404
          ? "YouTube isn't available on the server yet."
          : result.error || "Couldn't load the YouTube connection.",
      );
      return;
    }
    setError(null);
    setStatus(result.data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Coming back from Google (?meta=…&platform=youtube).
  useEffect(() => {
    const meta = searchParams.get("meta");
    if (searchParams.get("platform") !== "youtube") return;
    if (!meta || handledReturn.current) return;
    handledReturn.current = true;
    if (meta === "connected")
      showToast("YouTube connected. The channel was checked.", "success");
    else
      showToast(
        CALLBACK_MESSAGES[searchParams.get("reason") || ""] ||
          "YouTube wasn't connected. Try again.",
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
    const result = await youtubeConnectionService.authorizeUrl(
      window.location.origin,
    );
    if (result.error || !result.data) {
      setBusy(null);
      const missing = result.details?.missing;
      showToast(
        Array.isArray(missing) && missing.length
          ? `Set ${missing.join(", ")} in Settings → Environment.`
          : result.status === 403
            ? "You need the settings.manage permission to connect YouTube."
            : result.error || "Couldn't start Connect YouTube.",
        "error",
      );
      return;
    }
    window.location.assign(result.data);
  };

  const test = async () => {
    setBusy("test");
    const result = await youtubeConnectionService.test();
    setBusy(null);
    if (result.error || !result.data) {
      showToast(result.error || "The test couldn't run.", "error");
      return;
    }
    setStatus(result.data);
    const ok = result.data.health === "connected";
    showToast(
      ok
        ? `YouTube connection works${result.data.channel?.title ? ` (${result.data.channel.title})` : ""}.`
        : `YouTube connection failed: ${result.data.channel?.lastError || YOUTUBE_HEALTH_LABELS[result.data.health]}`,
      ok ? "success" : "error",
    );
  };

  const disconnect = async () => {
    setConfirmDisconnect(false);
    setBusy("disconnect");
    const result = await youtubeConnectionService.disconnect();
    setBusy(null);
    if (result.error || !result.data) {
      showToast(result.error || "Couldn't disconnect YouTube.", "error");
      return;
    }
    setStatus(result.data);
    showToast("YouTube disconnected. Nothing more is uploaded.", "success");
  };

  if (hidden) return null;
  const channel = status?.channel;
  const health = status?.health || null;
  const connected = Boolean(status?.tokenStored);

  return (
    <LiquidPanel className="mb-6 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <SquarePlay className="h-5 w-5 shrink-0" aria-hidden="true" />
          <h2 className="text-base font-semibold text-neutral-900 dark:text-white">
            YouTube connection
          </h2>
          {health && (
            <LiquidBadge className={HEALTH_CLASSES[health]}>
              {YOUTUBE_HEALTH_LABELS[health]}
            </LiquidBadge>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {canManage && connected && (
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
          {canManage && status && (
            <LiquidButton
              type="button"
              variant={health === "connected" ? "ghost" : "primary"}
              onClick={() => void connect()}
              disabled={!status.ready || busy !== null}
              title={
                status.ready
                  ? undefined
                  : "Set YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET and YOUTUBE_REDIRECT_URI first"
              }
              requestState={busy === "connect" ? "loading" : "idle"}
              loadingLabel="Opening Google…"
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              {connected ? "Reconnect YouTube" : "Connect YouTube"}
            </LiquidButton>
          )}
          {canManage && connected && (
            <LiquidButton
              type="button"
              variant="ghost"
              onClick={() => setConfirmDisconnect(true)}
              disabled={busy !== null}
              requestState={busy === "disconnect" ? "loading" : "idle"}
              loadingLabel="Disconnecting…"
            >
              <Unlink className="h-4 w-4" aria-hidden="true" />
              Disconnect
            </LiquidButton>
          )}
          <LiquidButton
            type="button"
            variant="ghost"
            onClick={() => void load()}
            requestState={loading ? "loading" : "idle"}
            loadingLabel="Loading…"
            aria-label="Refresh YouTube connection"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </LiquidButton>
        </div>
      </div>

      {error && (
        <div className="mt-3">
          <SidebarRequestBanner state="error" message={error} />
        </div>
      )}

      {status && !status.ready && (
        <p className="mt-3 text-sm text-neutral-600 dark:text-white/60">
          {status.missing.length
            ? `Set ${status.missing.join(", ")} in Settings → Environment and restart the backend.`
            : status.problems.join(" ")}
        </p>
      )}

      {status && (
        <div className="mt-4 flex items-center gap-3">
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full bg-neutral-200 dark:bg-white/10">
            {channel?.pictureUrl && connected && (
              <img
                src={channel.pictureUrl}
                alt=""
                className="h-full w-full object-cover"
                referrerPolicy="no-referrer"
              />
            )}
          </div>
          <dl className="grid min-w-0 flex-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
            <div className="min-w-0">
              <dt className="text-xs text-neutral-500 dark:text-white/50">
                Channel
              </dt>
              <dd className="truncate text-neutral-900 dark:text-white">
                {connected && channel?.title ? channel.title : "—"}
                {connected && channel?.handle && (
                  <span className="ml-1 text-neutral-500 dark:text-white/50">
                    {channel.handle}
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500 dark:text-white/50">
                Connected
              </dt>
              <dd className="text-neutral-900 dark:text-white">
                {connected ? when(channel?.connectedAt || null) : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500 dark:text-white/50">
                Last check
              </dt>
              <dd className="text-neutral-900 dark:text-white">
                {when(channel?.lastCheckedAt || null)}
              </dd>
            </div>
          </dl>
        </div>
      )}

      {health === "needs_reconnect" && (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
          Google no longer accepts the stored access (revoked, or expired: on a
          "Testing" consent screen access lasts 7 days). Uploads wait until
          someone clicks Reconnect YouTube.
        </p>
      )}
      {channel?.lastError && health === "error" && (
        <p className="mt-3 text-sm text-rose-600 dark:text-rose-200">
          {channel.lastError}
        </p>
      )}

      <JobConfirmDialog
        open={confirmDisconnect}
        title="Disconnect YouTube?"
        message="The access is revoked at Google and removed from the server. Waiting YouTube uploads fail until it is connected again; Instagram and Threads are not affected."
        confirmLabel="Disconnect"
        tone="warning"
        onConfirm={() => void disconnect()}
        onCancel={() => setConfirmDisconnect(false)}
      />
    </LiquidPanel>
  );
}
