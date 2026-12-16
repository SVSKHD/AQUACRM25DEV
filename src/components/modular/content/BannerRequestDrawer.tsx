import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, ImagePlus, Loader2 } from "lucide-react";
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
  type BannerListStatus,
} from "../../../utils/contentBoard";

// Blog Automation → "Add images to blogs": lists blogs without a title
// image, as Drafts or Published; staff tick some (max 50) and the
// automation makes a Claude banner for each and attaches it as the title
// image. The article, title and status are never changed. Published blogs
// are live, so they need an extra "I understand" tick and are sent with
// allowPublished.

const MAX = 50;

const LISTS: { id: BannerListStatus; label: string }[] = [
  { id: "draft", label: "Drafts" },
  { id: "published", label: "Published" },
];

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
  const [list, setList] = useState<BannerListStatus>("draft");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<BannerCandidates | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [liveConfirmed, setLiveConfirmed] = useState(false);
  const [sending, setSending] = useState(false);
  const live = list === "published";

  // Only the newest load may update the list (switching lists or pages
  // quickly must not show an older answer).
  const requestId = useRef(0);
  const load = useCallback(async (target: number, status: BannerListStatus) => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    const result = await contentAutomationService.getBannerCandidates(
      target,
      status,
    );
    if (id !== requestId.current) return;
    setLoading(false);
    if (result.error || !result.data) {
      setError(
        result.status === 404
          ? "Adding images to blogs isn't available on the server yet."
          : result.error || "Couldn't load the blogs.",
      );
      return;
    }
    setData(result.data);
  }, []);

  // Fresh start each time the drawer opens or the list changes; the
  // selection is kept across pages of the same list.
  useEffect(() => {
    if (!open) return;
    setSelected(new Set());
    setLiveConfirmed(false);
    setPage(1);
    setData(null);
  }, [open, list]);

  useEffect(() => {
    if (open) void load(page, list);
  }, [open, page, list, load]);

  const rows = data?.drafts || [];
  const selectable = rows.filter((d) => !d.bannerJob);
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
    const result = await contentAutomationService.requestBanners(
      [...selected],
      { allowPublished: live && liveConfirmed },
    );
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
    const titles = new Map(rows.map((d) => [d.blogId, d.title]));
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
    else void load(page, list);
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const noun = live ? "published blog" : "draft";

  return (
    <SidebarDialog
      open={open}
      onClose={onClose}
      busy={sending}
      title="Add images to blogs"
      description="Claude makes a branded banner for each blog you tick and sets it as the title image. The article, title and status aren't changed, and nothing is published or unpublished."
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
            disabled={
              selected.size === 0 || sending || (live && !liveConfirmed)
            }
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
      <div
        className="mb-3 flex flex-wrap gap-2"
        role="group"
        aria-label="Which blogs"
      >
        {LISTS.map((item) => (
          <LiquidButton
            key={item.id}
            type="button"
            variant={list === item.id ? "primary" : "soft"}
            aria-pressed={list === item.id}
            disabled={sending}
            onClick={() => setList(item.id)}
          >
            {item.label}
          </LiquidButton>
        ))}
      </div>

      {live && (
        <div className="mb-3 rounded-2xl border border-amber-400/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-100">
          <p className="flex items-start gap-2">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            These blogs are live on aquakart.co.in. The new banner becomes their
            title image and shows on the site at its next refresh. Only the
            image and its alt text are added.
          </p>
          <LiquidCheckbox
            wrapperClassName="mt-2"
            checked={liveConfirmed}
            onChange={(event) => setLiveConfirmed(event.target.checked)}
            label="I understand these blogs are live"
          />
        </div>
      )}

      <SidebarRequestBanner
        state={error ? "error" : "idle"}
        message={error}
        title="Couldn't load the blogs"
      />
      {loading && (
        <p className="inline-flex items-center gap-2 text-sm text-neutral-600 dark:text-white/60">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading…
        </p>
      )}

      {data && !loading && (
        <>
          <p className="mb-3 text-sm text-neutral-700 dark:text-white/75">
            {data.total} {noun}
            {data.total === 1 ? "" : "s"} without an image. Banners are made one
            after another after the day's slots, about a minute each; follow
            them on the slot board. Up to {MAX} at a time.
          </p>
          {rows.length === 0 ? (
            <p className="text-sm text-neutral-600 dark:text-white/60">
              Every {noun} already has an image.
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
                {rows.map((row) => (
                  <li
                    key={row.blogId}
                    className="flex items-start justify-between gap-2 rounded-xl px-1 py-1"
                  >
                    <LiquidCheckbox
                      checked={selected.has(row.blogId)}
                      disabled={Boolean(row.bannerJob)}
                      onChange={() => toggle(row.blogId)}
                      label={
                        <span className="min-w-0 break-words">
                          {row.title}
                          {row.createdAt && (
                            <span className="block text-xs text-neutral-500 dark:text-white/50">
                              {new Date(row.createdAt).toLocaleDateString(
                                "en-IN",
                                {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                },
                              )}
                            </span>
                          )}
                        </span>
                      }
                    />
                    {row.bannerJob && (
                      <LiquidBadge className="shrink-0">
                        {jobStatusLabel({
                          kind: "banner",
                          status: row.bannerJob.status,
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
