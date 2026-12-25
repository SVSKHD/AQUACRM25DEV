/*
 * Signature motion for notifications: the picture in a toast flies into
 * its card on the destination screen, so the eye follows the result from
 * "it's done" to "here it is". A fixed ghost <img> runs the trip (FLIP:
 * placed at the target, transformed back to the source, animated to none),
 * the real picture is hidden until the ghost lands. Transform and opacity
 * only; skipped with reduced motion.
 */

type Flight = {
  src: string;
  rect: DOMRect;
  radius: string;
  ghost: HTMLImageElement;
};

let pending: Flight | null = null;
let expiry = 0;

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

const fadeOut = async (ghost: HTMLElement) => {
  await ghost
    .animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 160,
      fill: "forwards",
    })
    .finished.catch(() => undefined);
  ghost.remove();
};

/**
 * Called on toast click, before navigating: a ghost of the picture lifts
 * out of the toast at once and waits there for the destination to take it
 * (`takeFlight`). Nobody takes it within 4s: it fades away.
 */
export function launchFlight(from: HTMLElement | null) {
  if (pending) void fadeOut(pending.ghost);
  pending = null;
  window.clearTimeout(expiry);
  if (
    !(from instanceof HTMLImageElement) ||
    !from.currentSrc ||
    typeof from.animate !== "function"
  )
    return;
  const rect = from.getBoundingClientRect();
  const radius = getComputedStyle(from).borderRadius || "12px";
  const ghost = document.createElement("img");
  ghost.src = from.currentSrc;
  ghost.alt = "";
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, {
    position: "fixed",
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    objectFit: "cover",
    borderRadius: radius,
    zIndex: "10060",
    pointerEvents: "none",
    transformOrigin: "0 0",
    boxShadow: "0 18px 48px rgba(11, 31, 51, 0.28)",
  });
  document.body.appendChild(ghost);
  ghost.animate(
    [{ transform: "none" }, { transform: "translateY(-6px) scale(1.04)" }],
    { duration: 260, easing: EASE, fill: "forwards" },
  );
  pending = { src: from.currentSrc, rect, radius, ghost };
  expiry = window.setTimeout(() => {
    if (pending?.ghost === ghost) {
      pending = null;
      void fadeOut(ghost);
    }
  }, 4000);
}

/** The destination takes the waiting flight, once. */
export function takeFlight(): Flight | null {
  const flight = pending;
  pending = null;
  window.clearTimeout(expiry);
  return flight;
}

/**
 * Fly the waiting ghost onto the element `findTarget` returns (after
 * `settle` ms, so the destination can finish its own entrance). Resolves
 * when it has landed.
 */
export async function fly(
  flight: Flight,
  findTarget: () => HTMLElement | null,
  settle = 200,
): Promise<boolean> {
  const { ghost, rect: from } = flight;
  await new Promise((resolve) => window.setTimeout(resolve, settle));
  const target = findTarget();
  const to = target?.getBoundingClientRect();
  if (!target || !to || !to.width || !to.height) {
    await fadeOut(ghost);
    return false;
  }

  const dx = to.left - from.left;
  const dy = to.top - from.top;
  const sx = to.width / from.width;
  const sy = to.height / from.height;
  const hidden = target.style.opacity;
  target.style.opacity = "0";

  await ghost
    .animate(
      [
        {
          transform: "translateY(-6px) scale(1.04)",
          borderRadius: flight.radius,
        },
        // A slight arc: up and over.
        {
          transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 36}px) scale(${(sx + 1) / 2}, ${(sy + 1) / 2})`,
          offset: 0.55,
        },
        {
          transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`,
          borderRadius: getComputedStyle(target).borderRadius || "12px",
        },
      ],
      { duration: 560, easing: EASE, fill: "forwards" },
    )
    .finished.catch(() => undefined);

  target.style.opacity = hidden;
  await ghost
    .animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 140,
      fill: "forwards",
    })
    .finished.catch(() => undefined);
  ghost.remove();
  return true;
}

/** The picture in a card that matches the flight (else its last picture). */
export function landingFor(card: HTMLElement, src: string): HTMLElement | null {
  const images = Array.from(card.querySelectorAll<HTMLImageElement>("img"));
  return (
    images.find((img) => img.currentSrc === src || img.src === src) ||
    images[images.length - 1] ||
    null
  );
}
