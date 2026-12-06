import { useCallback, useEffect, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import SidebarDialog from "../../ui/SidebarDialog";
import {
  LiquidBadge,
  LiquidButton,
  LiquidCheckbox,
  SidebarRequestBanner,
} from "../../ui/liquid";
import { useToast } from "../../Toast";
import { contentAutomationService } from "../../../services/contentAutomationService";
import {
  SKIP_REASONS,
  jobStatusLabel,
  type BannerCandidates,
} from "../../../utils/contentBoard";

// Blog Automation → "Add images to drafts": lists drafts without a title
// image; staff tick some (max 50) and the automation makes a Claude banner
// for each and attaches it. The article itself is never changed, and only
// drafts are touched.

const MAX = 50;

export default function BannerRequestDrawer({
  open,
  onClose,
  onQueued,
}: {
  open: boolean;
  onClose: () => void;
  /** Called after banners were queued (refresh the board). */
  onQueued: () => void;
}) {
  const { showToast } = useToast();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<BannerCandidates | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);

  const load = useCallback(async (target: number) => {
    setLoading(true);
    setError(null);
    const result = await contentAutomationService.getBannerCandidates(target);
    setLoading(false);
    if (result.error || !result.data) {
      setError(
        result.status === 404
          ? "Adding images to drafts isn't available on the server yet."
          : result.error || "Couldn't load the drafts.",
      );
      return;
    }
    setData(result.data);
  }, []);

  // Fresh selection each time the drawer opens; kept across pages.
  useEffect(() => {
    if (open) setSelected(new Set());
  }, [open]);

  useEffect(() => {
    if (open) void load(page);
  }, [open, page, load]);

  const selectable = (data?.drafts || []).filter((d) => !d.bannerJob);
  const allOnPage =
    selectable.length > 0 && selectable.every((d) => selected.has(d.blogId));
  const someOnPage = selectable.some((d) => selected.has(d.blogId));

  const toggle = (blogId: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(blogId)) next.delete(blogId);
      else if (next.size < MAX) next.add(blogId);
      return next;
    });

  const toggleAll = () =>
    setSelected((current) => {
      const next = new Set(current);
      if (allOnPage) selectable.forEach((d) => next.delete(d.blogId));
      else
        for (const d of selectable) {
          if (next.size >= MAX) break;
          next.add(d.blogId);
        }
      return next;
    });

  const submit = async () => {
    setSending(true);
    const result = await contentAutomationService.requestBanners([...selected]);
    setSending(false);
    if (result.error || !result.data) {
      showToast(
        result.code === "AUTOMATION_OFF"
          ? "Automation is off. Turn it on in Settings first."
          : result.error || "Couldn't queue the banners.",
        "error",
      );
      return;
    }
    const { queued, skipped } = result.data;
    const titles = new Map(
      (data?.drafts || []).map((d) => [d.blogId, d.title]),
    );
    const skippedText = skipped
      .slice(0, 3)
      .map(
        (s) =>
          `"${titles.get(s.blogId) || s.blogId}" ${SKIP_REASONS[s.reason] || s.reason}`,
      )
      .join("; ");
    showToast(
      `${queued.length} banner${queued.length === 1 ? "" : "s"} queued.` +
        (skipped.length
          ? ` Skipped ${skipped.length}: ${skippedText}${skipped.length > 3 ? "…" : ""}`
          : ""),
      queued.length ? "success" : "info",
    );
    onQueued();
    if (queued.length) onClose();
    else void load(page);
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <SidebarDialog
      open={open}
      onClose={onClose}
      busy={sending}
      title="Add images to drafts"
      description="Claude makes a branded banner for each draft you tick and attaches it. The article isn't changed and nothing is published."
      size="md"
      widthStorageKey="aquacrm:content-banners-width"
      footer={
        <>
          <LiquidButton type="button" variant="ghost" onClick={onClose}>
            Cancel
          </LiquidButton>
          <LiquidButton
            type="button"
            variant="primary"
            disabled={selected.size === 0 || sending}
            requestState={sending ? "loading" : "idle"}
            loadingLabel="Queuing…"
            onClick={() => void submit()}
          >
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
            Make {selected.size || ""} banner{selected.size === 1 ? "" : "s"}
          </LiquidButton>
        </>
      }
    >
      <SidebarRequestBanner
        state={error ? "error" : "idle"}
        message={error}
        title="Couldn't load the drafts"
      />
      {loading && (
        <p className="inline-flex items-center gap-2 text-sm text-neutral-600 dark:text-white/60">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading drafts…
        </p>
      )}

      {data && !loading && (
        <>
          <p className="mb-3 text-sm text-neutral-700 dark:text-white/75">
            {data.total} draft{data.total === 1 ? "" : "s"} without an image.
            Banners are made one after another after the day's slots, about a
            minute each; follow them on the slot board. Up to {MAX} at a time.
          </p>
          {data.drafts.length === 0 ? (
            <p className="text-sm text-neutral-600 dark:text-white/60">
              Every draft already has an image.
            </p>
          ) : (
            <>
              <LiquidCheckbox
                checked={allOnPage}
                indeterminate={!allOnPage && someOnPage}
                onChange={toggleAll}
                disabled={selectable.length === 0}
                label={<strong>Select all on this page</strong>}
              />
              <ul className="mt-2 space-y-1">
                {data.drafts.map((draft) => (
                  <li
                    key={draft.blogId}
                    className="flex items-start justify-between gap-2 rounded-xl px-1 py-1"
                  >
                    <LiquidCheckbox
                      checked={selected.has(draft.blogId)}
                      disabled={Boolean(draft.bannerJob)}
                      onChange={() => toggle(draft.blogId)}
                      label={
                        <span className="min-w-0 break-words">
                          {draft.title}
                          {draft.createdAt && (
                            <span className="block text-xs text-neutral-500 dark:text-white/50">
                              {new Date(draft.createdAt).toLocaleDateString(
                                "en-IN",
                                { day: "numeric", month: "short" },
                              )}
                            </span>
                          )}
                        </span>
                      }
                    />
                    {draft.bannerJob && (
                      <LiquidBadge className="shrink-0">
                        {jobStatusLabel({
                          kind: "banner",
                          status: draft.bannerJob.status,
                        })}
                      </LiquidBadge>
                    )}
                  </li>
                ))}
              </ul>
              {pages > 1 && (
                <div className="mt-3 flex items-center gap-2 text-sm">
                  <LiquidButton
                    type="button"
                    variant="ghost"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </LiquidButton>
                  <span className="text-neutral-600 dark:text-white/60">
                    Page {page} of {pages} · {selected.size} ticked
                  </span>
                  <LiquidButton
                    type="button"
                    variant="ghost"
                    disabled={page >= pages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </LiquidButton>
                </div>
              )}
            </>
          )}
        </>
      )}
    </SidebarDialog>
  );
}
