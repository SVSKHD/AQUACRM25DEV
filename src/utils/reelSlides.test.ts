import { describe, expect, it } from "vitest";
import {
  checkSlides,
  moveSlide,
  normalizeReelSlides,
  normalizeSlidePreviews,
  sameSlides,
  slidesLength,
  slidesPayload,
  withArtFrom,
  type SlidesDraft,
} from "./reelSlides";
import { normalizeReel } from "./socialReels";

const art = (n: number) => ({
  url: `https://res.cloudinary.com/x/slide${n}.jpg`,
  sha256: `${n}`.repeat(64),
  source: n === 1 ? "photo" : "detail",
  check: n === 1 ? { passed: true, detailBox: { x: 0.3 } } : null,
});

const rawReel = (extra: Record<string, unknown> = {}) => ({
  config: {
    mode: "slides",
    durationSec: 13.2,
    slides: [
      {
        id: "s1",
        role: "hook",
        eyebrow: "Power bill",
        headline: "Does a softener raise your power bill?",
        answer: "Barely. It draws power mainly while it regenerates.",
        points: [],
        cta: null,
        durationSec: 7,
        motion: "zoom_in",
        art: art(1),
      },
      {
        id: "s2",
        role: "value",
        eyebrow: "Upkeep",
        headline: "Keep running costs low",
        points: ["Regenerate at night", "Top up salt before it runs out"],
        cta: "More on aquakart.co.in",
        durationSec: 7,
        motion: "parallax",
        art: art(2),
      },
    ],
    transition: { type: "crossfade", durationSec: 0.8 },
  },
  slidesAvailable: true,
  slidePhotos: true,
  coverOffsetMs: 1500,
  ...extra,
});

const draftOf = (): SlidesDraft =>
  normalizeReelSlides(rawReel()).draft as SlidesDraft;

describe("slide Reels", () => {
  it("reads the slides from a Reel view; older servers have none", () => {
    const info = normalizeReelSlides(rawReel());
    expect(info.mode).toBe("slides");
    expect(info.available).toBe(true);
    expect(info.photos).toBe(true);
    expect(info.coverOffsetMs).toBe(1500);
    expect(info.draft?.slides.map((s) => s.role)).toEqual(["hook", "value"]);
    expect(info.draft?.slides[0].art.check).toEqual({
      passed: true,
      detailBox: { x: 0.3 },
    });
    expect(info.draft?.slides[1].cta).toBe("More on aquakart.co.in");

    const older = normalizeReelSlides({ config: { durationSec: 10 } });
    expect(older).toEqual({
      mode: "single",
      available: false,
      photos: false,
      coverOffsetMs: null,
      draft: null,
    });
    // A single Reel whose slides are kept for the way back.
    const kept = normalizeReelSlides({
      config: { durationSec: 10 },
      slidesAvailable: true,
    });
    expect(kept.mode).toBe("single");
    expect(kept.available).toBe(true);
    // normalizeReel carries it.
    expect(normalizeReel(rawReel())?.slides.mode).toBe("slides");
  });

  it("length: slides minus the transition overlaps; a cut has none", () => {
    const draft = draftOf();
    expect(slidesLength(draft)).toBe(13.2);
    expect(
      slidesLength({ ...draft, transition: { type: "cut", durationSec: 0.8 } }),
    ).toBe(14);
  });

  it("checks mirror the server: answer on slide 1, 2-3 points, lengths", () => {
    expect(checkSlides(draftOf())).toEqual({});
    const draft = draftOf();
    draft.slides[0].answer = " ";
    draft.slides[1].points = ["Only one point"];
    draft.slides[1].headline = "x".repeat(73);
    draft.slides[1].durationSec = 1;
    draft.transition.durationSec = 2;
    expect(Object.keys(checkSlides(draft)).sort()).toEqual([
      "slides.0.answer",
      "slides.1.durationSec",
      "slides.1.headline",
      "slides.1.points",
      "transition.durationSec",
    ]);
  });

  it("slide 1 stays first when slides move", () => {
    const draft = draftOf();
    const third = { ...draft.slides[1], id: "s3", headline: "Third" };
    const slides = [...draft.slides, third];
    expect(moveSlide(slides, 2, -1).map((s) => s.id)).toEqual([
      "s1",
      "s3",
      "s2",
    ]);
    expect(moveSlide(slides, 1, -1)).toBe(slides);
    expect(moveSlide(slides, 0, 1)).toBe(slides);
  });

  it("payload: trimmed words, roles by position, blanks dropped, art unchanged", () => {
    const draft = draftOf();
    draft.slides[1].points = ["  Regenerate at night ", "", "Top up salt"];
    draft.slides[1].cta = "  ";
    const payload = slidesPayload(draft);
    expect(payload.mode).toBe("slides");
    expect(payload.slides[0]).not.toHaveProperty("points");
    expect(payload.slides[1]).toMatchObject({
      role: "value",
      points: ["Regenerate at night", "Top up salt"],
      cta: null,
    });
    expect(payload.slides[1].art).toEqual(draft.slides[1].art);
    expect(sameSlides(draftOf(), draftOf())).toBe(true);
    expect(sameSlides(draft, draftOf())).toBe(false);
  });

  it("a new picture keeps the unsaved words", () => {
    const local = draftOf();
    local.slides[1].headline = "Edited, not saved";
    const saved = draftOf();
    saved.slides[1].art = {
      ...saved.slides[1].art,
      url: "https://new",
      source: "reuse",
    };
    const merged = withArtFrom(local, saved, "s2");
    expect(merged.slides[1].headline).toBe("Edited, not saved");
    expect(merged.slides[1].art.url).toBe("https://new");
  });

  it("previews: only image data URLs are shown", () => {
    expect(
      normalizeSlidePreviews({
        previews: [
          {
            id: "s1",
            image: "data:image/jpeg;base64,AA",
            ok: true,
            checks: [],
          },
          { id: "s2", image: "https://evil.example/x.jpg", ok: true },
        ],
        durationSec: 13.2,
      }),
    ).toEqual({
      previews: [
        { id: "s1", image: "data:image/jpeg;base64,AA", ok: true, checks: [] },
      ],
      durationSec: 13.2,
    });
    expect(normalizeSlidePreviews({})).toBeNull();
  });
});
