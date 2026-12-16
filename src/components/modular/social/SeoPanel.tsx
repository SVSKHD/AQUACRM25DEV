import { useState } from "react";
import { Hash, RefreshCw } from "lucide-react";
import { LiquidBadge, LiquidButton, LiquidPanel } from "../../ui/liquid";
import { useToast } from "../../Toast";
import { socialPostsService } from "../../../services/socialPostsService";
import { SOCIAL_ERRORS, type SocialPost } from "../../../utils/socialPosts";
import { istLabel } from "../../../utils/socialReels";
import { SEO_SOURCE_LABELS, addHashtags } from "../../../utils/socialV2";

// Social SEO for a post (review drawer): hashtags ranked by the server from
// authorised sources only (Meta Hashtag Search / Business Discovery when
// the app has the permissions, a cache, else suggestions from the topic,
// labelled as such). Staff pick hashtags and add them to the caption, or
// take the suggested caption; nothing changes until they save the caption.
// Research never blocks approving or publishing.

export default function SeoPanel({
  post,
  canEdit,
  caption,
  onCaption,
  onChanged,
}: {
  post: SocialPost;
  /** social.manage and the caption can still change. */
  canEdit: boolean;
  caption: string;
  onCaption: (next: string) => void;
  onChanged: (post: SocialPost) => void;
}) {
  const { showToast } = useToast();
  const seo = post.seo;
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const research = async () => {
    setBusy(true);
    const result = await socialPostsService.researchSeo(post.postId);
    setBusy(false);
    if (result.error || !result.data) {
      showToast(
        result.status === 404
          ? "Social SEO isn't available on the server yet."
          : (result.code && SOCIAL_ERRORS[result.code]) ||
              result.error ||
              "Research didn't work.",
        "error",
      );
      return;
    }
    setPicked([]);
    onChanged(result.data);
  };

  if (!seo && !canEdit) return null;
  const inCaption = new Set(
    (caption.match(/#[\p{L}\p{N}_]+/gu) || []).map((t) => t.toLowerCase()),
  );
  const toggle = (tag: string) =>
    setPicked((list) =>
      list.includes(tag) ? list.filter((t) => t !== tag) : [...list, tag],
    );

  return (
    <LiquidPanel className="space-y-3 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-bold text-white">
          <Hash className="h-4 w-4" aria-hidden="true" />
          Hashtags and SEO
        </h3>
        {canEdit && (
          <LiquidButton
            type="button"
            variant="soft"
            disabled={busy}
            requestState={busy ? "loading" : "idle"}
            loadingLabel="Researching…"
            onClick={() => void research()}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {seo ? "Research again" : "Research hashtags"}
          </LiquidButton>
        )}
      </div>

      {!seo && (
        <p className="text-xs text-white/60">
          Not researched yet. Research uses Instagram data only where Meta
          allows it; otherwise it suggests hashtags from the topic and says so.
        </p>
      )}

      {seo && (
        <>
          <p className="text-xs text-white/60">
            {SEO_SOURCE_LABELS[seo.source || ""] ||
              seo.source ||
              "Unknown source"}
            {seo.researchedAt ? ` · ${istLabel(seo.researchedAt)}` : ""}
          </p>
          {seo.notes.length > 0 && (
            <ul className="list-disc pl-4 text-xs text-amber-200">
              {seo.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
          {seo.error && (
            <p className="text-xs text-rose-200">
              {seo.error.message || seo.error.code}
            </p>
          )}
          {seo.hashtags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {seo.hashtags.map((h) => {
                const tag = h.tag.startsWith("#") ? h.tag : `#${h.tag}`;
                const used = inCaption.has(tag.toLowerCase());
                const on = picked.includes(tag);
                return (
                  <LiquidButton
                    key={tag}
                    type="button"
                    variant={on ? "primary" : "ghost"}
                    aria-pressed={on}
                    disabled={!canEdit || used}
                    title={
                      [
                        h.posts ? `${h.posts} recent posts` : null,
                        h.sources.length
                          ? `from ${h.sources.join(", ")}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ") || undefined
                    }
                    onClick={() => toggle(tag)}
                  >
                    {tag}
                    {used ? " ✓" : ""}
                  </LiquidButton>
                );
              })}
            </div>
          )}
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <LiquidButton
                type="button"
                variant="soft"
                disabled={picked.length === 0}
                onClick={() => {
                  onCaption(addHashtags(caption, picked));
                  setPicked([]);
                }}
              >
                Add {picked.length || ""} to the caption
              </LiquidButton>
              {seo.suggestedCaption && seo.suggestedCaption !== caption && (
                <LiquidButton
                  type="button"
                  variant="ghost"
                  onClick={() => onCaption(seo.suggestedCaption)}
                >
                  Use the suggested caption
                </LiquidButton>
              )}
            </div>
          )}
          {seo.references.length > 0 && (
            <details className="text-xs text-white/70">
              <summary className="cursor-pointer">
                {seo.references.length} reference posts
              </summary>
              <ul className="mt-2 space-y-1">
                {seo.references.map((r, i) => (
                  <li key={`${r.permalink || r.account || ""}${i}`}>
                    <LiquidBadge className="mr-1 bg-white/10 text-white/70">
                      {r.account
                        ? `@${r.account}`
                        : r.hashtag
                          ? `#${r.hashtag}`
                          : r.kind}
                    </LiquidBadge>
                    {r.permalink ? (
                      <a
                        href={r.permalink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sky-300 underline"
                      >
                        {r.mediaType || "post"}
                      </a>
                    ) : (
                      r.mediaType || "post"
                    )}
                    {r.likeCount !== null ? ` · ${r.likeCount} likes` : ""}
                    {r.commentsCount !== null
                      ? ` · ${r.commentsCount} comments`
                      : ""}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {canEdit && (
            <p className="text-xs text-white/50">
              Changes go into the caption box; press Save caption to keep them.
            </p>
          )}
        </>
      )}
    </LiquidPanel>
  );
}
