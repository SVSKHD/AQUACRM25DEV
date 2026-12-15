import { useEffect, useState } from "react";
import { AlertTriangle, Check, Pencil, Sparkles } from "lucide-react";
import SidebarDialog from "../../ui/SidebarDialog";
import {
  LiquidButton,
  LiquidCheckbox,
  LiquidDropdown,
  LiquidTextarea,
  SidebarRequestBanner,
} from "../../ui/liquid";
import {
  seoMappingService,
  type SeoRecord,
} from "../../../services/seoMappingService";
import {
  claudeFillErrorText,
  filledText,
  normalizeClaudeFill,
  type ClaudeFillItem,
  type ClaudeFillMode,
  type ClaudeFillResult,
  type ClaudeFillTarget,
} from "../../../utils/seoClaudeFill";

/*
 * Asks before Claude fills SEO for incomplete / needs-SEO pages, then shows
 * what Claude wrote. One page opens straight in the SEO editor; several pages
 * get a review list where staff tick what to approve and save.
 */

const MODE_OPTIONS = [
  { value: "missing", label: "Only fill what's missing (keep current text)" },
  { value: "all", label: "Rewrite title, description and keywords too" },
];

export default function ClaudeFillDialog({
  open,
  targets,
  onClose,
  onOpenInEditor,
  onSave,
}: {
  open: boolean;
  targets: ClaudeFillTarget[];
  onClose: () => void;
  /** Without it (screens with no SEO editor) one page also gets the review list. */
  onOpenInEditor?: (item: ClaudeFillItem) => void;
  onSave: (records: SeoRecord[]) => Promise<{
    saved: number;
    failed: Array<{ pageKey: string; error: string }>;
  }>;
}) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<ClaudeFillMode>("missing");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ClaudeFillResult | null>(null);
  const [approved, setApproved] = useState<Set<string>>(new Set());
  const [saveFailures, setSaveFailures] = useState<
    Array<{ pageKey: string; error: string }>
  >([]);

  useEffect(() => {
    if (!open) return;
    setPicked(new Set(targets.map((target) => target.pageKey)));
    setMode("missing");
    setNote("");
    setBusy(false);
    setError(null);
    setResult(null);
    setApproved(new Set());
    setSaveFailures([]);
  }, [open, targets]);

  const chosen = targets.filter((target) => picked.has(target.pageKey));
  // Pages that already have some SEO (incomplete, or complete when asked
  // from the editor) get the keep / rewrite choice.
  const hasExisting = chosen.some((target) => target.status !== "NEEDS SEO");
  const single = targets.length === 1;

  const toggle = (
    setter: typeof setPicked,
    pageKey: string,
    checked: boolean,
  ) =>
    setter((current) => {
      const next = new Set(current);
      if (checked) next.add(pageKey);
      else next.delete(pageKey);
      return next;
    });

  const ask = async () => {
    if (!chosen.length) return;
    setBusy(true);
    setError(null);
    const response = await seoMappingService.claudeFill({
      pageKeys: chosen.map((target) => target.pageKey),
      mode: hasExisting ? mode : "missing",
      ...(note.trim() && { note: note.trim() }),
    });
    setBusy(false);

    if (response.error) {
      setError(claudeFillErrorText(response));
      return;
    }
    const filled = normalizeClaudeFill(response.data);
    if (!filled.items.length) {
      setError(
        filled.failed
          .map((item) => `${item.pageKey}: ${item.error}`)
          .join(" • ") || "Claude returned no suggestions. Try again.",
      );
      return;
    }
    if (onOpenInEditor && single && filled.items.length === 1) {
      onOpenInEditor(filled.items[0]);
      return;
    }
    setResult(filled);
    setApproved(new Set(filled.items.map((item) => item.pageKey)));
  };

  const saveApproved = async () => {
    if (!result) return;
    const records = result.items
      .filter((item) => approved.has(item.pageKey))
      .map((item) => item.seo);
    if (!records.length) return;
    setBusy(true);
    const outcome = await onSave(records);
    setBusy(false);
    setSaveFailures(outcome.failed);
    const failedKeys = new Set(outcome.failed.map((item) => item.pageKey));
    // Keep only what still needs attention in the list.
    setResult({
      ...result,
      items: result.items.filter(
        (item) => !approved.has(item.pageKey) || failedKeys.has(item.pageKey),
      ),
    });
    setApproved(failedKeys);
    if (
      !outcome.failed.length &&
      result.items.every((item) => approved.has(item.pageKey))
    ) {
      onClose();
    }
  };

  const footer = result ? (
    <>
      <LiquidButton
        type="button"
        variant="soft"
        onClick={onClose}
        disabled={busy}
      >
        Close
      </LiquidButton>
      <LiquidButton
        type="button"
        variant="primary"
        onClick={() => void saveApproved()}
        disabled={busy || approved.size === 0}
      >
        <Check />
        {busy ? "Saving…" : `Approve & save selected (${approved.size})`}
      </LiquidButton>
    </>
  ) : (
    <>
      <LiquidButton
        type="button"
        variant="soft"
        onClick={onClose}
        disabled={busy}
      >
        Cancel
      </LiquidButton>
      <LiquidButton
        type="button"
        variant="primary"
        autoFocus
        onClick={() => void ask()}
        disabled={busy || chosen.length === 0}
      >
        <Sparkles />
        {busy
          ? "Claude is writing…"
          : `Yes, fill ${chosen.length} page${chosen.length === 1 ? "" : "s"} with Claude`}
      </LiquidButton>
    </>
  );

  return (
    <SidebarDialog
      open={open}
      onClose={onClose}
      busy={busy}
      size={result ? "lg" : "md"}
      widthStorageKey="aquacrm:seo-claude-fill-width"
      title={result ? "Review Claude's SEO" : "Fill SEO with Claude?"}
      description={
        result
          ? "Nothing is saved yet. Untick anything you don't want, open a page to edit it, then approve."
          : "Claude writes the title, description, keywords and social text from the page's own content. You review everything before it is saved."
      }
      footer={footer}
    >
      <SidebarRequestBanner
        state={error ? "error" : "idle"}
        message={error}
        title="Claude couldn't fill these pages"
        onDismiss={() => setError(null)}
      />

      {!result && (
        <div className="space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-bold text-white/60">
              {single
                ? "Page"
                : `Pages (${chosen.length} of ${targets.length} ticked)`}
            </p>
            {targets.map((target) => (
              <div
                key={target.pageKey}
                className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-2"
              >
                {single ? (
                  <span className="text-sm font-bold text-white">
                    {target.label}
                  </span>
                ) : (
                  <LiquidCheckbox
                    label={target.label}
                    checked={picked.has(target.pageKey)}
                    disabled={busy}
                    onChange={(event) =>
                      toggle(setPicked, target.pageKey, event.target.checked)
                    }
                  />
                )}
                <span
                  className={`commerce-status ${
                    target.status === "COMPLETE"
                      ? "commerce-status-active"
                      : target.status === "INCOMPLETE"
                        ? "commerce-status-pending"
                        : "commerce-status-rejected"
                  }`}
                >
                  {target.status}
                </span>
              </div>
            ))}
          </div>

          {hasExisting && (
            <LiquidDropdown
              label="For pages that already have some SEO"
              value={mode}
              options={MODE_OPTIONS}
              onChange={(value) => setMode(value as ClaudeFillMode)}
            />
          )}

          <LiquidTextarea
            label="Note for Claude (optional)"
            rows={3}
            maxLength={300}
            value={note}
            disabled={busy}
            onChange={(event) => setNote(event.target.value)}
            placeholder="e.g. focus on apartments and borewell water in Hyderabad"
          />

          <p className="text-[11px] leading-5 text-white/45">
            Uses the Claude key and model from Blog Automation settings (one
            Claude request, about half a minute). Canonical URL, robots, share
            image and schema come from the page data; a hand-set canonical,
            robots or image is never replaced.
          </p>
        </div>
      )}

      {result && (
        <div className="space-y-3">
          {saveFailures.length > 0 && (
            <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-100">
              {saveFailures.map((item) => (
                <div key={item.pageKey}>
                  <code>{item.pageKey}</code>: {item.error}
                </div>
              ))}
            </div>
          )}

          {result.items.map((item) => (
            <div
              key={item.pageKey}
              className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <LiquidCheckbox
                  label={item.label}
                  checked={approved.has(item.pageKey)}
                  disabled={busy}
                  onChange={(event) =>
                    toggle(setApproved, item.pageKey, event.target.checked)
                  }
                />
                {onOpenInEditor && (
                  <LiquidButton
                    type="button"
                    variant="soft"
                    disabled={busy}
                    onClick={() => onOpenInEditor(item)}
                  >
                    <Pencil />
                    Open in editor
                  </LiquidButton>
                )}
              </div>
              <p className="mt-2 text-sm font-bold text-white">
                {item.seo.title}
              </p>
              <p className="mt-1 text-xs leading-5 text-white/60">
                {item.seo.description}
              </p>
              {(item.seo.keywords || []).length > 0 && (
                <p className="mt-1 text-[11px] leading-5 text-white/50">
                  Keywords: {(item.seo.keywords || []).join(", ")}
                </p>
              )}
              <p className="mt-2 text-[11px] text-white/40">
                <code>{item.pageKey}</code> · Claude filled:{" "}
                {filledText(item.filled)}
              </p>
              {item.missingImage && (
                <p className="mt-1 flex items-center gap-1 text-[11px] text-amber-200">
                  <AlertTriangle className="h-3 w-3" />
                  No share image on this page; add an OG image in the editor to
                  make it complete.
                </p>
              )}
            </div>
          ))}

          {result.failed.length > 0 && (
            <div className="rounded-2xl border border-amber-400/20 bg-amber-400/10 px-4 py-3 text-xs text-amber-100">
              <p className="font-bold">Not filled</p>
              {result.failed.map((item) => (
                <div key={item.pageKey}>
                  <code>{item.pageKey}</code>: {item.error}
                </div>
              ))}
            </div>
          )}

          {!result.items.length && (
            <p className="text-sm text-white/60">
              Everything here has been saved.
            </p>
          )}
        </div>
      )}
    </SidebarDialog>
  );
}
