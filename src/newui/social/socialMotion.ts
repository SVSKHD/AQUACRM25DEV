// Motion tokens for the Social screens. Short, small and interruptible:
// cards rise 8px into place, a capped stagger orders the first rows only,
// and layout changes settle with a firm spring (no overshoot). MotionConfig
// reducedMotion="user" on each screen turns the movement into plain fades.

export const ease = [0.22, 1, 0.36, 1] as const;

/** The segmented-filter glider (matches the sub-tab glider in NewApp). */
export const glide = {
  type: "spring" as const,
  stiffness: 520,
  damping: 42,
  mass: 0.9,
};

/** Layout reflow when cards arrive, leave or change size. */
export const settle = {
  type: "spring" as const,
  stiffness: 340,
  damping: 34,
  mass: 0.9,
};

/** Enter / exit for a card at `index` in a list (stagger capped at 8). */
export const cardEnter = (index: number) => ({
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.26, ease, delay: Math.min(index, 8) * 0.04 },
  },
  exit: { opacity: 0, scale: 0.98, transition: { duration: 0.16, ease } },
  transition: { layout: settle },
});
