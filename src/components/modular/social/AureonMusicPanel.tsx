import { useEffect, useRef, useState, type ReactNode } from "react";
import { Music, Play, RefreshCw, Sparkles, Square } from "lucide-react";
import {
  LiquidBadge,
  LiquidButton,
  LiquidCheckbox,
  LiquidInput,
  LiquidPanel,
  LiquidSelect,
  SidebarRequestBanner,
} from "../../ui/liquid";
import AudioPlayer from "./AudioPlayer";
import { socialPostsService } from "../../../services/socialPostsService";
import {
  aureonErrorText,
  licenceLine,
  type AureonCategory,
  type AureonRecommendation,
  type AureonStatus,
  type AureonTrack,
} from "../../../utils/aureonMusic";
import { clockTime } from "../../../utils/socialReels";

// Audio Library → Aureon Music: connection state, browse / search / preview
// tracks straight from Aureon (through our API, which holds the key) and,
// from the Reel editor, suggestions for the post and "Use this track".
// Nothing is copied into an Aquakart library.

const PAGE_SIZE = 20;

const STATUS_CLASSES: Record<string, string> = {
  ok: "bg-emerald-500/20 text-emerald-200",
  warn: "bg-amber-500/20 text-amber-200",
  bad: "bg-rose-500/20 text-rose-200",
};

const statusTone = (status: AureonStatus | null) =>
  !status || !status.configured
    ? "warn"
    : status.ok
      ? "ok"
      : status.code === "DEGRADED"
        ? "warn"
        : "bad";

const statusLabel = (status: AureonStatus | null) =>
  !status
    ? "Checking…"
    : !status.configured
      ? "Not set up"
      : status.ok
        ? "Connected"
        : status.code === "DEGRADED"
          ? "Degraded"
          : "Problem";

function TrackRow({
  track,
  selected,
  playing,
  onTogglePreview,
  onUse,
  pickBlocked,
  extra,
}: {
  track: AureonTrack;
  selected: boolean;
  playing: boolean;
  onTogglePreview: () => void;
  onUse?: () => void;
  pickBlocked: string | null;
  extra?: ReactNode;
}) {
  return (
    <LiquidPanel
      className={`space-y-2 p-3 ${selected ? "ring-2 ring-sky-400" : ""}`}
    >
      <div className="flex items-start gap-2">
        <Music
          className="mt-0.5 h-4 w-4 shrink-0 text-sky-300"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-semibold text-white">
            {track.title}
          </p>
          <p className="text-xs text-white/60">
            {[
              track.artist,
              track.durationSec !== null ? clockTime(track.durationSec) : null,
              track.genre,
              track.bpm ? `${Math.round(track.bpm)} bpm` : null,
              track.instrumental ? "instrumental" : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {track.moods.length > 0 && (
            <p className="break-words text-xs text-white/50">
              {track.moods.join(", ")}
            </p>
          )}
          <p className="break-words text-xs text-white/50">
            {licenceLine(track.licence)}
            {track.licence?.attributionText
              ? ` · ${track.licence.attributionText}`
              : ""}
          </p>
          {extra}
        </div>
        {!track.usable && (
          <LiquidBadge className="shrink-0 bg-amber-500/20 text-amber-200">
            Can't be used
          </LiquidBadge>
        )}
      </div>
      {playing && track.previewUrl && (
        <AudioPlayer url={track.previewUrl} title={track.title} compact />
      )}
      <div className="flex flex-wrap gap-2">
        <LiquidButton
          type="button"
          variant="soft"
          disabled={!track.previewUrl}
          aria-pressed={playing}
          onClick={onTogglePreview}
        >
          {playing ? (
            <Square className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4" aria-hidden="true" />
          )}
          {playing ? "Close preview" : "Preview"}
        </LiquidButton>
        {onUse && (
          <LiquidButton
            type="button"
            variant={selected ? "soft" : "primary"}
            disabled={selected || !track.usable || pickBlocked !== null}
            title={pickBlocked || undefined}
            onClick={onUse}
          >
            {selected ? "In use" : "Use this track"}
          </LiquidButton>
        )}
      </div>
    </LiquidPanel>
  );
}

export default function AureonMusicPanel({
  status,
  onRefreshStatus,
  refreshing,
  onPick,
  selectedTrackId = null,
  postId,
  durationSec,
}: {
  status: AureonStatus | null;
  onRefreshStatus: () => void;
  refreshing: boolean;
  /** Reel editor: use a track (start from the suggested segment, if any). */
  onPick?: (track: AureonTrack, startSec: number | null) => void;
  selectedTrackId?: string | null;
  /** For suggestions: the post and the video length. */
  postId?: string;
  durationSec?: number;
}) {
  const [categories, setCategories] = useState<AureonCategory[]>([]);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [instrumental, setInstrumental] = useState(false);
  const [page, setPage] = useState(1);
  const [tracks, setTracks] = useState<AureonTrack[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<AureonRecommendation[] | null>(
    null,
  );
  const [suggesting, setSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const requestRef = useRef(0);

  const configured = status?.configured === true;
  const pickBlocked = !status
    ? "Checking Aureon Music…"
    : !status.configured
      ? "Aureon Music isn't set up"
      : !status.active
        ? "Settings use the Audio Library for music, so Aureon tracks can't be used for Reels"
        : null;

  // Typing settles before searching.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(query.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!configured) return;
    let cancelled = false;
    void socialPostsService.aureonCategories().then((result) => {
      if (!cancelled && result.data) setCategories(result.data);
    });
    return () => {
      cancelled = true;
    };
  }, [configured]);

  useEffect(() => {
    if (!configured) return;
    const request = ++requestRef.current;
    setLoading(true);
    void socialPostsService
      .aureonTracks({
        q: search || undefined,
        category: category || undefined,
        instrumental: instrumental ? true : undefined,
        page,
        pageSize: PAGE_SIZE,
      })
      .then((result) => {
        if (request !== requestRef.current) return;
        setLoading(false);
        if (result.error || !result.data) {
          setError(aureonErrorText(result.code, result.error));
          return;
        }
        setError(null);
        setTracks(result.data.tracks);
        setTotal(result.data.total);
      });
  }, [configured, search, category, instrumental, page]);

  const suggest = async () => {
    setSuggesting(true);
    setSuggestError(null);
    const result = await socialPostsService.aureonRecommend({
      postId,
      durationSec,
    });
    setSuggesting(false);
    if (result.error || !result.data) {
      setSuggestError(aureonErrorText(result.code, result.error));
      return;
    }
    setSuggestions(result.data);
  };

  const togglePreview = (id: string) =>
    setPreviewId((current) => (current === id ? null : id));
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const tone = statusTone(status);

  return (
    <div className="space-y-4">
      <LiquidPanel className="space-y-2 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-sm font-semibold text-white">
            Aureon Music
            <LiquidBadge className={STATUS_CLASSES[tone]}>
              {statusLabel(status)}
            </LiquidBadge>
          </p>
          <LiquidButton
            type="button"
            variant="ghost"
            requestState={refreshing ? "loading" : "idle"}
            loadingLabel="Checking…"
            onClick={onRefreshStatus}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Check again
          </LiquidButton>
        </div>
        {status && (
          <p className="text-xs text-white/60">
            {[
              status.trackCount !== null
                ? `${status.trackCount} tracks cleared for commercial use`
                : null,
              status.health ? `service ${status.health}` : null,
              Object.keys(status.queue).length
                ? `jobs: ${Object.entries(status.queue)
                    .map(([k, v]) => `${v} ${k}`)
                    .join(", ")}`
                : null,
              status.cloudflareAccess ? "via Cloudflare Access" : null,
              status.active
                ? "picks music for new Reels"
                : status.configured
                  ? "not used for Reels (Settings use the Audio Library)"
                  : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        {status && !status.ok && (
          <p className="break-words text-xs text-amber-200">
            {!status.configured
              ? AUREON_SETUP_HINT
              : [aureonErrorText(status.code, ""), status.message]
                  .filter(Boolean)
                  .join(" ")}
          </p>
        )}
        <p className="text-xs text-white/50">
          New Reels are made silent first; Aureon then adds the music to the
          same video. If music can't be added, the silent Reel is used.
        </p>
      </LiquidPanel>

      {configured && onPick && (
        <LiquidPanel className="space-y-2 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-sm font-semibold text-white">
              <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" />
              Suggested for this post
            </p>
            <LiquidButton
              type="button"
              variant="soft"
              requestState={suggesting ? "loading" : "idle"}
              loadingLabel="Asking Aureon…"
              onClick={() => void suggest()}
            >
              {suggestions ? "Suggest again" : "Suggest for this post"}
            </LiquidButton>
          </div>
          {suggestError && (
            <p className="text-xs text-rose-300">{suggestError}</p>
          )}
          {suggestions && suggestions.length === 0 && (
            <p className="text-xs text-white/60">
              No licensed track suits this post. Browse below, or leave the Reel
              silent.
            </p>
          )}
          <ul className="space-y-2">
            {(suggestions || []).map((s) => (
              <li key={s.track.trackId}>
                <TrackRow
                  track={s.track}
                  selected={selectedTrackId === s.track.trackId}
                  playing={previewId === `s:${s.track.trackId}`}
                  onTogglePreview={() => togglePreview(`s:${s.track.trackId}`)}
                  onUse={() => onPick(s.track, s.segment?.startSec ?? null)}
                  pickBlocked={pickBlocked}
                  extra={
                    <p className="text-xs text-white/50">
                      {[
                        s.segment
                          ? `best part from ${clockTime(s.segment.startSec)}`
                          : null,
                        ...s.reasons,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  }
                />
              </li>
            ))}
          </ul>
        </LiquidPanel>
      )}

      {configured && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <LiquidInput
              aria-label="Search Aureon Music"
              placeholder="Search by title, artist, mood or tags"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <LiquidSelect
              aria-label="Category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} ({c.trackCount})
                </option>
              ))}
            </LiquidSelect>
          </div>
          <LiquidCheckbox
            checked={instrumental}
            onChange={(e) => {
              setInstrumental(e.target.checked);
              setPage(1);
            }}
            label="Instrumental only"
          />
          <SidebarRequestBanner
            state={error ? "error" : "idle"}
            message={error}
            title="Couldn't load Aureon tracks"
          />
          {loading && tracks.length === 0 && (
            <p className="text-sm text-white/60">Loading…</p>
          )}
          {!loading && !error && tracks.length === 0 && (
            <p className="text-sm text-white/60">Nothing matches.</p>
          )}
          <ul className="space-y-3" aria-busy={loading}>
            {tracks.map((track) => (
              <li key={track.trackId}>
                <TrackRow
                  track={track}
                  selected={selectedTrackId === track.trackId}
                  playing={previewId === track.trackId}
                  onTogglePreview={() => togglePreview(track.trackId)}
                  onUse={onPick ? () => onPick(track, null) : undefined}
                  pickBlocked={pickBlocked}
                />
              </li>
            ))}
          </ul>
          {total > PAGE_SIZE && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-white/70">
              <LiquidButton
                type="button"
                variant="ghost"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </LiquidButton>
              <span>
                Page {page} of {pages} · {total} tracks
              </span>
              <LiquidButton
                type="button"
                variant="ghost"
                disabled={page >= pages || loading}
                onClick={() => setPage((p) => Math.min(pages, p + 1))}
              >
                Next
              </LiquidButton>
            </div>
          )}
        </>
      )}
    </div>
  );
}

const AUREON_SETUP_HINT =
  "Save the Aureon Music address and key under Blog Automation → Settings → Providers and keys, then Test.";
