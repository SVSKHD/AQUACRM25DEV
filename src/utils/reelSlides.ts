// Multi-slide educational Reels (backend AQUAKARTBACKEND docs/SOCIAL_SLIDES.md).
// Slide 1 asks the topic's question and answers it; slides 2-3 give 2-3
// practical points and a quiet CTA. The server draws every word and the
// real logo; FFmpeg makes the transitions. These helpers mirror the
// server's limits so the editor can say what's wrong before saving.

export const SLIDE_LIMITS = {
  minSlides: 2,
  maxSlides: 3,
  eyebrow: 32,
  headline: 72,
  answer: 170,
  point: 90,
  minPoints: 2,
  maxPoints: 3,
  cta: 48,
  minDuration: 3,
  maxDuration: 10,
  minTransition: 0.3,
  maxTransition: 1.2,
} as const;

export const TRANSITIONS = [
  { id: "mask_reveal", label: "Rounded reveal" },
  { id: "wipe_up", label: "Soft wipe up" },
  { id: "crossfade", label: "Crossfade" },
  { id: "fade_navy", label: "Fade through dark" },
  { id: "slide", label: "Gentle slide" },
  { id: "cut", label: "Cut" },
] as const;
export type TransitionType = (typeof TRANSITIONS)[number]["id"];

export const SLIDE_MOTIONS = [
  { id: "zoom_in", label: "Slow zoom in" },
  { id: "zoom_out", label: "Slow zoom out" },
  { id: "parallax", label: "Gentle drift (parallax)" },
  { id: "still", label: "Still" },
] as const;
export type SlideMotion = (typeof SLIDE_MOTIONS)[number]["id"];

export const ART_SOURCE_LABELS: Record<string, string> = {
  photo: "GPT Image photo",
  detail: "Close-up of slide 1's photo",
  reuse: "Wider crop of slide 1's photo",
};

export type SlideArt = {
  url: string;
  sha256: string;
  publicId: string | null;
  width: number | null;
  height: number | null;
  source: "photo" | "detail" | "reuse";
  subject: string | null;
  imageRequestId: string | null;
  /** Kept as the server sent it (boxes, score); passed back unchanged. */
  check: Record<string, unknown> | null;
};

export type ReelSlide = {
  id: string;
  role: "hook" | "value";
  eyebrow: string;
  headline: string;
  answer: string;
  points: string[];
  cta: string;
  durationSec: number;
  motion: SlideMotion;
  art: SlideArt;
};

export type SlideTransition = { type: TransitionType; durationSec: number };

export type SlidesDraft = {
  slides: ReelSlide[];
  transition: SlideTransition;
};

export type ReelSlidesInfo = {
  mode: "single" | "slides";
  /** Slides exist (current, or kept while the Reel is a single picture). */
  available: boolean;
  /** A slide can get a new paid photo (made by Blog Automation). */
  photos: boolean;
  /** Instagram's cover frame, in ms from the start. */
  coverOffsetMs: number | null;
  draft: SlidesDraft | null;
};

export const DEFAULT_TRANSITION: SlideTransition = {
  type: "crossfade",
  durationSec: 0.8,
};

type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === "string" ? value : "");
const num = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const round2 = (value: number) => Math.round(value * 100) / 100;

const artOf = (raw: unknown): SlideArt | null => {
  if (!isObject(raw) || !text(raw.url) || !text(raw.sha256)) return null;
  const source = text(raw.source);
  return {
    url: text(raw.url),
    sha256: text(raw.sha256),
    publicId: text(raw.publicId) || null,
    width: num(raw.width),
    height: num(raw.height),
    source:
      source === "detail" || source === "reuse" ? source : ("photo" as const),
    subject: text(raw.subject) || null,
    imageRequestId: text(raw.imageRequestId) || null,
    check: isObject(raw.check) ? raw.check : null,
  };
};

const motionOf = (value: unknown, index: number): SlideMotion =>
  SLIDE_MOTIONS.some((m) => m.id === value)
    ? (value as SlideMotion)
    : index === 0
      ? "zoom_in"
      : "parallax";

export const normalizeSlide = (
  raw: unknown,
  index: number,
): ReelSlide | null => {
  if (!isObject(raw)) return null;
  const art = artOf(raw.art);
  if (!art) return null;
  return {
    id: text(raw.id) || `s${index + 1}`,
    role: index === 0 ? "hook" : "value",
    eyebrow: text(raw.eyebrow),
    headline: text(raw.headline),
    answer: text(raw.answer),
    points: Array.isArray(raw.points)
      ? raw.points.filter((p): p is string => typeof p === "string")
      : [],
    cta: text(raw.cta),
    durationSec: num(raw.durationSec) ?? 7,
    motion: motionOf(raw.motion, index),
    art,
  };
};

export const normalizeTransition = (raw: unknown): SlideTransition => {
  if (!isObject(raw)) return { ...DEFAULT_TRANSITION };
  const type = TRANSITIONS.some((t) => t.id === raw.type)
    ? (raw.type as TransitionType)
    : DEFAULT_TRANSITION.type;
  return {
    type,
    durationSec: num(raw.durationSec) ?? DEFAULT_TRANSITION.durationSec,
  };
};

const draftOf = (config: unknown): SlidesDraft | null => {
  if (!isObject(config) || !Array.isArray(config.slides)) return null;
  const slides = config.slides
    .map((s, i) => normalizeSlide(s, i))
    .filter((s): s is ReelSlide => s !== null);
  if (slides.length < SLIDE_LIMITS.minSlides) return null;
  return { slides, transition: normalizeTransition(config.transition) };
};

/** The slide part of a Reel view (older servers: single, none available). */
export const normalizeReelSlides = (rawReel: unknown): ReelSlidesInfo => {
  const reel = isObject(rawReel) ? rawReel : {};
  const config = isObject(reel.config) ? reel.config : {};
  const mode = config.mode === "slides" ? "slides" : "single";
  const draft = mode === "slides" ? draftOf(config) : null;
  return {
    mode: draft ? "slides" : "single",
    available: reel.slidesAvailable === true || draft !== null,
    photos: reel.slidePhotos === true,
    coverOffsetMs: num(reel.coverOffsetMs),
    draft,
  };
};

/** Seconds of the whole Reel: slides minus the transition overlaps. */
export const slidesLength = ({ slides, transition }: SlidesDraft) => {
  const overlap = transition.type === "cut" ? 0 : transition.durationSec;
  return round2(
    slides.reduce((sum, s) => sum + s.durationSec, 0) -
      overlap * Math.max(0, slides.length - 1),
  );
};

const tooLong = (value: string, max: number) => value.trim().length > max;

/** Field path → message, like the server's VALIDATION_FAILED fields. */
export const checkSlides = (draft: SlidesDraft): Record<string, string> => {
  const errors: Record<string, string> = {};
  const { slides, transition } = draft;
  if (
    slides.length < SLIDE_LIMITS.minSlides ||
    slides.length > SLIDE_LIMITS.maxSlides
  )
    errors.slides = `A slide Reel has ${SLIDE_LIMITS.minSlides}-${SLIDE_LIMITS.maxSlides} slides`;
  if (
    transition.durationSec < SLIDE_LIMITS.minTransition ||
    transition.durationSec > SLIDE_LIMITS.maxTransition
  )
    errors["transition.durationSec"] =
      `Transition ${SLIDE_LIMITS.minTransition}-${SLIDE_LIMITS.maxTransition} s`;
  const overlap = transition.type === "cut" ? 0 : transition.durationSec;
  slides.forEach((slide, i) => {
    const at = `slides.${i}`;
    if (!slide.headline.trim()) errors[`${at}.headline`] = "Write a headline";
    else if (tooLong(slide.headline, SLIDE_LIMITS.headline))
      errors[`${at}.headline`] = `At most ${SLIDE_LIMITS.headline} characters`;
    if (tooLong(slide.eyebrow, SLIDE_LIMITS.eyebrow))
      errors[`${at}.eyebrow`] = `At most ${SLIDE_LIMITS.eyebrow} characters`;
    if (i === 0) {
      if (!slide.answer.trim())
        errors[`${at}.answer`] = "Slide 1 needs the answer under its headline";
      else if (tooLong(slide.answer, SLIDE_LIMITS.answer))
        errors[`${at}.answer`] = `At most ${SLIDE_LIMITS.answer} characters`;
    } else {
      const points = slide.points.filter((p) => p.trim());
      if (
        points.length < SLIDE_LIMITS.minPoints ||
        points.length > SLIDE_LIMITS.maxPoints
      )
        errors[`${at}.points`] =
          `${SLIDE_LIMITS.minPoints}-${SLIDE_LIMITS.maxPoints} points`;
      slide.points.forEach((p, j) => {
        if (tooLong(p, SLIDE_LIMITS.point))
          errors[`${at}.points.${j}`] =
            `At most ${SLIDE_LIMITS.point} characters`;
      });
      if (tooLong(slide.cta, SLIDE_LIMITS.cta))
        errors[`${at}.cta`] = `At most ${SLIDE_LIMITS.cta} characters`;
    }
    if (
      slide.durationSec < SLIDE_LIMITS.minDuration ||
      slide.durationSec > SLIDE_LIMITS.maxDuration
    )
      errors[`${at}.durationSec`] =
        `${SLIDE_LIMITS.minDuration}-${SLIDE_LIMITS.maxDuration} s`;
    else if (slides.length > 1 && slide.durationSec <= overlap * 1.5)
      errors[`${at}.durationSec`] = "Longer than the transition, please";
  });
  return errors;
};

/**
 * Moves a value slide up or down. Slide 1 (the question and its answer)
 * always stays first.
 */
export const moveSlide = (
  slides: ReelSlide[],
  index: number,
  direction: -1 | 1,
): ReelSlide[] => {
  const target = index + direction;
  if (index < 1 || target < 1 || target >= slides.length) return slides;
  const next = [...slides];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
};

export const canMoveSlide = (
  slides: ReelSlide[],
  index: number,
  direction: -1 | 1,
) => index >= 1 && index + direction >= 1 && index + direction < slides.length;

/** What the server stores for each slide (trimmed; blanks dropped). */
export const slidesPayload = ({ slides, transition }: SlidesDraft) => ({
  mode: "slides" as const,
  slides: slides.map((s, i) => ({
    id: s.id,
    role: i === 0 ? "hook" : "value",
    eyebrow: s.eyebrow.trim(),
    headline: s.headline.trim(),
    ...(i === 0
      ? { answer: s.answer.trim() }
      : {
          points: s.points.map((p) => p.trim()).filter(Boolean),
          cta: s.cta.trim() || null,
        }),
    durationSec: s.durationSec,
    motion: s.motion,
    art: s.art,
  })),
  transition,
});

export const sameSlides = (a: SlidesDraft | null, b: SlidesDraft | null) =>
  JSON.stringify(a && slidesPayload(a)) ===
  JSON.stringify(b && slidesPayload(b));

/** After a slide got a new picture on the server: keep local text edits. */
export const withArtFrom = (
  draft: SlidesDraft,
  saved: SlidesDraft,
  slideId: string,
): SlidesDraft => {
  const art = saved.slides.find((s) => s.id === slideId)?.art;
  return art
    ? {
        ...draft,
        slides: draft.slides.map((s) => (s.id === slideId ? { ...s, art } : s)),
      }
    : draft;
};

export const SLIDE_ERRORS: Record<string, string> = {
  SLIDES_NOT_SET:
    "This Reel has no slides; only Reels made by Blog Automation have them.",
  SLIDE_TEXT_TOO_LONG: "A slide's text doesn't fit. Shorten it and try again.",
  DETAIL_UNKNOWN:
    "Where the close-up sits in slide 1's photo isn't known. Use a wider crop or a new photo.",
  DIRECTION_MISSING: "Only slides made by Blog Automation can get a new photo.",
  SLIDE_PHOTO_REJECTED:
    "The new photo didn't pass the picture check, so it isn't used. Describe the photo differently and try again.",
  LOGO_UNAVAILABLE:
    "The Aquakart logo isn't set up on the server (Blog Automation → Settings → images).",
  PENDING_CONFIGURATION:
    "GPT Image isn't switched on (Blog Automation → Settings → Image generation).",
  DAILY_LIMIT: "Today's picture limit is used up. Try again tomorrow.",
  BUDGET_EXHAUSTED: "The image budget is used up.",
  UNCERTAIN_OUTCOME:
    "An earlier request for this photo may have been billed. Resolve it in Blog Automation → Image generation first.",
};

/** A fresh id for one paid photo press (kept for a resend after a network failure). */
export const newRequestId = () =>
  `slide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export type SlidePreview = {
  id: string;
  /** data:image/jpeg URL, 540×960. */
  image: string;
  ok: boolean;
  checks: { id: string; ok: boolean; detail: string }[];
};
export type SlidePreviews = {
  previews: SlidePreview[];
  durationSec: number | null;
};

export const normalizeSlidePreviews = (raw: unknown): SlidePreviews | null => {
  if (!isObject(raw) || !Array.isArray(raw.previews)) return null;
  const previews = raw.previews
    .filter(isObject)
    .filter((p) => text(p.image).startsWith("data:image/"))
    .map((p) => ({
      id: text(p.id),
      image: text(p.image),
      ok: p.ok === true,
      checks: Array.isArray(p.checks)
        ? p.checks.filter(isObject).map((c) => ({
            id: text(c.id),
            ok: c.ok === true,
            detail: text(c.detail),
          }))
        : [],
    }));
  return { previews, durationSec: num(raw.durationSec) };
};
