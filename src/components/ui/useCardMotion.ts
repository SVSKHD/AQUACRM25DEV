import { useLayoutEffect, useRef, type RefObject } from "react";
import { EASE_OUT, prefersReducedMotion } from "./useChangeMotion";

/*
 * Card grid motion ("clear water"): attach to the element whose children are
 * the cards (ul.ncat-grid, ul.aqua-gcards, ul.no-cards, …).
 *
 *  - Settle: when the grid appears or shows a wholly new set of cards (first
 *    load, Cards view, another page, another tab), the visible cards rise
 *    10px into place in a diagonal wave (row + column, capped), and each
 *    card's picture comes into focus (scale 1.06 → 1).
 *  - Current: when some cards stay (search, filters, sorting), those glide
 *    from their old slot to the new one (FLIP); new ones surface in place;
 *    removed ones leave at once, so no slot is held open.
 *
 * Only transform and opacity, through the Web Animations API with no fill
 * left afterwards, so layout never changes and nothing stays on the cards.
 * A card's identity is its DOM element (React keeps it for the same key), so
 * screens need no extra markup. Off-screen cards are skipped, a new change
 * cancels the running motion, a re-render with the same cards does nothing,
 * and reduced motion turns it all off.
 */

const WAVE_STEP_MS = 35;
const WAVE_MAX_STEPS = 8;
const SETTLE_MS = 300;
const FOCUS_MS = 420;
const GLIDE_MS = 320;
const SURFACE_MS = 220;

type Spot = { x: number; y: number };

export default function useCardMotion(
  ref: RefObject<HTMLElement | null>,
  /** Picture inside a card that comes into focus; null for none. */
  mediaSelector: string | null = "img",
) {
  const container = useRef<HTMLElement | null>(null);
  const cards = useRef<Element[]>([]);
  const spots = useRef<Map<Element, Spot>>(new Map());
  const running = useRef<Animation[]>([]);

  // Runs after every render; it only measures when the cards changed.
  useLayoutEffect(() => {
    const grid = ref.current;
    const current = grid
      ? Array.from(grid.children).filter(
          (child) => !child.classList.contains("is-skeleton"),
        )
      : [];
    const sameGrid = grid === container.current;
    if (
      sameGrid &&
      current.length === cards.current.length &&
      current.every((card, index) => card === cards.current[index])
    )
      return;

    for (const animation of running.current) animation.cancel();
    running.current = [];
    const before = sameGrid ? spots.current : new Map<Element, Spot>();
    container.current = grid;
    cards.current = current;
    spots.current = new Map();
    if (!grid || !current.length) return;

    // Where every card sits now (relative to the grid, so a move of the
    // whole grid isn't mistaken for the cards moving).
    const box = grid.getBoundingClientRect();
    // A quarter screen below the fold counts too: the content above can
    // still settle after mount and pull the next row into view.
    const viewport = window.innerHeight * 1.25;
    const measured = current.map((card) => {
      const rect = card.getBoundingClientRect();
      const spot = { x: rect.left - box.left, y: rect.top - box.top };
      spots.current.set(card, spot);
      return {
        card: card as HTMLElement,
        spot,
        visible: rect.bottom > 0 && rect.top < viewport,
      };
    });
    if (prefersReducedMotion() || typeof grid.animate !== "function") return;

    const play = (
      element: Element,
      keyframes: Keyframe[],
      duration: number,
      delay = 0,
    ) => {
      running.current.push(
        element.animate(keyframes, {
          duration,
          delay,
          easing: EASE_OUT,
          fill: delay ? "backwards" : "none",
        }),
      );
    };
    const focus = (card: Element, delay: number) => {
      const media = mediaSelector ? card.querySelector(mediaSelector) : null;
      if (media)
        play(
          media,
          [{ transform: "scale(1.06)" }, { transform: "scale(1)" }],
          FOCUS_MS,
          delay,
        );
    };

    const kept = measured.some(({ card }) => before.has(card));
    if (!kept) {
      // Settle: a diagonal wave over the visible cards.
      const shown = measured.filter((item) => item.visible);
      const rows = [...new Set(shown.map((item) => Math.round(item.spot.y)))];
      const cols = [...new Set(shown.map((item) => Math.round(item.spot.x)))];
      rows.sort((a, b) => a - b);
      cols.sort((a, b) => a - b);
      for (const { card, spot } of shown) {
        const step = Math.min(
          rows.indexOf(Math.round(spot.y)) + cols.indexOf(Math.round(spot.x)),
          WAVE_MAX_STEPS,
        );
        const delay = step * WAVE_STEP_MS;
        play(
          card,
          [
            { opacity: 0, transform: "translate3d(0, 10px, 0)" },
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
          ],
          SETTLE_MS,
          delay,
        );
        focus(card, delay + 40);
      }
      return;
    }

    // Current: kept cards glide from their old slot; new ones surface.
    for (const { card, spot, visible } of measured) {
      const old = before.get(card);
      if (old) {
        const dx = old.x - spot.x;
        const dy = old.y - spot.y;
        const wasVisible =
          box.top + old.y < viewport && box.top + old.y + card.offsetHeight > 0;
        if ((Math.abs(dx) > 1 || Math.abs(dy) > 1) && (visible || wasVisible))
          play(
            card,
            [
              { transform: `translate3d(${dx}px, ${dy}px, 0)` },
              { transform: "translate3d(0, 0, 0)" },
            ],
            GLIDE_MS,
          );
      } else if (visible) {
        play(
          card,
          [
            { opacity: 0, transform: "translate3d(0, 6px, 0)" },
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
          ],
          SURFACE_MS,
          60,
        );
        focus(card, 80);
      }
    }
  });

  useLayoutEffect(
    () => () => {
      for (const animation of running.current) animation.cancel();
      running.current = [];
      container.current = null;
      cards.current = [];
    },
    [],
  );
}
