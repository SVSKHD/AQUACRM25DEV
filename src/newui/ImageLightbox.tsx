import type { ReactNode } from "react";
import { Maximize2 } from "lucide-react";
import "./imageLightbox.css";

/**
 * Table thumbnail: a 64px picture that opens the lightbox. The click doesn't
 * reach the row (which opens the editor). Without a picture, `fallback`.
 */
export function ZoomThumb({
  images,
  title,
  onOpen,
  fallback,
}: {
  images: string[];
  title: string;
  onOpen: (images: string[], title: string) => void;
  fallback: ReactNode;
}) {
  const url = images.find(Boolean);
  if (!url) return <span className="ncat-thumb is-row">{fallback}</span>;
  return (
    <button
      type="button"
      className="ncat-thumb is-row nlb-thumb"
      onClick={(event) => {
        event.stopPropagation();
        onOpen(images, title);
      }}
      aria-label={`Enlarge picture of ${title}`}
      title="Enlarge picture"
    >
      <img src={url} alt="" loading="lazy" decoding="async" />
      <span className="nlb-thumb-icon" aria-hidden="true">
        <Maximize2 />
      </span>
    </button>
  );
}

/** Enlarge button laid over a card's picture (outside the card's main button). */
export function ZoomButton({
  images,
  title,
  onOpen,
}: {
  images: string[];
  title: string;
  onOpen: (images: string[], title: string) => void;
}) {
  if (!images.some(Boolean)) return null;
  return (
    <button
      type="button"
      className="nlb-zoom"
      onClick={() => onOpen(images, title)}
      aria-label={`Enlarge picture of ${title}`}
      title="Enlarge picture"
    >
      <Maximize2 aria-hidden="true" />
    </button>
  );
}
