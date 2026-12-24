import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import NuiDialog from "./NuiDialog";
import "./imageLightbox.css";

interface LightboxState {
  images: string[];
  title: string;
  index: number;
}

/**
 * One enlarged-picture dialog per screen. `show(images, title)` opens it;
 * render `lightbox` once. Left/right arrows (keys or buttons) step through
 * an item's pictures.
 */
export function useImageLightbox() {
  const [state, setState] = useState<LightboxState | null>(null);
  const show = useCallback((images: string[], title: string, index = 0) => {
    const list = images.filter(Boolean);
    if (list.length) setState({ images: list, title, index });
  }, []);
  const close = useCallback(() => setState(null), []);
  const step = useCallback(
    (by: number) =>
      setState((current) =>
        current
          ? {
              ...current,
              index:
                (current.index + by + current.images.length) %
                current.images.length,
            }
          : current,
      ),
    [],
  );

  const count = state?.images.length ?? 0;
  useEffect(() => {
    if (count < 2) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") step(1);
      else if (event.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, step]);

  const url = state ? state.images[state.index] : "";
  const lightbox: ReactNode = (
    <NuiDialog
      open={Boolean(state)}
      onClose={close}
      size="lg"
      title={state?.title || "Picture"}
      subtitle={
        count > 1 ? `Picture ${(state?.index ?? 0) + 1} of ${count}` : undefined
      }
      footer={
        url ? (
          <a
            className="nui-pill-btn"
            href={url}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink aria-hidden="true" /> Open full size
          </a>
        ) : undefined
      }
    >
      {state && (
        <div className="nlb">
          <figure className="nlb-stage">
            <img
              key={url}
              src={url}
              alt={`${state.title}, picture ${state.index + 1}`}
              decoding="async"
            />
          </figure>
          {count > 1 && (
            <>
              <button
                type="button"
                className="nlb-nav is-prev"
                onClick={() => step(-1)}
                aria-label="Previous picture"
              >
                <ChevronLeft aria-hidden="true" />
              </button>
              <button
                type="button"
                className="nlb-nav is-next"
                onClick={() => step(1)}
                aria-label="Next picture"
              >
                <ChevronRight aria-hidden="true" />
              </button>
              <ul className="nlb-strip" aria-label="All pictures">
                {state.images.map((image, index) => (
                  <li key={`${image}-${index}`}>
                    <button
                      type="button"
                      aria-label={`Show picture ${index + 1}`}
                      aria-current={index === state.index ? "true" : undefined}
                      onClick={() =>
                        setState((current) =>
                          current ? { ...current, index } : current,
                        )
                      }
                    >
                      <img src={image} alt="" loading="lazy" decoding="async" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </NuiDialog>
  );

  return { show, lightbox };
}
