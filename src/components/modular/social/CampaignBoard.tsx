import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, RefreshCw } from "lucide-react";
import {
  LiquidBadge,
  LiquidButton,
  LiquidPanel,
  SidebarRequestBanner,
} from "../../ui/liquid";
import { socialPostsService } from "../../../services/socialPostsService";
import type { SocialPost } from "../../../utils/socialPosts";
import { istLabel } from "../../../utils/socialReels";
import {
  SLOT_LABELS,
  campaignActive,
  campaignStages,
  type StageTone,
} from "../../../utils/socialV2";
import { ReviewDrawer, isWorking } from "../../tabs/SocialReviewDrawer";

// Campaigns (Image Studio): every social post still in progress, whatever
// made it (morning / afternoon / evening blog slots, festival greetings,
// the studio, the MCP tools), with each part's own status: artwork, SEO,
// audio, render, approval, Reel, Story, cleanup. Review opens the same
// drawer as Social Posts (caption, hashtags, Reel editor and player,
// approve / reject, publish now, schedule, reschedule, cancel, Story retry).
// Finished campaigns (rejected, or published with the Story done) drop out.
// Nothing here publishes without a staff click.

const TONE_CLASSES: Record<StageTone, string> = {
  done: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200",
  working: "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200",
  waiting:
    "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200",
  problem: "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200",
  none: "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-white/60",
};

const LISTS = ["draft", "approved", "published"] as const;
const PER_LIST = 30;
const POLL_MS = 15000;
const POLL_OPEN_MS = 4000;

export default function CampaignBoard({
  openPostId,
  onOpenHandled,
}: {
  /** Opens this post's review (from a studio card). */
  openPostId?: string | null;
  onOpenHandled?: () => void;
}) {
  const [posts, setPosts] = useState<SocialPost[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState<SocialPost | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    const results = await Promise.all(
      LISTS.map((status) =>
        socialPostsService.list({ status, page: 1, limit: PER_LIST }),
      ),
    );
    if (id !== requestId.current) return;
    setLoading(false);
    const failed = results.find((r) => r.error);
    if (failed) {
      setError(
        failed.status === 403
          ? "Your login can't read social posts."
          : failed.error || "Couldn't load campaigns.",
      );
      return;
    }
    setError(null);
    const all = results.flatMap((r) => r.data?.posts || []);
    setPosts(
      all
        .filter(campaignActive)
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")),
    );
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  // A studio card asked to open a post.
  useEffect(() => {
    if (!openPostId) return;
    let cancelled = false;
    void socialPostsService.get(openPostId).then((result) => {
      if (cancelled) return;
      if (result.data) setOpen(result.data);
      else setError(result.error || "Couldn't open that post.");
      onOpenHandled?.();
    });
    return () => {
      cancelled = true;
    };
  }, [openPostId, onOpenHandled]);

  // The open post refreshes while its video renders or it publishes.
  const openId = open?.postId;
  const openWorking = open ? isWorking(open) : false;
  useEffect(() => {
    if (!openId || !openWorking) return;
    const timer = window.setInterval(async () => {
      const fresh = await socialPostsService.get(openId);
      if (fresh.data)
        setOpen((current) =>
          current?.postId === openId ? fresh.data! : current,
        );
    }, POLL_OPEN_MS);
    return () => window.clearInterval(timer);
  }, [openId, openWorking]);

  const changed = (post: SocialPost) => {
    setOpen(post);
    setPosts((list) =>
      list
        ? list
            .map((p) => (p.postId === post.postId ? post : p))
            .filter(campaignActive)
        : list,
    );
  };

  return (
    <section className="mb-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-bold text-neutral-950 dark:text-white">
          Campaigns in progress
        </h3>
        <LiquidButton
          type="button"
          onClick={() => void load()}
          requestState={loading ? "loading" : "idle"}
          loadingLabel="Loading…"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh
        </LiquidButton>
      </div>
      <SidebarRequestBanner
        state={error ? "error" : "idle"}
        message={error}
        title="Couldn't load campaigns"
      />
      {posts && posts.length === 0 && (
        <LiquidPanel className="p-4 text-sm text-neutral-600 dark:text-white/60">
          No campaigns waiting. New ones appear here from the blog slots,
          festivals and the studio.
        </LiquidPanel>
      )}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {posts?.map((post) => (
          <LiquidPanel key={post.postId} className="flex min-w-0 gap-3 p-3">
            {post.image?.imageUrl ? (
              <img
                src={post.image.imageUrl}
                alt={post.altText || post.title}
                className="h-32 w-20 shrink-0 rounded-lg bg-slate-100 object-contain dark:bg-white/5"
                loading="lazy"
              />
            ) : (
              <div className="flex h-32 w-20 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-white/5">
                <Camera className="h-6 w-6" aria-hidden="true" />
              </div>
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div>
                <p className="break-words text-sm font-bold text-neutral-950 dark:text-white">
                  {post.title}
                </p>
                <p className="text-xs text-neutral-500 dark:text-white/50">
                  {[
                    post.campaign?.slot
                      ? SLOT_LABELS[post.campaign.slot] || post.campaign.slot
                      : null,
                    post.format === "reel" ? "Reel" : "Picture post",
                    post.publishSchedule?.state === "scheduled" &&
                    post.publishSchedule.at
                      ? `publishes ${istLabel(post.publishSchedule.at)}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <div className="flex flex-wrap gap-1">
                {campaignStages(post).map((stage) => (
                  <LiquidBadge
                    key={stage.key}
                    className={`text-[11px] ${TONE_CLASSES[stage.tone]}`}
                  >
                    {stage.label}
                  </LiquidBadge>
                ))}
              </div>
              <div className="mt-auto">
                <LiquidButton
                  type="button"
                  variant="primary"
                  onClick={() => setOpen(post)}
                >
                  Review
                </LiquidButton>
              </div>
            </div>
          </LiquidPanel>
        ))}
      </div>

      <ReviewDrawer
        post={open}
        onClose={() => {
          setOpen(null);
          void load();
        }}
        onChanged={changed}
      />
    </section>
  );
}
