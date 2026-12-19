import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Crop,
  Eye,
  Plus,
  X,
  ZoomIn,
} from "lucide-react";
import {
  LiquidButton,
  LiquidIconButton,
  LiquidInput,
  LiquidSelect,
  LiquidTextarea,
} from "../../ui/liquid";
import { useToast } from "../../Toast";
import JobConfirmDialog from "../jobs/JobConfirmDialog";
import { socialPostsService } from "../../../services/socialPostsService";
import { SOCIAL_ERRORS, type SocialPost } from "../../../utils/socialPosts";
import {
  ART_SOURCE_LABELS,
  SLIDE_ERRORS,
  SLIDE_LIMITS,
  SLIDE_MOTIONS,
  TRANSITIONS,
  canMoveSlide,
  moveSlide,
  newRequestId,
  slidesLength,
  withArtFrom,
  type ReelSlide,
  type SlidePreview,
  type SlidesDraft,
  type TransitionType,
} from "../../../utils/reelSlides";

// The slides of a multi-slide Reel: words, order, length and motion per
// slide, the transition, a preview of the finished slides (nothing saved),
// and a new picture for one slide (free crops of slide 1's photo, or one
// paid GPT Image photo that must pass the picture check). Words, order and
// transition are saved with the Reel editor's "Generate video"; a new
// picture is saved at once (it re-renders the video).

const DURATIONS = [3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 9, 10];
const TRANSITION_SECONDS = [0.4, 0.6, 0.8, 1, 1.2];

type ArtAction = {
  slide: ReelSlide;
  index: number;
  source: "detail" | "reuse" | "photo";
};

const errorText = (result: { error?: string; code?: string }) =>
  (result.code && (SLIDE_ERRORS[result.code] || SOCIAL_ERRORS[result.code])) ||
  result.error ||
  "That didn't work.";

const count = (value: string, max: number) => `${value.trim().length}/${max}`;

export default function SlideReelPanel({
  post,
  draft,
  onDraftChange,
  errors,
  readOnly,
  canEdit,
  photos,
  onPostChanged,
  onBusyChange,
}: {
  post: SocialPost;
  draft: SlidesDraft;
  onDraftChange: (draft: SlidesDraft) => void;
  /** Field path → message (local checks and the server's). */
  errors: Record<string, string>;
  readOnly: boolean;
  canEdit: boolean;
  /** A slide can get a new paid photo. */
  photos: boolean;
  onPostChanged: (post: SocialPost, draft: SlidesDraft) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const { showToast } = useToast();
  const [previews, setPreviews] = useState<{
    key: string;
    items: SlidePreview[];
  } | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [art, setArt] = useState<ArtAction | null>(null);
  const [artBusy, setArtBusy] = useState<string | null>(null);
  const [artError, setArtError] = useState<Record<string, string>>({});
  const [scenes, setScenes] = useState<Record<string, string>>({});
  const [photoOpen, setPhotoOpen] = useState<string | null>(null);
  // One id per paid photo press, kept after a failure so a resend after a
  // network error can't pay twice; cleared once the photo is in.
  const requestIds = useRef<Record<string, string>>({});

  const draftKey = JSON.stringify(draft);
  const freshPreviews = previews?.key === draftKey ? previews.items : null;
  const length = slidesLength(draft);
  const locked = readOnly || artBusy !== null;
  const approvedOrScheduled =
    post.status === "approved" || post.publishSchedule?.state === "scheduled";

  const updateSlide = (index: number, changes: Partial<ReelSlide>) =>
    onDraftChange({
      ...draft,
      slides: draft.slides.map((s, i) =>
        i === index ? { ...s, ...changes } : s,
      ),
    });

  const preview = async () => {
    setPreviewing(true);
    setPreviewError(null);
    const result = await socialPostsService.previewSlides(post.postId, draft);
    setPreviewing(false);
    if (result.error || !result.data) {
      setPreviewError(errorText(result));
      return;
    }
    setPreviews({ key: draftKey, items: result.data.previews });
  };

  const changeArt = async ({ slide, source }: ArtAction) => {
    const scene = (scenes[slide.id] || "").trim();
    if (source === "photo" && !requestIds.current[slide.id])
      requestIds.current[slide.id] = newRequestId();
    setArtBusy(`${slide.id}:${source}`);
    onBusyChange(true);
    setArtError((e) => ({ ...e, [slide.id]: "" }));
    const result = await socialPostsService.setSlideArt(post, slide.id, {
      source,
      ...(source === "photo"
        ? { scene: scene || undefined, requestId: requestIds.current[slide.id] }
        : {}),
    });
    setArtBusy(null);
    onBusyChange(false);
    if (result.error || !result.data) {
      // A rejected or refused photo needs a new press (new id); a network
      // failure keeps the id so the resend is free.
      if (result.code && !["NETWORK_ERROR", "TIMEOUT"].includes(result.code))
        delete requestIds.current[slide.id];
      setArtError((e) => ({ ...e, [slide.id]: errorText(result) }));
      if (result.code === "REVISION_CONFLICT") {
        const fresh = await socialPostsService.get(post.postId);
        if (fresh.data) onPostChanged(fresh.data, draft);
      }
      return;
    }
    delete requestIds.current[slide.id];
    const saved = result.data.reel?.slides.draft;
    // Keep unsaved words; take the new picture.
    onPostChanged(
      result.data,
      saved ? withArtFrom(draft, saved, slide.id) : draft,
    );
    setPhotoOpen(null);
    showToast(
      source === "photo"
        ? "New photo checked and used. The video is being made again."
        : "New picture used. The video is being made again.",
      "success",
    );
  };

  return (
    <section className="space-y-3" aria-label="Slides">
      <div className="flex flex-wrap items-end gap-3">
        <LiquidSelect
          label="Transition"
          value={draft.transition.type}
          disabled={locked}
          onChange={(e) =>
            onDraftChange({
              ...draft,
              transition: {
                ...draft.transition,
                type: e.target.value as TransitionType,
              },
            })
          }
        >
          {TRANSITIONS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </LiquidSelect>
        {draft.transition.type !== "cut" && (
          <LiquidSelect
            label={errors["transition.durationSec"] || "Transition length"}
            value={String(draft.transition.durationSec)}
            disabled={locked}
            onChange={(e) =>
              onDraftChange({
                ...draft,
                transition: {
                  ...draft.transition,
                  durationSec: Number(e.target.value),
                },
              })
            }
          >
            {TRANSITION_SECONDS.map((s) => (
              <option key={s} value={s}>
                {s} s
              </option>
            ))}
          </LiquidSelect>
        )}
        <p className="pb-2 text-sm text-white/70">
          Reel length <span className="tabular-nums">{length} s</span>
          {length < 12 || length > 15 ? " (12–15 s works best)" : ""}
        </p>
      </div>
      {errors.slides && (
        <p className="text-sm text-rose-300">{errors.slides}</p>
      )}

      <ol className="space-y-3">
        {draft.slides.map((slide, index) => {
          const at = `slides.${index}`;
          const shot = freshPreviews?.find((p) => p.id === slide.id) || null;
          const failed = shot?.checks.filter((c) => !c.ok) || [];
          const busyHere = artBusy?.startsWith(`${slide.id}:`) || false;
          return (
            <li
              key={slide.id}
              className="rounded-xl border border-white/10 bg-white/[0.03] p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-white">
                  Slide {index + 1} ·{" "}
                  {index === 0 ? "Question and answer" : "Takeaways"}
                </h4>
                {draft.slides.length > 2 && index > 0 && (
                  <div className="flex gap-1">
                    <LiquidIconButton
                      type="button"
                      aria-label={`Move slide ${index + 1} up`}
                      disabled={
                        locked || !canMoveSlide(draft.slides, index, -1)
                      }
                      onClick={() =>
                        onDraftChange({
                          ...draft,
                          slides: moveSlide(draft.slides, index, -1),
                        })
                      }
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </LiquidIconButton>
                    <LiquidIconButton
                      type="button"
                      aria-label={`Move slide ${index + 1} down`}
                      disabled={locked || !canMoveSlide(draft.slides, index, 1)}
                      onClick={() =>
                        onDraftChange({
                          ...draft,
                          slides: moveSlide(draft.slides, index, 1),
                        })
                      }
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </LiquidIconButton>
                  </div>
                )}
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-[7.5rem_1fr]">
                <figure className="space-y-1">
                  <img
                    src={shot?.image || slide.art.url}
                    alt={
                      shot
                        ? `Finished slide ${index + 1}`
                        : `Photo for slide ${index + 1} (the text and logo are added by the app)`
                    }
                    width={120}
                    height={213}
                    loading="lazy"
                    className="aspect-[9/16] w-[7.5rem] rounded-lg bg-black/40 object-cover"
                  />
                  <figcaption className="text-[11px] leading-tight text-white/50">
                    {shot
                      ? shot.ok
                        ? "Preview · checks passed"
                        : "Preview · check failed"
                      : ART_SOURCE_LABELS[slide.art.source]}
                  </figcaption>
                </figure>

                <div className="min-w-0 space-y-2">
                  <LiquidInput
                    label={
                      errors[`${at}.eyebrow`] ||
                      `Small heading (${count(slide.eyebrow, SLIDE_LIMITS.eyebrow)})`
                    }
                    value={slide.eyebrow}
                    maxLength={SLIDE_LIMITS.eyebrow + 10}
                    disabled={locked}
                    onChange={(e) =>
                      updateSlide(index, { eyebrow: e.target.value })
                    }
                  />
                  <LiquidInput
                    label={
                      errors[`${at}.headline`] ||
                      `Headline (${count(slide.headline, SLIDE_LIMITS.headline)})`
                    }
                    value={slide.headline}
                    maxLength={SLIDE_LIMITS.headline + 20}
                    disabled={locked}
                    onChange={(e) =>
                      updateSlide(index, { headline: e.target.value })
                    }
                  />
                  {index === 0 ? (
                    <LiquidTextarea
                      label={
                        errors[`${at}.answer`] ||
                        `Answer under the headline (${count(slide.answer, SLIDE_LIMITS.answer)})`
                      }
                      value={slide.answer}
                      rows={3}
                      maxLength={SLIDE_LIMITS.answer + 40}
                      disabled={locked}
                      onChange={(e) =>
                        updateSlide(index, { answer: e.target.value })
                      }
                    />
                  ) : (
                    <>
                      {errors[`${at}.points`] && (
                        <p className="text-xs text-rose-300">
                          Points: {errors[`${at}.points`]}
                        </p>
                      )}
                      {slide.points.map((point, j) => (
                        <div key={j} className="flex items-end gap-2">
                          <LiquidInput
                            label={
                              errors[`${at}.points.${j}`] ||
                              `Point ${j + 1} (${count(point, SLIDE_LIMITS.point)})`
                            }
                            value={point}
                            maxLength={SLIDE_LIMITS.point + 20}
                            disabled={locked}
                            wrapperClassName="min-w-0 flex-1"
                            onChange={(e) =>
                              updateSlide(index, {
                                points: slide.points.map((p, k) =>
                                  k === j ? e.target.value : p,
                                ),
                              })
                            }
                          />
                          {slide.points.length > SLIDE_LIMITS.minPoints && (
                            <LiquidIconButton
                              type="button"
                              aria-label={`Remove point ${j + 1}`}
                              disabled={locked}
                              onClick={() =>
                                updateSlide(index, {
                                  points: slide.points.filter(
                                    (_, k) => k !== j,
                                  ),
                                })
                              }
                            >
                              <X className="h-4 w-4" aria-hidden="true" />
                            </LiquidIconButton>
                          )}
                        </div>
                      ))}
                      {slide.points.length < SLIDE_LIMITS.maxPoints && (
                        <LiquidButton
                          type="button"
                          variant="ghost"
                          disabled={locked}
                          onClick={() =>
                            updateSlide(index, {
                              points: [...slide.points, ""],
                            })
                          }
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                          Add a point
                        </LiquidButton>
                      )}
                      <LiquidInput
                        label={
                          errors[`${at}.cta`] ||
                          `Closing line, optional (${count(slide.cta, SLIDE_LIMITS.cta)})`
                        }
                        value={slide.cta}
                        placeholder="More on aquakart.co.in"
                        maxLength={SLIDE_LIMITS.cta + 10}
                        disabled={locked}
                        onChange={(e) =>
                          updateSlide(index, { cta: e.target.value })
                        }
                      />
                    </>
                  )}

                  <div className="grid gap-2 sm:grid-cols-2">
                    <LiquidSelect
                      label={errors[`${at}.durationSec`] || "On screen for"}
                      value={String(slide.durationSec)}
                      disabled={locked}
                      onChange={(e) =>
                        updateSlide(index, {
                          durationSec: Number(e.target.value),
                        })
                      }
                    >
                      {(DURATIONS.includes(slide.durationSec)
                        ? DURATIONS
                        : [...DURATIONS, slide.durationSec].sort(
                            (a, b) => a - b,
                          )
                      ).map((s) => (
                        <option key={s} value={s}>
                          {s} s
                        </option>
                      ))}
                    </LiquidSelect>
                    <LiquidSelect
                      label="Picture motion"
                      value={slide.motion}
                      disabled={locked}
                      onChange={(e) =>
                        updateSlide(index, {
                          motion: e.target.value as ReelSlide["motion"],
                        })
                      }
                    >
                      {SLIDE_MOTIONS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </LiquidSelect>
                  </div>

                  {failed.length > 0 && (
                    <ul className="list-disc pl-5 text-xs text-rose-200">
                      {failed.map((c) => (
                        <li key={c.id}>{c.detail}</li>
                      ))}
                    </ul>
                  )}

                  {canEdit && (
                    <div className="space-y-2 pt-1">
                      <p className="text-xs text-white/50">New picture</p>
                      <div className="flex flex-wrap gap-2">
                        {index > 0 && (
                          <>
                            <LiquidButton
                              type="button"
                              variant="soft"
                              disabled={locked}
                              requestState={
                                artBusy === `${slide.id}:detail`
                                  ? "loading"
                                  : "idle"
                              }
                              loadingLabel="Cutting…"
                              onClick={() =>
                                setArt({ slide, index, source: "detail" })
                              }
                            >
                              <ZoomIn className="h-4 w-4" aria-hidden="true" />
                              Close-up
                            </LiquidButton>
                            <LiquidButton
                              type="button"
                              variant="soft"
                              disabled={locked}
                              requestState={
                                artBusy === `${slide.id}:reuse`
                                  ? "loading"
                                  : "idle"
                              }
                              loadingLabel="Cutting…"
                              onClick={() =>
                                setArt({ slide, index, source: "reuse" })
                              }
                            >
                              <Crop className="h-4 w-4" aria-hidden="true" />
                              Wider crop
                            </LiquidButton>
                          </>
                        )}
                        {photos && (
                          <LiquidButton
                            type="button"
                            variant="ghost"
                            disabled={locked}
                            aria-expanded={photoOpen === slide.id}
                            onClick={() =>
                              setPhotoOpen((open) =>
                                open === slide.id ? null : slide.id,
                              )
                            }
                          >
                            <Camera className="h-4 w-4" aria-hidden="true" />
                            New photo (paid)
                          </LiquidButton>
                        )}
                      </div>
                      {index > 0 && (
                        <p className="text-xs text-white/40">
                          Close-up and wider crop are cut from slide 1&apos;s
                          photo and cost nothing.
                        </p>
                      )}
                      {photoOpen === slide.id && (
                        <div className="space-y-2">
                          <LiquidTextarea
                            label="Describe the photo (the same products; no text or logos)"
                            value={scenes[slide.id] || ""}
                            rows={3}
                            maxLength={700}
                            placeholder="e.g. Close view of the brine tank lid open with clean salt, the softener softly out of focus behind it"
                            disabled={locked}
                            onChange={(e) =>
                              setScenes((s) => ({
                                ...s,
                                [slide.id]: e.target.value,
                              }))
                            }
                          />
                          <LiquidButton
                            type="button"
                            variant="primary"
                            disabled={
                              locked ||
                              (scenes[slide.id] || "").trim().length < 20
                            }
                            requestState={
                              artBusy === `${slide.id}:photo`
                                ? "loading"
                                : "idle"
                            }
                            loadingLabel="GPT Image is making the photo…"
                            onClick={() =>
                              setArt({ slide, index, source: "photo" })
                            }
                          >
                            <Camera className="h-4 w-4" aria-hidden="true" />
                            Make the photo
                          </LiquidButton>
                        </div>
                      )}
                      {artError[slide.id] && (
                        <p className="text-sm text-rose-300" role="alert">
                          {artError[slide.id]}
                        </p>
                      )}
                      {busyHere && (
                        <p className="text-xs text-white/50" aria-live="polite">
                          Working on slide {index + 1}…
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center gap-2">
        <LiquidButton
          type="button"
          variant="soft"
          disabled={locked || previewing}
          requestState={previewing ? "loading" : "idle"}
          loadingLabel="Drawing the slides…"
          onClick={() => void preview()}
        >
          <Eye className="h-4 w-4" aria-hidden="true" />
          Preview slides
        </LiquidButton>
        <p className="text-xs text-white/50">
          Shows the finished slides with the brand fonts and the real logo.
          Nothing is saved.
        </p>
      </div>
      {previewError && (
        <p className="text-sm text-rose-300" role="alert">
          {previewError}
        </p>
      )}

      <JobConfirmDialog
        open={art !== null}
        title={
          art?.source === "photo"
            ? "Make a new photo for this slide?"
            : "Use a new picture for this slide?"
        }
        message={[
          art?.source === "photo"
            ? "GPT Image makes one paid picture (inside the budget and today's limit), then Claude checks it. A rejected photo is not used."
            : art?.source === "detail"
              ? "A close-up is cut from slide 1's photo. It costs nothing."
              : "A wider crop is cut from slide 1's photo. It costs nothing.",
          "The picture is saved at once and the video is made again.",
          approvedOrScheduled
            ? "The approval (and any schedule) is removed; approve it again once the new video is ready."
            : "",
          "Unsaved text changes stay in the form.",
        ]
          .filter(Boolean)
          .join(" ")}
        confirmLabel={art?.source === "photo" ? "Make the photo" : "Use it"}
        tone="warning"
        onConfirm={() => {
          const action = art;
          setArt(null);
          if (action) void changeArt(action);
        }}
        onCancel={() => setArt(null)}
      />
    </section>
  );
}
