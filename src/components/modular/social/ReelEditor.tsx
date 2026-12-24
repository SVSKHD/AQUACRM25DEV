import { useEffect, useMemo, useRef, useState } from "react";
import {
  Clapperboard,
  Download,
  GalleryHorizontal,
  ImageIcon,
  Library,
  Music,
  RotateCcw,
} from "lucide-react";
import {
  LiquidBadge,
  LiquidButton,
  LiquidCheckbox,
  LiquidInput,
  LiquidPanel,
  LiquidRange,
  LiquidSelect,
} from "../../ui/liquid";
import { useToast } from "../../Toast";
import JobConfirmDialog from "../jobs/JobConfirmDialog";
import AudioPlayer from "./AudioPlayer";
import AudioLibraryDrawer from "./AudioLibraryDrawer";
import ReelVideoPlayer from "./ReelVideoPlayer";
import SlideReelPanel from "./SlideReelPanel";
import {
  SLIDE_ERRORS,
  checkSlides,
  sameSlides,
  slidesLength,
  type SlidesDraft,
} from "../../../utils/reelSlides";
import {
  socialPostsService,
  type Result,
} from "../../../services/socialPostsService";
import { SOCIAL_ERRORS, type SocialPost } from "../../../utils/socialPosts";
import { watchReel } from "../../../utils/backgroundTasks";
import {
  AUREON_ERRORS,
  licenceLine,
  manualMusic,
  musicResultLine,
  type AureonTrack,
} from "../../../utils/aureonMusic";
import {
  AUDIO_MODES,
  DEFAULT_REEL_CONFIG,
  MAX_DURATION,
  MAX_FADE,
  MAX_VOLUME,
  MIN_DURATION,
  REEL_BACKGROUNDS,
  REEL_EFFECTS,
  REEL_ERRORS,
  RENDER_LABELS,
  checkReelConfig,
  clockTime,
  defaultClip,
  istLabel,
  megabytes,
  profileLabel,
  reelSaveMessage,
  sameReelConfig,
  savedAudioMode,
  type AudioMode,
  type ReelAudioClip,
  type ReelConfig,
  type ReelVideo,
  type SocialAudio,
  EXTERNAL_AUDIO_LABELS,
} from "../../../utils/socialReels";

/** A video on its way: report back when it is ready, wherever the user is. */
const watchIfRendering = (post: SocialPost) => {
  const status = post.reel?.render?.status;
  if (status && status !== "ready" && status !== "failed")
    watchReel(post.postId, post.title);
};

// Reel settings for a Social Posts draft: audio from the library (native
// player, waveform when it loads, the segment selection), volume, loop and
// fades; length (10 s by default), motion (still by default) and background.
// Audio mode (V3): Automatic (default) lets the server choose a licensed
// track for the topic and makes a silent Reel when none fits; Choose a
// track uses the one picked here; No audio is an intentional silent Reel.
// Audio is never required: a Reel only waits for audio when silent Reels
// are switched off in Blog Automation → Settings.
// "Generate video" saves them and the server renders the MP4 (FFmpeg, one
// at a time). Saving different settings drops the old video, the approval
// and any schedule. The player shows the rendered MP4 itself.

const RENDER_CLASSES: Record<string, string> = {
  waiting_audio: "bg-amber-500/20 text-amber-200",
  queued: "bg-amber-500/20 text-amber-200",
  rendering: "bg-sky-500/20 text-sky-200",
  ready: "bg-emerald-500/20 text-emerald-200",
  failed: "bg-rose-500/20 text-rose-200",
};

const round2 = (value: number) => Math.round(value * 100) / 100;
const numberOf = (value: string, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};
const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "aquakart-reel";

// The stored versions of an imported video, with which one is published.
const VERSION_LABELS = {
  original: "Original (as uploaded)",
  plain: "Without the server overlay",
  branded: "With the server overlay",
} as const;
const sizeLabel = (bytes: number | null) =>
  bytes ? `${(bytes / 1e6).toFixed(1)} MB` : null;

// One line of what FFprobe found in the stored MP4.
const videoSpecs = (video: ReelVideo) =>
  [
    video.width && video.height ? `${video.width}×${video.height}` : null,
    video.fps ? `${video.fps} fps` : null,
    video.videoCodec?.toUpperCase(),
    video.audioCodec
      ? `${video.audioCodec.toUpperCase()}${video.audioSampleRate ? ` ${video.audioSampleRate / 1000} kHz` : ""}${video.audioBitRate ? ` ${Math.round(video.audioBitRate / 1000)} kbps` : ""}`
      : video.hasAudio
        ? null
        : "video only (no audio stream)",
    video.videoBitRate ? `${(video.videoBitRate / 1e6).toFixed(1)} Mbps` : null,
    video.profile ? profileLabel(video.profile) : null,
    video.durationSec !== null ? `${video.durationSec.toFixed(1)} s` : null,
    megabytes(video.bytes),
    video.audioMaxDb !== null ? `peak ${video.audioMaxDb.toFixed(1)} dB` : null,
    "checked with FFprobe",
  ]
    .filter(Boolean)
    .join(" · ");

const errorText = (result: { error?: string; code?: string }) =>
  (result.code &&
    (REEL_ERRORS[result.code] ||
      SLIDE_ERRORS[result.code] ||
      AUREON_ERRORS[result.code] ||
      SOCIAL_ERRORS[result.code])) ||
  result.error ||
  "That didn't work.";

export default function ReelEditor({
  post,
  canEdit,
  onChanged,
  onBusyChange,
}: {
  post: SocialPost;
  /** social.manage and a post that can still change. */
  canEdit: boolean;
  onChanged: (post: SocialPost) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const { showToast } = useToast();
  const isReel = post.format === "reel" && post.reel !== null;
  const saved = isReel ? post.reel!.config : null;
  const [open, setOpen] = useState(isReel);
  const [form, setForm] = useState<ReelConfig>(saved || DEFAULT_REEL_CONFIG);
  const [audio, setAudio] = useState<SocialAudio | null>(
    post.reel?.audio || null,
  );
  const [libraryOpen, setLibraryOpen] = useState(false);
  // The Aureon Music track picked for this Reel (details and preview link;
  // fetched from Aureon through our API when the saved Reel has one).
  const [aureonTrack, setAureonTrack] = useState<AureonTrack | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"generate" | "remove" | null>(null);
  const savedMode = savedAudioMode(isReel ? post.reel : null);
  const [mode, setMode] = useState<AudioMode>(savedMode);
  // Multi-slide Reel: the slides' words, order and transition (saved with
  // the audio by "Generate video").
  const slideInfo = isReel ? post.reel!.slides : null;
  const savedSlides = slideInfo?.draft || null;
  const [slides, setSlides] = useState<SlidesDraft | null>(savedSlides);
  const slideMode = savedSlides !== null && slides !== null;
  const [slidesBusy, setSlidesBusy] = useState(false);
  const [switchTo, setSwitchTo] = useState<"single" | "slides" | null>(null);

  // Adopt settings saved elsewhere (another reviewer, a reload) unless the
  // form holds unsaved changes.
  const savedRef = useRef<ReelConfig | null>(saved);
  useEffect(() => {
    const previous = savedRef.current;
    savedRef.current = saved;
    if (!saved) return;
    if (previous && sameReelConfig(previous, saved)) return;
    setForm((current) =>
      !previous || sameReelConfig(current, previous) ? saved : current,
    );
    setAudio(post.reel?.audio || null);
    setMode(savedAudioMode(post.reel));
    setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.reel?.configHash]);

  // The same for the slides (a new picture saved from the slide panel
  // already merged the local words, so it is adopted as it comes).
  const savedSlidesRef = useRef<SlidesDraft | null>(savedSlides);
  useEffect(() => {
    const previous = savedSlidesRef.current;
    savedSlidesRef.current = savedSlides;
    if (sameSlides(previous, savedSlides)) return;
    setSlides((current) =>
      !savedSlides || !previous || !current || sameSlides(current, previous)
        ? savedSlides
        : current,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.reel?.configHash]);

  useEffect(() => {
    if (!audio && post.reel?.audio) setAudio(post.reel.audio);
  }, [audio, post.reel?.audio]);

  useEffect(() => {
    onBusyChange?.(busy !== null || slidesBusy);
  }, [busy, slidesBusy, onBusyChange]);

  const clip = form.audio;
  const music = form.music || null;
  const aureonPick =
    mode === "manual" && !clip && music?.selection === "manual" ? music : null;
  const aureonPickId = aureonPick?.trackId || null;
  useEffect(() => {
    if (!aureonPickId || aureonTrack?.trackId === aureonPickId) return;
    let cancelled = false;
    void socialPostsService.aureonTrack(aureonPickId).then((result) => {
      if (!cancelled && result.data) setAureonTrack(result.data);
    });
    return () => {
      cancelled = true;
    };
  }, [aureonPickId, aureonTrack?.trackId]);
  const localErrors = useMemo(
    () =>
      slideMode && slides
        ? {
            // Slide Reels: the slides set the length; only audio checks
            // from the single-picture settings apply.
            ...Object.fromEntries(
              Object.entries(checkReelConfig(form, clip ? audio : null)).filter(
                ([key]) => key.startsWith("audio"),
              ),
            ),
            ...checkSlides(slides),
          }
        : checkReelConfig(form, clip ? audio : null),
    [form, clip, audio, slideMode, slides],
  );
  const errors = { ...serverErrors, ...localErrors };
  const dirty = slideMode
    ? !sameSlides(slides, savedSlides) ||
      mode !== savedMode ||
      !sameReelConfig(
        { ...form, durationSec: 0 },
        { ...saved!, durationSec: 0 },
      )
    : !saved || !sameReelConfig(form, saved) || mode !== savedMode;
  const needsTrack = mode === "manual" && !clip && !aureonPick;
  const render = post.reel?.render;
  const video = post.reel?.video || null;
  const approvedOrScheduled =
    post.status === "approved" || post.publishSchedule?.state === "scheduled";

  const setClip = (changes: Partial<ReelAudioClip>) =>
    setForm((f) => (f.audio ? { ...f, audio: { ...f.audio, ...changes } } : f));

  const pickAudio = (picked: SocialAudio) => {
    setAudio(picked);
    setForm((f) => ({
      ...f,
      music: null,
      audio: defaultClip(
        picked,
        slideMode && slides ? Math.ceil(slidesLength(slides)) : f.durationSec,
      ),
    }));
    setMode("manual");
    setServerErrors({});
    setLibraryOpen(false);
  };

  // An Aureon Music track: Aureon mixes it into the silent video when the
  // video is made (the visuals don't change).
  const pickAureon = (track: AureonTrack, startSec: number | null) => {
    setAureonTrack(track);
    setAudio(null);
    setForm((f) => ({
      ...f,
      audio: null,
      music: manualMusic(track, startSec),
    }));
    setMode("manual");
    setServerErrors({});
    setLibraryOpen(false);
  };
  const setMusic = (changes: { startSec?: number | null; volume?: number }) =>
    setForm((f) => (f.music ? { ...f, music: { ...f.music, ...changes } } : f));

  const run = async (
    name: string,
    call: () => Promise<Result<SocialPost>>,
    done: string,
  ) => {
    setBusy(name);
    setMessage(null);
    setServerErrors({});
    const result = await call();
    setBusy(null);
    if (result.error || !result.data) {
      const field =
        typeof result.details?.field === "string" ? result.details.field : null;
      if (field) setServerErrors({ [field]: result.error || "Check this" });
      setMessage(errorText(result));
      if (result.code === "REVISION_CONFLICT") {
        const fresh = await socialPostsService.get(post.postId);
        if (fresh.data) onChanged(fresh.data);
      }
      return false;
    }
    showToast(done, "success");
    if (name === "rerender") watchIfRendering(result.data);
    onChanged(result.data);
    return true;
  };

  const changeMode = (next: AudioMode) => {
    setMode(next);
    setServerErrors({});
    // No audio and Automatic start without a track (Automatic: the server
    // picks one); Choose a track keeps the current one.
    if (next !== "manual") setForm((f) => ({ ...f, audio: null, music: null }));
    if (next === "manual" && !clip && !aureonPick) setLibraryOpen(true);
  };

  const generate = async () => {
    setBusy("generate");
    setMessage(null);
    setServerErrors({});
    const result =
      slideMode && slides
        ? await socialPostsService.saveSlideReel(post, slides, {
            audioMode: mode,
            audio: form.audio,
            music: form.music || null,
          })
        : await socialPostsService.saveReel(post, form, {
            audioMode: mode,
          });
    setBusy(null);
    if (result.error || !result.data) {
      const field =
        typeof result.details?.field === "string" ? result.details.field : null;
      if (field) setServerErrors({ [field]: result.error || "Check this" });
      setMessage(errorText(result));
      if (result.code === "REVISION_CONFLICT") {
        const fresh = await socialPostsService.get(post.postId);
        if (fresh.data) onChanged(fresh.data);
      }
      return;
    }
    const reel = result.data.reel;
    watchIfRendering(result.data);
    if (reel) {
      // Show what the server chose (Automatic may have picked a track).
      savedRef.current = reel.config;
      setForm(reel.config);
      setAudio(reel.audio);
      setMode(savedAudioMode(reel));
      savedSlidesRef.current = reel.slides.draft;
      setSlides(reel.slides.draft);
    }
    const [text, tone] = reelSaveMessage(reel, {
      reapprove: approvedOrScheduled,
    });
    showToast(text, tone);
    onChanged(result.data);
  };

  // Post as a picture, no video. 9:16 Reel artwork gets a 4:5 version on
  // the server (Instagram feed pictures can't be 9:16); the original is kept
  // for a Reel later.
  const removeReel = async () => {
    const ok = await run(
      "remove",
      () => socialPostsService.usePicture(post),
      "Ready as a picture post. Approve it to publish.",
    );
    if (ok) {
      setForm(DEFAULT_REEL_CONFIG);
      setAudio(null);
      setOpen(false);
    }
  };

  // Single picture ⇄ slides (each keeps its settings for the way back).
  const switchMode = async (target: "single" | "slides") => {
    const ok = await run(
      "switch",
      () => socialPostsService.setReelMode(post, target),
      target === "slides"
        ? "Back to slides. The video is being made again."
        : "Now a single-picture Reel. The video is being made again.",
    );
    if (ok) setServerErrors({});
  };

  if (!open) {
    if (!canEdit || !post.platforms.includes("instagram")) return null;
    return (
      <LiquidPanel className="mt-4 flex flex-wrap items-center justify-between gap-3 p-3">
        <p className="text-sm text-white/70">
          {post.needsFeedPicture
            ? "This artwork is 9:16 (made for a Reel). Make a Reel with audio, or post it as a picture now: a 4:5 version is made with the whole artwork, no video."
            : post.reelArtwork
              ? "Posting as a 4:5 picture. A Reel uses the full 9:16 artwork again."
              : "Turn this picture into a 9:16 Instagram Reel with music or a voice-over."}
        </p>
        <div className="flex flex-wrap gap-2">
          {post.needsFeedPicture && (
            <LiquidButton
              type="button"
              variant="primary"
              disabled={busy !== null}
              requestState={busy === "remove" ? "loading" : "idle"}
              loadingLabel="Making the picture…"
              onClick={() => void removeReel()}
            >
              <ImageIcon className="h-4 w-4" aria-hidden="true" />
              Post as a picture (no video)
            </LiquidButton>
          )}
          <LiquidButton
            type="button"
            variant="soft"
            onClick={() => setOpen(true)}
          >
            <Clapperboard className="h-4 w-4" aria-hidden="true" />
            Make a Reel
          </LiquidButton>
        </div>
        {message && <p className="w-full text-sm text-rose-300">{message}</p>}
      </LiquidPanel>
    );
  }

  // A finished video imported through MCP: shown as it is. The server never
  // renders it again, so there are no Reel settings, Generate video or
  // Render again here; a new video comes in the same way (it removes the
  // approval). Caption, approval and publishing work as for any Reel.
  // The branding overlay switch picks between the stored versions (with or
  // without the server's logo + aquakart.co.in); the player always shows the
  // version in use, which is the one published.
  const external = post.reel?.external || null;
  if (external) {
    const overlay = external.overlay;
    const lockedStatus =
      post.status === "publishing" || post.status === "published";
    const overlayDisabled =
      !canEdit || !overlay.available || lockedStatus || busy !== null;
    const overlayHint = !overlay.available
      ? overlay.error?.message
        ? `Can't be switched: ${overlay.error.message}`
        : "Can't be switched: only one version of this video exists."
      : lockedStatus
        ? "The video can't change once it is being published."
        : approvedOrScheduled
          ? "Switching changes the published video: the post goes back to draft for approval."
          : "Switching changes the published video; nothing is rendered again.";
    const toggleOverlay = (enabled: boolean) =>
      void run(
        "overlay",
        () => socialPostsService.setReelOverlay(post, enabled),
        enabled
          ? "Logo overlay on. The preview shows the video that will be published."
          : "Logo overlay off. The preview shows the video that will be published.",
      );
    return (
      <LiquidPanel className="mt-4 space-y-3 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <Clapperboard className="h-4 w-4" aria-hidden="true" />
            Instagram Reel
          </h3>
          <LiquidBadge className="bg-fuchsia-500/20 text-fuchsia-200">
            Imported video
            {external.client ? ` · ${external.client}` : ""}
          </LiquidBadge>
        </div>
        <p className="text-sm text-white/70">
          A finished video sent in through MCP
          {external.importedAt ? ` on ${istLabel(external.importedAt)}` : ""}.
          {external.preBranded
            ? " It already carries the Aquakart logo"
            : " The server checked it"}
          {external.keptAsUploaded
            ? " and it is published exactly as uploaded"
            : ""}
          ; it isn't rendered again here. Edit the caption, approve, then
          publish or schedule as usual.
        </p>
        <div className="space-y-1 rounded-lg border border-white/10 px-3 py-2">
          <LiquidCheckbox
            checked={overlay.enabled}
            disabled={overlayDisabled}
            onChange={(event) => toggleOverlay(event.target.checked)}
            label={
              <span className="text-sm text-white">
                Add the Aquakart logo + aquakart.co.in overlay
                {busy === "overlay" ? " · switching…" : ""}
              </span>
            }
          />
          <p className="min-h-[2.5rem] text-xs text-white/55">{overlayHint}</p>
        </div>
        {message && <p className="text-sm text-rose-300">{message}</p>}
        {external.replacedAt && (
          <p className="text-sm text-amber-200">
            The video was replaced {istLabel(external.replacedAt)}; it needs
            approval again.
          </p>
        )}
        {video ? (
          <div className="space-y-2">
            <ReelVideoPlayer
              src={video.url}
              poster={post.image?.imageUrl}
              title={post.title}
              downloadName={`${slug(post.title)}.mp4`}
            />
            <p className="text-xs text-white/50">{videoSpecs(video)}</p>
          </div>
        ) : (
          <p className="text-sm text-rose-200">
            The imported video is missing. Send it in again.
          </p>
        )}
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          {external.category && (
            <>
              <dt className="text-white/50">Category</dt>
              <dd className="text-white/80">{external.category}</dd>
            </>
          )}
          {external.language && (
            <>
              <dt className="text-white/50">Language</dt>
              <dd className="text-white/80">{external.language}</dd>
            </>
          )}
          {external.audio && (
            <>
              <dt className="text-white/50">Audio</dt>
              <dd className="text-white/80">
                {EXTERNAL_AUDIO_LABELS[external.audio]}
              </dd>
            </>
          )}
          <dt className="text-white/50">Branding</dt>
          <dd className="text-white/80">
            {[
              external.preBranded ? "the video's own Aquakart logo" : null,
              overlay.enabled
                ? "server overlay: official logo + aquakart.co.in"
                : "no server overlay",
            ]
              .filter(Boolean)
              .join(" · ")}
          </dd>
        </dl>
        {(external.variants.original ||
          external.variants.plain ||
          external.variants.branded) && (
          <details className="text-xs text-white/70">
            <summary className="cursor-pointer select-none text-white/60 hover:text-white">
              Stored versions
            </summary>
            <ul className="mt-2 space-y-1">
              {(["original", "plain", "branded"] as const).map((key) => {
                const version = external.variants[key];
                if (!version) return null;
                const inUse = Boolean(video && video.url === version.url);
                return (
                  <li
                    key={key}
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span>
                      <span className="font-semibold text-white/85">
                        {VERSION_LABELS[key]}
                      </span>
                      {[
                        version.width && version.height
                          ? ` · ${version.width}×${version.height}`
                          : null,
                        sizeLabel(version.bytes)
                          ? ` · ${sizeLabel(version.bytes)}`
                          : null,
                        inUse
                          ? " · published"
                          : version.publishable
                            ? null
                            : " · kept, not published",
                      ]
                        .filter(Boolean)
                        .join("")}
                    </span>
                    <a
                      href={version.url}
                      target="_blank"
                      rel="noreferrer"
                      download={`${slug(post.title)}-${key}.mp4`}
                      className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Download
                    </a>
                  </li>
                );
              })}
            </ul>
          </details>
        )}
      </LiquidPanel>
    );
  }

  const status = render?.status || null;
  const working = status === "queued" || status === "rendering";
  const audioLength = audio?.durationSec ?? 0;
  const selection = clip ? { start: clip.startSec, end: clip.endSec } : null;
  const clipLength = clip ? round2(clip.endSec - clip.startSec) : 0;
  const readOnly = !canEdit || busy !== null || slidesBusy;

  return (
    <LiquidPanel className="mt-4 space-y-4 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-bold text-white">
          <Clapperboard className="h-4 w-4" aria-hidden="true" />
          Instagram Reel
          {slideMode && slides ? ` · ${slides.slides.length} slides` : ""}
        </h3>
        {status && (
          <LiquidBadge className={RENDER_CLASSES[status] || ""}>
            {RENDER_LABELS[status]}
          </LiquidBadge>
        )}
      </div>
      {canEdit && slideInfo?.available && (
        <div
          role="group"
          aria-label="Reel type"
          className="flex flex-wrap items-center gap-2"
        >
          <LiquidButton
            type="button"
            variant={slideMode ? "ghost" : "primary"}
            aria-pressed={!slideMode}
            disabled={readOnly || !slideMode}
            requestState={busy === "switch" && slideMode ? "loading" : "idle"}
            loadingLabel="Switching…"
            onClick={() => setSwitchTo("single")}
          >
            <ImageIcon className="h-4 w-4" aria-hidden="true" />
            Single picture
          </LiquidButton>
          <LiquidButton
            type="button"
            variant={slideMode ? "primary" : "ghost"}
            aria-pressed={slideMode}
            disabled={readOnly || slideMode}
            requestState={busy === "switch" && !slideMode ? "loading" : "idle"}
            loadingLabel="Switching…"
            onClick={() => setSwitchTo("slides")}
          >
            <GalleryHorizontal className="h-4 w-4" aria-hidden="true" />
            Slides
          </LiquidButton>
        </div>
      )}

      {/* --- the rendered video --- */}
      {isReel && status === "waiting_audio" && (
        <p className="text-sm text-amber-200">
          This Reel is waiting for audio because silent Reels are switched off
          in Blog Automation → Settings. Add a track, switch silent Reels on, or
          choose "No audio"; the video renders by itself once one of these is
          done. The picture, caption and SEO are ready.
        </p>
      )}
      {isReel && working && (
        <p className="text-sm text-white/70">
          The video is being made on the server (usually under a minute). You
          can close this drawer; it keeps going.
          {render?.attempts ? ` Attempt ${render.attempts}.` : ""}
          {render?.nextAttemptAt
            ? ` Next try ${istLabel(render.nextAttemptAt)}.`
            : ""}
          {render?.profile && render.profile !== "standard"
            ? ` Profile: ${profileLabel(render.profile)}.`
            : ""}
        </p>
      )}
      {isReel && post.reel?.audioNote && !clip && (
        <p className="text-sm text-white/70">{post.reel.audioNote}</p>
      )}
      {isReel && status === "failed" && (
        <div className="space-y-2 text-sm text-rose-200">
          <p>
            The video couldn't be made
            {render?.error
              ? `: ${render.error.message || render.error.code}`
              : "."}
          </p>
          {render?.validation && !render.validation.ok && (
            <ul className="list-disc pl-5 text-xs text-rose-200/90">
              {render.validation.problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          )}
          {canEdit && (
            <LiquidButton
              type="button"
              variant="soft"
              disabled={busy !== null}
              requestState={busy === "rerender" ? "loading" : "idle"}
              loadingLabel="Queuing…"
              onClick={() =>
                void run(
                  "rerender",
                  () => socialPostsService.rerenderReel(post),
                  "Queued again.",
                )
              }
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Render again
            </LiquidButton>
          )}
        </div>
      )}
      {video && status === "ready" && (
        <div className="space-y-2">
          {dirty && (
            <p className="text-sm text-amber-200">
              This is the video for the saved settings. Generate the video to
              see your changes.
            </p>
          )}
          <ReelVideoPlayer
            src={video.url}
            poster={post.image?.imageUrl}
            title={post.title}
            downloadName={`${slug(post.title)}.mp4`}
          />
          <p className="text-xs text-white/50">{videoSpecs(video)}</p>
          {render?.music && (
            <p
              className={`break-words text-xs ${
                render.music.state === "mixed"
                  ? "text-emerald-200"
                  : "text-amber-200"
              }`}
            >
              {musicResultLine(render.music)}
              {render.music.state === "mixed" &&
              render.music.track?.licence?.attributionRequired
                ? ` · Credit: ${render.music.track.licence.attributionText || "required by the licence"}`
                : ""}
              {render.music.state === "silent" &&
              render.music.problems.length > 0
                ? ` (${render.music.problems.join("; ")})`
                : ""}
            </p>
          )}
        </div>
      )}

      {/* --- audio --- */}
      <section className="space-y-3">
        <LiquidSelect
          label="Audio"
          value={mode}
          disabled={readOnly}
          onChange={(e) => changeMode(e.target.value as AudioMode)}
        >
          {AUDIO_MODES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </LiquidSelect>
        <p className="text-xs text-white/50">
          {AUDIO_MODES.find((m) => m.id === mode)?.hint}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex min-w-0 items-center gap-2 text-sm text-white/80">
            <Music className="h-4 w-4 shrink-0" aria-hidden="true" />
            {clip && audio ? (
              <span className="min-w-0 break-words">
                {audio.title}
                {audio.missing ? " (removed from the library)" : ""}
                {audioLength ? ` · ${clockTime(audioLength)}` : ""}
              </span>
            ) : aureonPick ? (
              <span className="min-w-0 break-words">
                {[
                  aureonPick.title || aureonTrack?.title || "Aureon track",
                  aureonPick.artist || aureonTrack?.artist,
                ]
                  .filter(Boolean)
                  .join(" — ")}
                {" · Aureon Music"}
              </span>
            ) : (
              <span>
                {mode === "none"
                  ? "No audio (silent Reel)"
                  : mode === "automatic"
                    ? "Picked when the video is generated"
                    : "No track chosen yet"}
              </span>
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <LiquidButton
              type="button"
              variant="soft"
              disabled={busy !== null}
              onClick={() => setLibraryOpen(true)}
            >
              <Library className="h-4 w-4" aria-hidden="true" />
              {clip || aureonPick ? "Change audio" : "Add audio"}
            </LiquidButton>
            {(clip || aureonPick) && canEdit && (
              <LiquidButton
                type="button"
                variant="ghost"
                disabled={readOnly}
                onClick={() => changeMode("none")}
              >
                No audio
              </LiquidButton>
            )}
          </div>
        </div>
        {mode === "automatic" && post.reel?.audioPick && clip && (
          <p className="text-xs text-white/50">
            Picked automatically
            {post.reel.audioPick.reasons.length
              ? `: ${post.reel.audioPick.reasons.join(" · ")}`
              : "."}
          </p>
        )}
        {needsTrack && (
          <p className="text-xs text-amber-200">
            Choose a track in the Audio Library, or switch to Automatic or No
            audio.
          </p>
        )}
        {errors["audio.audioId"] && (
          <p className="text-xs text-rose-300">{errors["audio.audioId"]}</p>
        )}

        {aureonPick && (
          <div className="space-y-3">
            {aureonTrack?.trackId === aureonPick.trackId && (
              <p className="break-words text-xs text-white/50">
                {licenceLine(aureonTrack.licence)}
                {aureonTrack.durationSec !== null
                  ? ` · ${clockTime(aureonTrack.durationSec)}`
                  : ""}
              </p>
            )}
            {aureonTrack?.trackId === aureonPick.trackId &&
              aureonTrack.previewUrl && (
                <AudioPlayer
                  url={aureonTrack.previewUrl}
                  title={aureonTrack.title}
                  compact
                />
              )}
            <div className="grid gap-3 sm:grid-cols-2">
              <LiquidInput
                label="Start in the track (seconds, empty = Aureon picks)"
                type="number"
                min={0}
                step={0.5}
                value={aureonPick.startSec ?? ""}
                disabled={readOnly}
                onChange={(e) =>
                  setMusic({
                    startSec:
                      e.target.value.trim() === ""
                        ? null
                        : round2(Math.max(0, numberOf(e.target.value, 0))),
                  })
                }
              />
              <LiquidRange
                label="Music volume"
                valueLabel={`${Math.round(aureonPick.volume * 100)}%`}
                min={10}
                max={200}
                step={5}
                value={Math.round(aureonPick.volume * 100)}
                disabled={readOnly}
                onChange={(e) =>
                  setMusic({ volume: round2(Number(e.target.value) / 100) })
                }
              />
            </div>
            <p className="text-xs text-white/50">
              The video is made silent first; Aureon then adds this track to the
              same video (it repeats to fill the Reel and fades out at the end).
              If that fails, the silent video is kept.
            </p>
          </div>
        )}

        {clip && audio && !audio.missing && audio.playbackUrl && (
          <>
            <AudioPlayer
              url={audio.playbackUrl}
              title={audio.title}
              selection={selection}
              segmentLength={Math.min(
                form.durationSec,
                audioLength || form.durationSec,
              )}
              loop={clip.loop}
              onSelectionChange={
                canEdit
                  ? (start, end) =>
                      setClip({ startSec: round2(start), endSec: round2(end) })
                  : undefined
              }
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <LiquidInput
                label={errors["audio.startSec"] || "Start (seconds)"}
                type="number"
                min={0}
                step={0.1}
                value={clip.startSec}
                disabled={readOnly}
                aria-invalid={Boolean(errors["audio.startSec"])}
                onChange={(e) =>
                  setClip({ startSec: round2(numberOf(e.target.value, 0)) })
                }
              />
              <LiquidInput
                label={errors["audio.endSec"] || "End (seconds)"}
                type="number"
                min={0}
                max={audioLength || undefined}
                step={0.1}
                value={clip.endSec}
                disabled={readOnly}
                aria-invalid={Boolean(errors["audio.endSec"])}
                onChange={(e) =>
                  setClip({ endSec: round2(numberOf(e.target.value, 0)) })
                }
              />
              <LiquidRange
                label="Volume"
                valueLabel={`${Math.round(clip.volume * 100)}%`}
                min={0}
                max={MAX_VOLUME * 100}
                step={5}
                value={Math.round(clip.volume * 100)}
                disabled={readOnly}
                onChange={(e) =>
                  setClip({ volume: round2(Number(e.target.value) / 100) })
                }
              />
              <LiquidCheckbox
                checked={clip.loop}
                disabled={readOnly}
                wrapperClassName="self-end"
                onChange={(e) => setClip({ loop: e.target.checked })}
                label="Repeat the selection to fill the video"
              />
              <LiquidRange
                label="Fade in"
                valueLabel={`${clip.fadeInSec.toFixed(1)} s`}
                min={0}
                max={MAX_FADE}
                step={0.5}
                value={clip.fadeInSec}
                disabled={readOnly}
                onChange={(e) => setClip({ fadeInSec: Number(e.target.value) })}
              />
              <LiquidRange
                label="Fade out"
                valueLabel={`${clip.fadeOutSec.toFixed(1)} s`}
                min={0}
                max={MAX_FADE}
                step={0.5}
                value={clip.fadeOutSec}
                disabled={readOnly}
                onChange={(e) =>
                  setClip({ fadeOutSec: Number(e.target.value) })
                }
              />
            </div>
            {!clip.loop && clipLength > 0 && clipLength < form.durationSec && (
              <p className="text-xs text-white/60">
                The selection ({clipLength} s) is shorter than the video (
                {form.durationSec} s); the rest is silent unless you tick
                Repeat.
              </p>
            )}
            {clipLength > form.durationSec && (
              <p className="text-xs text-white/60">
                The selection is longer than the video; it stops at{" "}
                {form.durationSec} s.
              </p>
            )}
          </>
        )}
      </section>

      {/* --- slides (multi-slide Reel) --- */}
      {slideMode && slides ? (
        <>
          <SlideReelPanel
            post={post}
            draft={slides}
            onDraftChange={(next) => {
              setSlides(next);
              setServerErrors({});
            }}
            errors={errors}
            readOnly={readOnly}
            canEdit={canEdit}
            photos={slideInfo?.photos === true}
            onBusyChange={setSlidesBusy}
            onPostChanged={(fresh, keep) => {
              const freshSlides = fresh.reel?.slides.draft || null;
              savedSlidesRef.current = freshSlides;
              setSlides(keep);
              onChanged(fresh);
            }}
          />
          <p className="text-xs text-white/50">
            1080×1920 at 30 fps, H.264. The app draws every word in the brand
            fonts and places the real Aquakart logo in the same spot on every
            slide; the pictures are photographs only. Audio is optional: without
            it the Reel is silent. Instagram&apos;s cover is the first slide
            once its text has appeared.
          </p>
        </>
      ) : (
        <>
          {/* --- video settings --- */}
          <section className="grid gap-3 sm:grid-cols-2">
            <LiquidRange
              label={errors.durationSec || "Length"}
              valueLabel={`${form.durationSec} s`}
              min={MIN_DURATION}
              max={MAX_DURATION}
              step={1}
              value={form.durationSec}
              disabled={readOnly}
              wrapperClassName="sm:col-span-2"
              onChange={(e) =>
                setForm((f) => ({ ...f, durationSec: Number(e.target.value) }))
              }
            />
            <LiquidSelect
              label="Motion"
              value={form.effect}
              disabled={readOnly}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  effect: e.target.value as ReelConfig["effect"],
                }))
              }
            >
              {REEL_EFFECTS.map((effect) => (
                <option key={effect.id} value={effect.id}>
                  {effect.label}
                </option>
              ))}
            </LiquidSelect>
            <LiquidSelect
              label="Background around the picture"
              value={form.background}
              disabled={readOnly}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  background: e.target.value as ReelConfig["background"],
                }))
              }
            >
              {REEL_BACKGROUNDS.map((bg) => (
                <option key={bg.id} value={bg.id}>
                  {bg.label}
                </option>
              ))}
            </LiquidSelect>
            <LiquidCheckbox
              checked={form.fadeVideo}
              disabled={readOnly}
              onChange={(e) =>
                setForm((f) => ({ ...f, fadeVideo: e.target.checked }))
              }
              label="Fade in from black and out at the end"
            />
          </section>
          <p className="text-xs text-white/50">
            1080×1920 at 30 fps, H.264 (Instagram's Reel spec); sound is AAC 48
            kHz when there is audio. A silent Reel carries a silent track or no
            audio stream (Blog Automation → Settings). The whole picture is
            kept; the background fills the rest of the 9:16 frame.
          </p>
        </>
      )}

      {message && <p className="text-sm text-rose-300">{message}</p>}

      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <LiquidButton
            type="button"
            variant="primary"
            disabled={
              busy !== null ||
              Object.keys(localErrors).length > 0 ||
              needsTrack ||
              (!dirty && status !== null && status !== "failed")
            }
            requestState={busy === "generate" ? "loading" : "idle"}
            loadingLabel="Saving…"
            onClick={() =>
              approvedOrScheduled && dirty
                ? setConfirm("generate")
                : void generate()
            }
          >
            <Clapperboard className="h-4 w-4" aria-hidden="true" />
            {isReel ? "Generate video" : "Save and generate video"}
          </LiquidButton>
          {isReel && dirty && saved && (
            <LiquidButton
              type="button"
              variant="ghost"
              disabled={busy !== null}
              onClick={() => {
                setForm(saved);
                setAudio(post.reel?.audio || null);
                setMode(savedMode);
                setSlides(savedSlides);
                setServerErrors({});
              }}
            >
              Undo changes
            </LiquidButton>
          )}
          {isReel ? (
            <LiquidButton
              type="button"
              variant="ghost"
              disabled={busy !== null}
              requestState={busy === "remove" ? "loading" : "idle"}
              loadingLabel="Switching…"
              onClick={() => setConfirm("remove")}
            >
              <ImageIcon className="h-4 w-4" aria-hidden="true" />
              Post as a picture (no video)
            </LiquidButton>
          ) : (
            <LiquidButton
              type="button"
              variant="ghost"
              disabled={busy !== null}
              onClick={() => {
                setForm(DEFAULT_REEL_CONFIG);
                setAudio(null);
                setMode("automatic");
                setOpen(false);
              }}
            >
              Cancel
            </LiquidButton>
          )}
        </div>
      )}

      <AudioLibraryDrawer
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        canManage={canEdit}
        selectedId={clip?.audioId || null}
        onPick={canEdit ? pickAudio : undefined}
        topic={post.campaign?.topic || post.title}
        onPickAureon={canEdit ? pickAureon : undefined}
        selectedTrackId={aureonPick?.trackId || null}
        postId={post.postId}
        durationSec={
          slideMode && slides
            ? Math.ceil(slidesLength(slides))
            : form.durationSec
        }
      />

      <JobConfirmDialog
        open={confirm === "generate"}
        title="Make a new video?"
        message={
          post.publishSchedule?.state === "scheduled"
            ? "Changing the Reel removes its approval and cancels the scheduled publish. Approve and schedule it again once the new video is ready."
            : "Changing the Reel removes its approval. Approve it again once the new video is ready."
        }
        confirmLabel="Generate video"
        tone="warning"
        onConfirm={() => {
          setConfirm(null);
          void generate();
        }}
        onCancel={() => setConfirm(null)}
      />
      <JobConfirmDialog
        open={switchTo !== null}
        title={
          switchTo === "slides"
            ? "Use the slides again?"
            : "Use a single picture instead of slides?"
        }
        message={[
          switchTo === "slides"
            ? "The Reel goes back to its slides (as last saved) and the video is made again."
            : "The Reel shows the single 9:16 picture and the video is made again. The slides are kept; you can switch back.",
          dirty ? "Unsaved changes here are dropped." : "",
          approvedOrScheduled
            ? "The approval (and any schedule) is removed; approve it again once the new video is ready."
            : "",
        ]
          .filter(Boolean)
          .join(" ")}
        confirmLabel={
          switchTo === "slides" ? "Use slides" : "Use a single picture"
        }
        tone="warning"
        onConfirm={() => {
          const target = switchTo;
          setSwitchTo(null);
          if (target) void switchMode(target);
        }}
        onCancel={() => setSwitchTo(null)}
      />
      <JobConfirmDialog
        open={confirm === "remove"}
        title="Post as a picture instead?"
        message="The Reel settings and any video are removed and the post goes out as a picture (9:16 artwork gets a 4:5 version with the whole artwork; the original is kept for a Reel later). An approval or schedule is removed too, so approve it again."
        confirmLabel="Post as a picture"
        tone="warning"
        onConfirm={() => {
          setConfirm(null);
          void removeReel();
        }}
        onCancel={() => setConfirm(null)}
      />
    </LiquidPanel>
  );
}
