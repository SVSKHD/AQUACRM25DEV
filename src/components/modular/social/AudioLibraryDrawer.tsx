import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Music, Pencil, Trash2, Upload, X } from "lucide-react";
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
import AudioWaveform from "./AudioWaveform";
import {
  socialPostsService,
  uploadToStorage,
  type AudioDetails,
} from "../../../services/socialPostsService";
import {
  AUDIO_ACCEPT,
  AUDIO_CATEGORIES,
  REEL_ERRORS,
  clockTime,
  megabytes,
  type SocialAudio,
} from "../../../utils/socialReels";

// Audio Library: licensed music, voice-overs and sound effects for Reels.
// The file goes straight from the browser to media storage with a one-time
// signed ticket; the server then checks it with FFprobe and stores only the
// details and the reference. Opened from the Reel editor ("pick" mode adds
// "Use this audio") or on its own.

const categoryLabel = (id: string) =>
  AUDIO_CATEGORIES.find((c) => c.id === id)?.label || id;

const titleFromFile = (name: string) =>
  name
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);

type Draft = AudioDetails & { licenceConfirmed: boolean };
const EMPTY_DRAFT: Draft = {
  title: "",
  category: "music",
  artist: "",
  licence: "",
  notes: "",
  licenceConfirmed: false,
};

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
}: {
  open: boolean;
  onClose: () => void;
  canManage: boolean;
  selectedId?: string | null;
  onPick?: (audio: SocialAudio) => void;
}) {
  const { showToast } = useToast();
  const [audio, setAudio] = useState<SocialAudio[]>([]);
  const [maxBytes, setMaxBytes] = useState(25 * 1024 * 1024);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [previewId, setPreviewId] = useState<string | null>(null);

  // upload
  const [file, setFile] = useState<File | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [progress, setProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // edit / remove
  const [editing, setEditing] = useState<SocialAudio | null>(null);
  const [editDraft, setEditDraft] = useState<AudioDetails>(EMPTY_DRAFT);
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

  useEffect(() => () => abortRef.current?.abort(), []);

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return audio.filter(
      (a) =>
        (!category || a.category === category) &&
        words.every((w) =>
          `${a.title} ${a.artist} ${a.notes}`.toLowerCase().includes(w),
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
    setDraft((d) => ({ ...d, title: d.title || titleFromFile(picked.name) }));
  };

  const resetUpload = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setFile(null);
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
    const { licenceConfirmed: _confirmed, ...details } = draft;
    const saved = await socialPostsService.registerAudio(ticket.data.publicId, {
      ...details,
      title: details.title.trim(),
    });
    setProgress(null);
    if (saved.error || !saved.data) {
      setUploadError(errorText(saved));
      return;
    }
    showToast(`Added "${saved.data.title}" to the library.`, "success");
    const added = saved.data;
    setAudio((list) => [
      added,
      ...list.filter((a) => a.audioId !== added.audioId),
    ]);
    resetUpload();
    setPreviewId(added.audioId);
  };

  const startEdit = (item: SocialAudio) => {
    setEditing(item);
    setEditDraft({
      title: item.title,
      category: item.category,
      artist: item.artist,
      licence: item.licence,
      notes: item.notes,
    });
  };

  const saveEdit = async () => {
    if (!editing) return;
    setBusy(`edit:${editing.audioId}`);
    const result = await socialPostsService.updateAudio(editing.audioId, {
      ...editDraft,
      title: editDraft.title.trim(),
    });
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

  return (
    <SidebarDialog
      open={open}
      onClose={onClose}
      busy={uploading}
      title="Audio Library"
      description="Licensed music, voice-overs and sound effects for Reels. MP3, WAV, AAC or M4A."
      size="md"
      widthStorageKey="aquacrm:social-audio-width"
    >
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
            {file && (
              <span className="min-w-0 break-all text-xs text-white/70">
                {file.name} · {megabytes(file.size)}
              </span>
            )}
          </div>
          {!file && (
            <p className="text-xs text-white/60">
              Only upload audio Aquakart has the right to use on Instagram
              (bought or licensed for commercial use, or made by us). Up to{" "}
              {megabytes(maxBytes)}.
            </p>
          )}
          {file && (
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
                    style={{ width: `${Math.round((progress || 0) * 100)}%` }}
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
                    (progress || 0) >= 0.95
                      ? "Checking the file…"
                      : "Uploading…"
                  }
                  onClick={() => void upload()}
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
          {!file && uploadError && (
            <p className="text-sm text-rose-300">{uploadError}</p>
          )}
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
        placeholder="Search by title, artist or notes"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        wrapperClassName="mb-3"
      />

      {!loading && !error && shown.length === 0 && (
        <p className="text-sm text-white/60">
          {audio.length
            ? "Nothing matches."
            : "The library is empty. Upload licensed audio to use in Reels."}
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
                  </div>
                  <LiquidBadge className="shrink-0 bg-white/10 text-white/80">
                    {categoryLabel(item.category)}
                  </LiquidBadge>
                </div>

                {previewId === item.audioId && item.url && (
                  <AudioWaveform url={item.url} height={56} />
                )}

                {isEditing && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <LiquidInput
                      label="Title"
                      value={editDraft.title}
                      maxLength={120}
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, title: e.target.value }))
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
                    </LiquidSelect>
                    <LiquidInput
                      label="Artist"
                      value={editDraft.artist}
                      maxLength={120}
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, artist: e.target.value }))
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
                    <LiquidTextarea
                      label="Notes"
                      value={editDraft.notes}
                      rows={2}
                      maxLength={500}
                      wrapperClassName="sm:col-span-2"
                      onChange={(e) =>
                        setEditDraft((d) => ({ ...d, notes: e.target.value }))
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
                      {previewId === item.audioId ? "Hide preview" : "Preview"}
                    </LiquidButton>
                  )}
                  {canManage && isEditing && (
                    <>
                      <LiquidButton
                        type="button"
                        variant="primary"
                        requestState={
                          busy === `edit:${item.audioId}` ? "loading" : "idle"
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
                          busy === `remove:${item.audioId}` ? "loading" : "idle"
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
            "{inUse.title}" is used by Reels that aren't published yet. Change
            their audio first:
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

      <JobConfirmDialog
        open={removing !== null}
        title="Remove this audio?"
        message={`"${removing?.title || ""}" is removed from the library and storage. Published Reels keep their sound.`}
        confirmLabel="Remove"
        tone="danger"
        onConfirm={() => removing && void remove(removing)}
        onCancel={() => setRemoving(null)}
      />
    </SidebarDialog>
  );
}
