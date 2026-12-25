import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
  useReducedMotion,
} from "framer-motion";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Film,
  RefreshCw,
  Wand2,
} from "lucide-react";
import { ReviewDrawer } from "../../components/tabs/SocialReviewDrawer";
import {
  SOCIAL_FILTERS,
  useSocialPostsScreen,
} from "../../components/tabs/useSocialPostsScreen";
import InstagramConnectionPanel from "../../components/modular/social/InstagramConnectionPanel";
import AutoPublishPanel from "../../components/modular/social/AutoPublishPanel";
import ThreadsConnectionPanel from "../../components/modular/social/ThreadsConnectionPanel";
import YoutubeConnectionPanel from "../../components/modular/social/YoutubeConnectionPanel";
import {
  originSummary,
  socialStatusLabel,
  type SocialPost,
} from "../../utils/socialPosts";
import {
  postBadges,
  postStages,
  stagesSummary,
  type CardTone,
} from "../../utils/socialPostCard";
import Pipeline from "./Pipeline";
import { cardEnter, glide } from "./socialMotion";
import "../billing/invoicesScreen.css";
import "../catalog/catalogScreens.css";
import "./socialScreens.css";
import { socialPostsService } from "../../services/socialPostsService";
import { useDeepLinkParam } from "../notifications/useDeepLink";

import { inr } from "../../utils/intlCache";

const STATUS_TONE: Record<string, CardTone> = {
  draft: "warn",
  approved: "info",
  published: "good",
  rejected: "bad",
  publishing: "info",
};

const chipClass = (tone: CardTone) =>
  `ni-chip${tone === "neutral" ? "" : ` is-${tone}`}`;

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

const EMPTY_TEXT: Record<string, string> = {
  draft:
    "Nothing is waiting for approval. New drafts from Blog Automation and the Image studio land here.",
  approved: "No approved posts waiting to go out.",
  published: "Nothing has been posted yet.",
  rejected: "No rejected posts.",
  "": "No posts yet.",
};

function PostImage({ post }: { post: SocialPost }) {
  const [loaded, setLoaded] = useState(false);
  const url = post.image?.imageUrl;
  if (!url)
    return (
      <span className="nsoc-media is-empty" aria-hidden="true">
        <Camera />
      </span>
    );
  return (
    <span className={`nsoc-media${loaded ? " is-loaded" : ""}`}>
      <img
        src={url}
        alt={post.altText || post.title}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
      />
      {post.format === "reel" && (
        <span className="nsoc-media-tag">
          <Film aria-hidden="true" /> Reel
        </span>
      )}
    </span>
  );
}

function PostCard({
  post,
  index,
  onOpen,
}: {
  post: SocialPost;
  index: number;
  onOpen: () => void;
}) {
  const stages = postStages(post);
  const origin = originSummary(post.origin);
  // "Reel" is on the picture; keep only its render state as a badge.
  const badges = postBadges(post).flatMap((badge) =>
    badge.key !== "reel"
      ? [badge]
      : post.reel?.render.status || post.reel?.external
        ? [{ ...badge, label: badge.label.replace(/^Reel · /, "") }]
        : [],
  );
  const tone = STATUS_TONE[post.status] || "neutral";
  return (
    <motion.li layout="position" className="nsoc-card" {...cardEnter(index)}>
      <button
        type="button"
        className="nsoc-card-main"
        onClick={onOpen}
        aria-label={`Review ${post.title}`}
      >
        <PostImage post={post} />
        <span className="nsoc-card-body">
          <span className="nsoc-card-head">
            <strong className="nsoc-card-title">{post.title}</strong>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={post.status}
                className={`${chipClass(tone)} nsoc-status`}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.18 }}
              >
                {socialStatusLabel(post.status)}
              </motion.span>
            </AnimatePresence>
          </span>
          {origin && (
            <span className="nsoc-card-origin ni-muted">
              {origin.source} · {origin.image}
            </span>
          )}
          {badges.length > 0 && (
            <span className="nsoc-badges">
              {badges.map((badge) => (
                <span key={badge.key} className={chipClass(badge.tone)}>
                  {badge.label}
                </span>
              ))}
            </span>
          )}
          {post.caption && <span className="nsoc-caption">{post.caption}</span>}
          {post.scheduledFor && (
            <span className="ni-muted nsoc-planned">
              Planned for {when(post.scheduledFor)}
            </span>
          )}
        </span>
      </button>
      <div className="nsoc-card-foot">
        <Pipeline stages={stages} summary={stagesSummary(stages)} compact />
      </div>
    </motion.li>
  );
}

/**
 * Social → Posts in the new UI: the classic Social Posts list (same filter,
 * server pages, refresh while something works, review drawer) as a grid of
 * post cards, each with its real stages as a pipeline.
 */
export default function SocialPostsScreen() {
  const s = useSocialPostsScreen();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const firstLoad = s.loading && s.posts.length === 0 && !s.error;

  // From a notification (a Reel finished): open that post's review drawer.
  const [postParam, clearPost] = useDeepLinkParam("post");
  const { setOpen } = s;
  useEffect(() => {
    if (!postParam) return;
    // Clearing the parameter re-runs this effect, so the reply isn't
    // tied to it; opening a drawer after leaving the screen is harmless.
    void socialPostsService.get(postParam).then((result) => {
      if (result.data) setOpen(result.data);
    });
    clearPost();
  }, [postParam, clearPost, setOpen]);

  return (
    <MotionConfig reducedMotion="user">
      <section className="ni nsoc" aria-labelledby="nsoc-posts-title">
        <header className="ni-head">
          <div className="ni-head-text">
            <h1 id="nsoc-posts-title" className="ni-title">
              Social posts
            </h1>
            <p className="ni-lede">
              Instagram drafts waiting for review. Turn one into a Reel, approve
              it, then post it now or schedule it. Nothing is posted without a
              click here.
            </p>
          </div>
          <div className="ni-head-actions">
            <button
              type="button"
              className="nui-pill-btn"
              onClick={() => navigate("/app/social/studio")}
            >
              <Wand2 aria-hidden="true" /> Image studio
            </button>
          </div>
        </header>

        <div className="nsoc-accounts" aria-label="Connected accounts">
          <InstagramConnectionPanel />
          <ThreadsConnectionPanel />
          <div className="nsoc-accounts-wide">
            <YoutubeConnectionPanel />
          </div>
          <div className="nsoc-accounts-wide">
            <AutoPublishPanel />
          </div>
        </div>

        <div className="nsoc-toolbar">
          <LayoutGroup id="nsoc-filter">
            <div className="nsoc-seg" role="group" aria-label="Show posts">
              {SOCIAL_FILTERS.map((item) => {
                const active = s.filter === item.id;
                return (
                  <button
                    key={item.id || "all"}
                    type="button"
                    aria-pressed={active}
                    onClick={() => s.pickFilter(item.id)}
                  >
                    {active && (
                      <motion.span
                        layoutId="nsoc-filter-glider"
                        className="nsoc-seg-glider"
                        transition={reduceMotion ? { duration: 0 } : glide}
                      />
                    )}
                    <span className="nsoc-seg-text">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>
          <span className="ni-muted nsoc-count" aria-live="polite">
            {firstLoad
              ? "Loading…"
              : `${inr(s.total)} post${s.total === 1 ? "" : "s"}`}
          </span>
          <button
            type="button"
            className="ni-icon-btn"
            onClick={() => void s.load()}
            disabled={s.loading}
            aria-label="Refresh posts"
            title="Refresh posts"
          >
            <RefreshCw
              aria-hidden="true"
              className={s.loading ? "ni-spin" : undefined}
            />
          </button>
        </div>

        {s.error && (
          <div className="ncat-error nsoc-error" role="alert">
            <span>{s.error}</span>
            <button
              type="button"
              className="nui-pill-btn"
              onClick={() => void s.load()}
              disabled={s.loading}
            >
              Retry
            </button>
          </div>
        )}

        {firstLoad ? (
          <ul className="nsoc-grid" aria-busy="true" aria-label="Loading posts">
            {Array.from({ length: 6 }, (_, index) => (
              <li key={index} className="nsoc-card is-skeleton" />
            ))}
          </ul>
        ) : !s.error && s.posts.length === 0 && !s.loading ? (
          <div className="nsoc-empty">
            <Camera aria-hidden="true" />
            <p>{EMPTY_TEXT[s.filter] ?? EMPTY_TEXT[""]}</p>
          </div>
        ) : (
          <ul
            className={`nsoc-grid${s.loading ? " is-refreshing" : ""}`}
            aria-label="Posts"
            aria-busy={s.loading}
          >
            <AnimatePresence mode="popLayout">
              {s.posts.map((post, index) => (
                <PostCard
                  key={post.postId}
                  post={post}
                  index={index}
                  onOpen={() => s.setOpen(post)}
                />
              ))}
            </AnimatePresence>
          </ul>
        )}

        {s.pages > 1 && (
          <nav className="nsoc-pager" aria-label="Pages">
            <button
              type="button"
              className="nui-pill-btn"
              disabled={s.page <= 1}
              onClick={() => s.setPage((p) => p - 1)}
            >
              <ChevronLeft aria-hidden="true" /> Previous
            </button>
            <span className="ni-muted">
              Page {s.page} of {s.pages}
            </span>
            <button
              type="button"
              className="nui-pill-btn"
              disabled={s.page >= s.pages}
              onClick={() => s.setPage((p) => p + 1)}
            >
              Next <ChevronRight aria-hidden="true" />
            </button>
          </nav>
        )}

        <ReviewDrawer
          post={s.open}
          onClose={s.closeDrawer}
          onChanged={s.changed}
        />
      </section>
    </MotionConfig>
  );
}
