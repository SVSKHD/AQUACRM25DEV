import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Link2,
  Music,
  Pencil,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import SidebarDialog from "../../ui/SidebarDialog";
import {
  LiquidBadge,
  LiquidButton,
  LiquidCheckbox,
  LiquidFileButton,
  LiquidInput,
  LiquidPanel,
  LiquidSelect,
  LiquidTextarea,
  SidebarRequestBanner,
} from "../../ui/liquid";
import { useToast } from "../../Toast";
import JobConfirmDialog from "../jobs/JobConfirmDialog";
import AudioPlayer from "./AudioPlayer";
import AudioStoragePanel from "./AudioStoragePanel";
import AureonMusicPanel from "./AureonMusicPanel";
import {
  socialPostsService,
  uploadToStorage,
  type AudioDetails,
} from "../../../services/socialPostsService";
import {
  AUDIO_ACCEPT,
  AUDIO_CATEGORIES,
  REEL_ERRORS,
  audioCategoryLabel,
  clockTime,
  megabytes,
  type SocialAudio,
} from "../../../utils/socialReels";
import type { AudioRecommendation } from "../../../utils/socialV2";
import type { AureonStatus, AureonTrack } from "../../../utils/aureonMusic";

// Audio Library: licensed music and voice-overs for Reels. Upload: the file
// goes straight from the browser to media storage with a one-time signed
// ticket; the server checks it with FFprobe, dedupes by SHA-256 and keeps a
// permanent copy on Aureon. Import: the server downloads a licensed track
// from a trusted https link. Playback is a native player (AudioPlayer) on a
// short-lived signed link; no storage paths reach the browser. Opened from
// the Reel editor ("pick" mode adds "Use this audio" and tracks recommended
// for the post's topic) or on its own.

const categoryLabel = audioCategoryLabel;

const tagsFromText = (text: string) =>
  Array.from(
    new Set(
      text
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
    ),
  ).slice(0, 12);

const titleFromFile = (name: string) =>
  name
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);

type Draft = Omit<AudioDetails, "tags"> & {
  licenceConfirmed: boolean;
  tagsText: string;
};
const EMPTY_DRAFT: Draft = {
  title: "",
  category: "instrumental",
  artist: "",
  licence: "",
  notes: "",
  tagsText: "",
  licenceConfirmed: false,
};
const detailsOf = ({ licenceConfirmed: _c, tagsText, ...rest }: Draft) => ({
  ...rest,
  title: rest.title.trim(),
  tags: tagsFromText(tagsText),
});

const errorText = (result: { error?: string; code?: string }) =>
  (result.code && REEL_ERRORS[result.code]) ||
  result.error ||
  "That didn't work.";

export default function AudioLibraryDrawer({
  open,
  onClose,
  canManage,
  selectedId = null,
  onPick,
  topic = "",
  onPickAureon,
  selectedTrackId = null,
  postId,
  durationSec,
}: {
  open: boolean;
  onClose: () => void;
  canManage: boolean;
  selectedId?: string | null;
  onPick?: (audio: SocialAudio) => void;
  /** The post's topic, for "Recommended for this post" in pick mode. */
  topic?: string;
  /** Reel editor: use an Aureon Music track (start from its best part). */
  onPickAureon?: (track: AureonTrack, startSec: number | null) => void;
  selectedTrackId?: string | null;
  postId?: string;
  durationSec?: number;
}) {
  const { showToast } = useToast();
  // Aureon Music (direct API): null until checked; "missing" on servers
  // without it (the tab hides).
  const [aureon, setAureon] = useState<AureonStatus | "missing" | null>(null);
  const [aureonChecking, setAureonChecking] = useState(false);
  const [view, setView] = useState<"aureon" | "library" | null>(null);
  const checkAureon = useCallback(async () => {
    setAureonChecking(true);
    const result = await socialPostsService.aureonStatus();
    setAureonChecking(false);
    const status: AureonStatus | "missing" = result.data || "missing";
    if (result.error && result.status !== 404 && result.status !== 403) {
      // The route exists but failed: keep the tab, show the reason.
      setAureon({
        configured: false,
        ok: false,
        code: result.code || "UNAVAILABLE",
        message: result.error,
        baseUrl: null,
        cloudflareAccess: false,
        timeoutSec: null,
        health: null,
        trackCount: null,
        queue: {},
        workerAlive: null,
        aureonCode: null,
        httpStatus: result.status ?? null,
        checkedAt: null,
        active: false,
        settings: null,
      });
      return;
    }
    setAureon(status);
    // First answer picks the view: Aureon when it is set up.
    setView(
      (current) =>
        current ??
        (status !== "missing" && status.configured ? "aureon" : "library"),
    );
  }, []);
  useEffect(() => {
    if (open) void checkAureon();
  }, [open, checkAureon]);
  const aureonShown = aureon !== null && aureon !== "missing";
  const shownView = aureonShown ? view || "library" : "library";
  const [audio, setAudio] = useState<SocialAudio[]>([]);
  const [maxBytes, setMaxBytes] = useState(25 * 1024 * 1024);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [previewId, setPreviewId] = useState<string | null>(null);

  const [recommended, setRecommended] = useState<AudioRecommendation[]>([]);

  // upload / import
  const [file, setFile] = useState<File | null>(null);
  const [linkMode, setLinkMode] = useState(false);
  const [link, setLink] = useState("");
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [progress, setProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // edit / remove
  const [editing, setEditing] = useState<SocialAudio | null>(null);
  const [editDraft, setEditDraft] = useState<Draft>(EMPTY_DRAFT);
  const [busy, setBusy] = useState<string | null>(null);
  const [removing, setRemoving] = useState<SocialAudio | null>(null);
  const [inUse, setInUse] = useState<{ title: string; posts: string[] } | null>(
    null,
  );

  const load = useCallback(async () => {
    setLoading(true);
    const result = await socialPostsService.listAudio();
    setLoading(false);
    if (result.error || !result.data) {
      setError(
        result.status === 404
          ? "The Audio Library isn't available on the server yet."
          : errorText(result),
      );
      return;
    }
    setError(null);
    setAudio(result.data.audio);
    setMaxBytes(result.data.maxBytes);
  }, []);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  // Recommendations only matter when picking audio for a post.
  useEffect(() => {
    if (!open || !onPick) return;
    let cancelled = false;
    void socialPostsService.audioRecommendations(topic).then((result) => {
      if (!cancelled) setRecommended(result.data?.slice(0, 3) || []);
    });
    return () => {
      cancelled = true;
    };
  }, [open, onPick, topic, audio.length]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return audio.filter(
      (a) =>
        (!category || a.category === category) &&
        words.every((w) =>
          `${a.title} ${a.artist} ${a.notes} ${a.tags.join(" ")}`
            .toLowerCase()
            .includes(w),
        ),
    );
  }, [audio, category, query]);

  const chooseFile = (picked: File | null) => {
    setUploadError(null);
    if (!picked) return;
    if (picked.size > maxBytes) {
      setUploadError(
        `${picked.name} is ${megabytes(picked.size)}; the limit is ${megabytes(maxBytes)}.`,
      );
      return;
    }
    setFile(picked);
    setLinkMode(false);
    setDraft((d) => ({ ...d, title: d.title || titleFromFile(picked.name) }));
  };

  const resetUpload = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setFile(null);
    setLinkMode(false);
    setLink("");
    setDraft(EMPTY_DRAFT);
    setProgress(null);
    setUploadError(null);
  };

  const upload = async () => {
    if (!file) return;
    if (draft.title.trim().length < 2) {
      setUploadError("Give the audio a title.");
      return;
    }
    if (!draft.licenceConfirmed) {
      setUploadError(REEL_ERRORS.LICENCE_REQUIRED);
      return;
    }
    setUploadError(null);
    setProgress(0);
    const ticket = await socialPostsService.audioUploadTicket();
    if (ticket.error || !ticket.data) {
      setProgress(null);
      setUploadError(errorText(ticket));
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    const sent = await uploadToStorage(ticket.data, file, {
      onProgress: (fraction) => setProgress(Math.min(0.95, fraction * 0.95)),
      signal: controller.signal,
    });
    abortRef.current = null;
    if (!sent.ok) {
      setProgress(null);
      setUploadError(sent.error);
      return;
    }
    const saved = await socialPostsService.registerAudio(
      ticket.data.publicId,
      detailsOf(draft),
    );
    setProgress(null);
    added(saved);
  };

  // Shared end of upload and import: same track twice → the existing one.
  const added = (saved: {
    data?: SocialAudio;
    error?: string;
    code?: string;
  }) => {
    if (saved.error || !saved.data) {
      setUploadError(errorText(saved));
      return;
    }
    showToast(`"${saved.data.title}" is in the library.`, "success");
    const item = saved.data;
    setAudio((list) => [
      item,
      ...list.filter((a) => a.audioId !== item.audioId),
    ]);
    resetUpload();
    setPreviewId(item.audioId);
  };

  const importLink = async () => {
    const url = link.trim();
    if (!/^https:\/\//i.test(url)) {
      setUploadError("Paste an https link to the audio file.");
      return;
    }
    if (draft.title.trim().length < 2) {
      setUploadError("Give the audio a title.");
      return;
    }
    if (!draft.licenceConfirmed) {
      setUploadError(REEL_ERRORS.LICENCE_REQUIRED);
      return;
    }
    setUploadError(null);
    setProgress(0.5);
    const saved = await socialPostsService.importAudio(url, detailsOf(draft));
    setProgress(null);
    added(saved);
  };

  const startEdit = (item: SocialAudio) => {
    setEditing(item);
    setEditDraft({
      title: item.title,
      category: item.category,
      artist: item.artist,
      licence: item.licence,
      notes: item.notes,
      tagsText: item.tags.join(", "),
      licenceConfirmed: true,
    });
  };

  const saveEdit = async () => {
    if (!editing) return;
    setBusy(`edit:${editing.audioId}`);
    const result = await socialPostsService.updateAudio(
      editing.audioId,
      detailsOf(editDraft),
    );
    setBusy(null);
    if (result.error || !result.data) {
      showToast(errorText(result), "error");
      return;
    }
    const updated = result.data;
    setAudio((list) =>
      list.map((a) => (a.audioId === updated.audioId ? updated : a)),
    );
    setEditing(null);
    showToast("Saved.", "success");
  };

  const remove = async (item: SocialAudio) => {
    setRemoving(null);
    setBusy(`remove:${item.audioId}`);
    const result = await socialPostsService.removeAudio(item.audioId);
    setBusy(null);
    if (result.error) {
      if (result.code === "AUDIO_IN_USE") {
        const posts = Array.isArray(result.details?.posts)
          ? (result.details.posts as { title?: unknown }[])
              .map((p) => (typeof p.title === "string" ? p.title : ""))
              .filter(Boolean)
          : [];
        setInUse({ title: item.title, posts });
        return;
      }
      showToast(errorText(result), "error");
      return;
    }
    setAudio((list) => list.filter((a) => a.audioId !== item.audioId));
    if (previewId === item.audioId) setPreviewId(null);
    showToast(`Removed "${item.title}".`, "success");
  };

  const uploading = progress !== null;
  const formOpen = file !== null || linkMode;

  return (
    <SidebarDialog
      open={open}
      onClose={onClose}
      busy={uploading}
      title="Audio Library"
      description="Licensed music and voice-overs for Reels. MP3, WAV, AAC or M4A."
      size="md"
      widthStorageKey="aquacrm:social-audio-width"
    >
      {aureonShown && (
        <div
          role="group"
          aria-label="Music source"
          className="mb-4 flex flex-wrap items-center gap-2"
        >
          <LiquidButton
            type="button"
            variant={shownView === "aureon" ? "primary" : "soft"}
            aria-pressed={shownView === "aureon"}
            onClick={() => setView("aureon")}
          >
            Aureon Music
          </LiquidButton>
          <LiquidButton
            type="button"
            variant={shownView === "library" ? "primary" : "soft"}
            aria-pressed={shownView === "library"}
            onClick={() => setView("library")}
          >
            Uploaded audio
          </LiquidButton>
        </div>
      )}

      {shownView === "aureon" && aureonShown && (
        <AureonMusicPanel
          status={aureon}
          refreshing={aureonChecking}
          onRefreshStatus={() => void checkAureon()}
          onPick={onPickAureon}
          selectedTrackId={selectedTrackId}
          postId={postId}
          durationSec={durationSec}
        />
      )}

      {shownView === "library" && (
        <>
          <SidebarRequestBanner
            state={error ? "error" : "idle"}
            message={error}
            title="Couldn't load the library"
          />

          {canManage && (
            <LiquidPanel className="mb-4 space-y-3 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <LiquidFileButton
                  id="social-audio-file"
                  variant="soft"
                  accept={AUDIO_ACCEPT}
                  disabled={uploading}
                  onChange={(event) => {
                    chooseFile(event.target.files?.[0] || null);
                    event.target.value = "";
                  }}
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {file ? "Choose another file" : "Upload audio"}
                </LiquidFileButton>
                {!formOpen && (
                  <LiquidButton
                    type="button"
                    variant="soft"
                    onClick={() => {
                      setUploadError(null);
                      setLinkMode(true);
                    }}
                  >
                    <Link2 className="h-4 w-4" aria-hidden="true" />
                    Import from a link
                  </LiquidButton>
                )}
                {file && (
                  <span className="min-w-0 break-all text-xs text-white/70">
                    {file.name} · {megabytes(file.size)}
                  </span>
                )}
              </div>
              {!formOpen && (
                <p className="text-xs text-white/60">
                  Only upload audio Aquakart has the right to use on Instagram
                  (bought or licensed for commercial use, or made by us). Up to{" "}
                  {megabytes(maxBytes)}.
                </p>
              )}
              {linkMode && (
                <LiquidInput
                  label="Link to the audio file (https, from a trusted site)"
                  value={link}
                  type="url"
                  maxLength={1000}
                  disabled={uploading}
                  placeholder="https://…/track.mp3"
                  onChange={(e) => setLink(e.target.value)}
                />
              )}
              {formOpen && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <LiquidInput
                      label="Title"
                      value={draft.title}
                      maxLength={120}
                      disabled={uploading}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, title: e.target.value }))
                      }
                    />
                    <LiquidSelect
                      label="Category"
                      value={draft.category}
                      disabled={uploading}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, category: e.target.value }))
                      }
                    >
                      {AUDIO_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </LiquidSelect>
                    <LiquidInput
                      label="Artist (optional)"
                      value={draft.artist}
                      maxLength={120}
                      disabled={uploading}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, artist: e.target.value }))
                      }
                    />
                    <LiquidInput
                      label="Licence (where it's from, licence id)"
                      value={draft.licence}
                      maxLength={300}
                      disabled={uploading}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, licence: e.target.value }))
                      }
                    />
                    <LiquidInput
                      label="Tags (comma separated, optional)"
                      value={draft.tagsText}
                      maxLength={300}
                      disabled={uploading}
                      placeholder="water, calm, kitchen"
                      wrapperClassName="sm:col-span-2"
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, tagsText: e.target.value }))
                      }
                    />
                  </div>
                  <LiquidCheckbox
                    checked={draft.licenceConfirmed}
                    disabled={uploading}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        licenceConfirmed: e.target.checked,
                      }))
                    }
                    label="Aquakart is licensed to use this audio commercially on Instagram."
                  />
                  {uploading && (
                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-white/10"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round((progress || 0) * 100)}
                    >
                      <div
                        className="h-full rounded-full bg-sky-400 transition-[width]"
                        style={{
                          width: `${Math.round((progress || 0) * 100)}%`,
                        }}
                      />
                    </div>
                  )}
                  {uploadError && (
                    <p className="text-sm text-rose-300">{uploadError}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <LiquidButton
                      type="button"
                      variant="primary"
                      disabled={uploading || !draft.licenceConfirmed}
                      requestState={uploading ? "loading" : "idle"}
                      loadingLabel={
                        linkMode
                          ? "Importing and checking…"
                          : (progress || 0) >= 0.95
                            ? "Checking the file…"
                            : "Uploading…"
                      }
                      onClick={() => void (linkMode ? importLink() : upload())}
                    >
                      Add to library
                    </LiquidButton>
                    <LiquidButton
                      type="button"
                      variant="ghost"
                      onClick={resetUpload}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      {uploading ? "Stop" : "Cancel"}
                    </LiquidButton>
                  </div>
                </>
              )}
              {!formOpen && uploadError && (
                <p className="text-sm text-rose-300">{uploadError}</p>
              )}
            </LiquidPanel>
          )}

          {canManage && <AudioStoragePanel onChanged={() => void load()} />}

          {onPick && recommended.length > 0 && (
            <LiquidPanel className="mb-4 space-y-2 p-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-white">
                <Sparkles
                  className="h-4 w-4 text-amber-300"
                  aria-hidden="true"
                />
                Recommended for this post
              </p>
              <ul className="space-y-2">
                {recommended.map((r) => (
                  <li
                    key={r.audio.audioId}
                    className="flex flex-wrap items-center gap-2 text-sm text-white/80"
                  >
                    <span className="min-w-0 flex-1 break-words">
                      {r.audio.title}
                      {r.reasons.length > 0 && (
                        <span className="block text-xs text-white/50">
                          {r.reasons.join(" · ")}
                        </span>
                      )}
                    </span>
                    <LiquidButton
                      type="button"
                      variant={
                        selectedId === r.audio.audioId ? "soft" : "primary"
                      }
                      disabled={selectedId === r.audio.audioId}
                      onClick={() => onPick(r.audio)}
                    >
                      {selectedId === r.audio.audioId ? "In use" : "Use"}
                    </LiquidButton>
                  </li>
                ))}
              </ul>
            </LiquidPanel>
          )}

          <div className="mb-3 flex flex-wrap items-center gap-2">
            {[{ id: "", label: "All" }, ...AUDIO_CATEGORIES].map((c) => (
              <LiquidButton
                key={c.id || "all"}
                type="button"
                variant={category === c.id ? "primary" : "soft"}
                aria-pressed={category === c.id}
                onClick={() => setCategory(c.id)}
              >
                {c.label}
              </LiquidButton>
            ))}
          </div>
          <LiquidInput
            aria-label="Search the library"
            placeholder="Search by title, artist, tags or notes"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            wrapperClassName="mb-3"
          />

          {!loading && !error && shown.length === 0 && (
            <p className="text-sm text-white/60">
              {audio.length
                ? "Nothing matches."
                : "The library is empty. Upload or import licensed audio to use in Reels."}
            </p>
          )}
          {loading && audio.length === 0 && (
            <p className="text-sm text-white/60">Loading…</p>
          )}

          <ul className="space-y-3">
            {shown.map((item) => {
              const isEditing = editing?.audioId === item.audioId;
              const selected = selectedId === item.audioId;
              return (
                <li key={item.audioId}>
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
                          {item.title}
                        </p>
                        <p className="text-xs text-white/60">
                          {[
                            item.artist,
                            item.durationSec !== null
                              ? clockTime(item.durationSec)
                              : null,
                            item.format?.toUpperCase(),
                            megabytes(item.bytes),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        {item.licence && (
                          <p className="break-words text-xs text-white/50">
                            Licence: {item.licence}
                          </p>
                        )}
                        <p className="text-xs text-white/50">
                          {[
                            item.storage.aureon
                              ? "Saved on Aureon"
                              : item.storage.cloudinary
                                ? "Cloudinary only"
                                : "No stored copy",
                            item.usageCount
                              ? `used ${item.usageCount}×`
                              : "not used yet",
                            item.tags.length ? item.tags.join(", ") : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <LiquidBadge className="shrink-0 bg-white/10 text-white/80">
                        {categoryLabel(item.category)}
                      </LiquidBadge>
                    </div>

                    {previewId === item.audioId && item.playbackUrl && (
                      <AudioPlayer
                        url={item.playbackUrl}
                        title={item.title}
                        compact
                      />
                    )}
                    {previewId === item.audioId && !item.playbackUrl && (
                      <p className="text-xs text-amber-200">
                        No playable copy of this track is available right now.
                        Check Audio storage.
                      </p>
                    )}

                    {isEditing && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <LiquidInput
                          label="Title"
                          value={editDraft.title}
                          maxLength={120}
                          onChange={(e) =>
                            setEditDraft((d) => ({
                              ...d,
                              title: e.target.value,
                            }))
                          }
                        />
                        <LiquidSelect
                          label="Category"
                          value={editDraft.category}
                          onChange={(e) =>
                            setEditDraft((d) => ({
                              ...d,
                              category: e.target.value,
                            }))
                          }
                        >
                          {AUDIO_CATEGORIES.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                          {!AUDIO_CATEGORIES.some(
                            (c) => c.id === editDraft.category,
                          ) && (
                            <option value={editDraft.category}>
                              {categoryLabel(editDraft.category)} (old category)
                            </option>
                          )}
                        </LiquidSelect>
                        <LiquidInput
                          label="Artist"
                          value={editDraft.artist}
                          maxLength={120}
                          onChange={(e) =>
                            setEditDraft((d) => ({
                              ...d,
                              artist: e.target.value,
                            }))
                          }
                        />
                        <LiquidInput
                          label="Licence"
                          value={editDraft.licence}
                          maxLength={300}
                          onChange={(e) =>
                            setEditDraft((d) => ({
                              ...d,
                              licence: e.target.value,
                            }))
                          }
                        />
                        <LiquidInput
                          label="Tags (comma separated)"
                          value={editDraft.tagsText}
                          maxLength={300}
                          wrapperClassName="sm:col-span-2"
                          onChange={(e) =>
                            setEditDraft((d) => ({
                              ...d,
                              tagsText: e.target.value,
                            }))
                          }
                        />
                        <LiquidTextarea
                          label="Notes"
                          value={editDraft.notes}
                          rows={2}
                          maxLength={500}
                          wrapperClassName="sm:col-span-2"
                          onChange={(e) =>
                            setEditDraft((d) => ({
                              ...d,
                              notes: e.target.value,
                            }))
                          }
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {onPick && !isEditing && (
                        <LiquidButton
                          type="button"
                          variant={selected ? "soft" : "primary"}
                          disabled={selected}
                          onClick={() => onPick(item)}
                        >
                          {selected ? "In use for this Reel" : "Use this audio"}
                        </LiquidButton>
                      )}
                      {!isEditing && (
                        <LiquidButton
                          type="button"
                          variant="soft"
                          onClick={() =>
                            setPreviewId((id) =>
                              id === item.audioId ? null : item.audioId,
                            )
                          }
                        >
                          {previewId === item.audioId
                            ? "Hide preview"
                            : "Preview"}
                        </LiquidButton>
                      )}
                      {canManage && isEditing && (
                        <>
                          <LiquidButton
                            type="button"
                            variant="primary"
                            requestState={
                              busy === `edit:${item.audioId}`
                                ? "loading"
                                : "idle"
                            }
                            loadingLabel="Saving…"
                            disabled={editDraft.title.trim().length < 2}
                            onClick={() => void saveEdit()}
                          >
                            Save
                          </LiquidButton>
                          <LiquidButton
                            type="button"
                            variant="ghost"
                            onClick={() => setEditing(null)}
                          >
                            Cancel
                          </LiquidButton>
                        </>
                      )}
                      {canManage && !isEditing && (
                        <>
                          <LiquidButton
                            type="button"
                            variant="ghost"
                            onClick={() => startEdit(item)}
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                            Edit
                          </LiquidButton>
                          <LiquidButton
                            type="button"
                            variant="ghost"
                            requestState={
                              busy === `remove:${item.audioId}`
                                ? "loading"
                                : "idle"
                            }
                            loadingLabel="Removing…"
                            onClick={() => setRemoving(item)}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                            Remove
                          </LiquidButton>
                        </>
                      )}
                    </div>
                  </LiquidPanel>
                </li>
              );
            })}
          </ul>

          {inUse && (
            <LiquidPanel className="mt-4 space-y-2 p-3 text-sm text-amber-200">
              <p>
                "{inUse.title}" is used by Reels that aren't published yet.
                Change their audio first:
              </p>
              {inUse.posts.length > 0 && (
                <ul className="list-disc pl-5">
                  {inUse.posts.map((title) => (
                    <li key={title}>{title}</li>
                  ))}
                </ul>
              )}
              <LiquidButton
                type="button"
                variant="ghost"
                onClick={() => setInUse(null)}
              >
                OK
              </LiquidButton>
            </LiquidPanel>
          )}
        </>
      )}

      <JobConfirmDialog
        open={removing !== null}
        title="Remove this audio?"
        message={`"${removing?.title || ""}" is removed from the library. Published Reels keep their sound.`}
        confirmLabel="Remove"
        tone="danger"
        onConfirm={() => removing && void remove(removing)}
        onCancel={() => setRemoving(null)}
      />
    </SidebarDialog>
  );
}
