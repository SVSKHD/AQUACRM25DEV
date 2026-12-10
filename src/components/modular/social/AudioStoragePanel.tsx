import { useCallback, useEffect, useState } from "react";
import { HardDrive } from "lucide-react";
import { LiquidBadge, LiquidButton, LiquidPanel } from "../../ui/liquid";
import { useToast } from "../../Toast";
import JobConfirmDialog from "../jobs/JobConfirmDialog";
import { socialPostsService } from "../../../services/socialPostsService";
import { REEL_ERRORS } from "../../../utils/socialReels";
import {
  PROVIDER_LABELS,
  type AudioHealth,
  type AudioMaintenanceReport,
} from "../../../utils/socialV2";

// Audio storage (Audio Library drawer, social.manage): each provider's
// health in the server's order, how many tracks have a permanent Aureon
// copy, and two maintenance actions. Both always run as a dry run first
// and show the report; the real run needs a confirm.
// - Copy to Aureon: Cloudinary-only tracks get a SHA-256-checked Aureon copy
//   (nothing deleted).
// - Release Cloudinary copies: deletes the Cloudinary copy of tracks whose
//   Aureon copy was verified and that no unpublished Reel needs.

type Action = "migrate" | "release-cloudinary";
const ACTION_LABELS: Record<Action, string> = {
  migrate: "Copy to Aureon",
  "release-cloudinary": "Release Cloudinary copies",
};

export default function AudioStoragePanel({
  onChanged,
}: {
  onChanged: () => void;
}) {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [health, setHealth] = useState<AudioHealth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [report, setReport] = useState<{
    action: Action;
    report: AudioMaintenanceReport;
  } | null>(null);
  const [confirm, setConfirm] = useState<Action | null>(null);

  const load = useCallback(async () => {
    setBusy("health");
    const result = await socialPostsService.audioHealth();
    setBusy(null);
    if (result.error || !result.data) {
      setError(
        result.status === 404
          ? "Audio storage health isn't available on the server yet."
          : result.error || "Couldn't check audio storage.",
      );
      return;
    }
    setError(null);
    setHealth(result.data);
  }, []);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  const run = async (action: Action, dryRun: boolean) => {
    setConfirm(null);
    setBusy(action);
    const result = await socialPostsService.audioMaintenance(action, dryRun);
    setBusy(null);
    if (result.error || !result.data) {
      showToast(
        (result.code && REEL_ERRORS[result.code]) ||
          result.error ||
          "That didn't work.",
        "error",
      );
      return;
    }
    setReport({ action, report: result.data });
    if (!dryRun) {
      showToast(`${ACTION_LABELS[action]}: done.`, "success");
      void load();
      onChanged();
    }
  };

  const aureonOk = health?.providers.some(
    (p) => p.provider === "aureon" && p.ok,
  );

  return (
    <LiquidPanel className="mb-4 space-y-3 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <HardDrive className="h-4 w-4 text-sky-300" aria-hidden="true" />
        <p className="flex-1 text-sm font-semibold text-white">Audio storage</p>
        <LiquidButton
          type="button"
          variant="ghost"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Hide" : "Show"}
        </LiquidButton>
      </div>
      {open && (
        <>
          {error && <p className="text-sm text-rose-300">{error}</p>}
          {busy === "health" && !health && (
            <p className="text-sm text-white/60">Checking…</p>
          )}
          {health && (
            <>
              <ul className="space-y-1 text-sm">
                {health.providers.map((p) => (
                  <li
                    key={p.provider}
                    className="flex flex-wrap items-center gap-2 text-white/80"
                  >
                    <LiquidBadge
                      className={
                        p.ok
                          ? "bg-emerald-500/20 text-emerald-200"
                          : "bg-rose-500/20 text-rose-200"
                      }
                    >
                      {p.ok ? "OK" : "Unavailable"}
                    </LiquidBadge>
                    <span>{PROVIDER_LABELS[p.provider] || p.provider}</span>
                    {p.reason && (
                      <span className="text-xs text-white/50">{p.reason}</span>
                    )}
                  </li>
                ))}
              </ul>
              <p className="text-xs text-white/60">
                {health.library.total} tracks · {health.library.onAureon} with a
                permanent Aureon copy · {health.library.cloudinaryOnly} on
                Cloudinary only · {health.library.cloudinaryCopiesReleased}{" "}
                Cloudinary copies released. Order used:{" "}
                {health.order.join(" → ") || "default"}.
              </p>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(ACTION_LABELS) as Action[]).map((action) => (
                  <LiquidButton
                    key={action}
                    type="button"
                    variant="soft"
                    disabled={!aureonOk || busy !== null}
                    requestState={busy === action ? "loading" : "idle"}
                    loadingLabel="Checking…"
                    onClick={() => void run(action, true)}
                  >
                    {ACTION_LABELS[action]} (dry run)
                  </LiquidButton>
                ))}
                <LiquidButton
                  type="button"
                  variant="ghost"
                  disabled={busy !== null}
                  onClick={() => void load()}
                >
                  Check again
                </LiquidButton>
              </div>
              {!aureonOk && (
                <p className="text-xs text-amber-200">
                  Aureon isn't available, so tracks stay on Cloudinary and
                  nothing can be copied or released.
                </p>
              )}
            </>
          )}
          {report && (
            <div className="space-y-1 rounded-lg bg-white/5 p-2 text-xs text-white/70">
              <p className="font-semibold text-white">
                {ACTION_LABELS[report.action]}
                {report.report.dryRun ? " · dry run, nothing changed" : ""}
              </p>
              <p>
                Checked {report.report.checked}.{" "}
                {report.action === "migrate"
                  ? report.report.dryRun
                    ? `Would copy ${report.report.would.length}.`
                    : `Copied ${report.report.copied}.`
                  : report.report.dryRun
                    ? `Would release ${report.report.released}.`
                    : `Released ${report.report.released}.`}
              </p>
              {report.report.would.length > 0 && (
                <p className="break-words">{report.report.would.join(", ")}</p>
              )}
              {report.report.problems.length > 0 && (
                <ul className="list-disc pl-4 text-amber-200">
                  {report.report.problems.map((p) => (
                    <li key={p} className="break-words">
                      {p}
                    </li>
                  ))}
                </ul>
              )}
              {report.report.dryRun &&
                (report.action === "migrate"
                  ? report.report.would.length > 0
                  : report.report.released > 0) && (
                  <LiquidButton
                    type="button"
                    variant={
                      report.action === "release-cloudinary"
                        ? "danger"
                        : "primary"
                    }
                    onClick={() => setConfirm(report.action)}
                  >
                    {ACTION_LABELS[report.action]} now
                  </LiquidButton>
                )}
            </div>
          )}
        </>
      )}
      <JobConfirmDialog
        open={confirm !== null}
        title={confirm ? `${ACTION_LABELS[confirm]}?` : ""}
        message={
          confirm === "release-cloudinary"
            ? "Deletes the Cloudinary copy of each track listed in the dry run. Their Aureon copies were checked by SHA-256 and stay; tracks still needed by an unpublished Reel are kept."
            : "Copies each Cloudinary-only track to Aureon and checks it by SHA-256. Nothing is deleted."
        }
        confirmLabel={confirm ? ACTION_LABELS[confirm] : "OK"}
        tone={confirm === "release-cloudinary" ? "danger" : "warning"}
        onConfirm={() => confirm && void run(confirm, false)}
        onCancel={() => setConfirm(null)}
      />
    </LiquidPanel>
  );
}
