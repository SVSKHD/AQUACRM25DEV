import { useEffect, useRef, useState, type HTMLAttributes } from "react";
import "@google/model-viewer";

// Turnable 3D preview. Import it lazily: it brings three.js with it.

type ModelViewerProps = HTMLAttributes<HTMLElement> & {
  ref?: React.Ref<HTMLElement>;
  src: string;
  alt: string;
  "camera-controls"?: string;
  "touch-action"?: string;
  "camera-orbit"?: string;
  "interaction-prompt"?: string;
  "shadow-intensity"?: string;
};
declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": ModelViewerProps;
    }
  }
}

type Size = { x: number; y: number; z: number };

export default function ModelPreview({
  url,
  title,
}: {
  url: string;
  title: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [size, setSize] = useState("");

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const onLoad = () => {
      const d = (
        element as HTMLElement & { getDimensions?: () => Size }
      ).getDimensions?.();
      // Read from the file itself, so staff can compare it with the record.
      if (d)
        setSize(
          `${[d.x, d.z, d.y].map((m) => Math.round(m * 1000)).join(" × ")} mm`,
        );
      setState("ready");
    };
    const onError = () => setState("failed");
    element.addEventListener("load", onLoad);
    element.addEventListener("error", onError);
    return () => {
      element.removeEventListener("load", onLoad);
      element.removeEventListener("error", onError);
    };
  }, []);

  return (
    <figure className="m-0">
      <model-viewer
        ref={ref}
        src={url}
        alt={`3D model of ${title}`}
        camera-controls=""
        touch-action="pan-y"
        camera-orbit="25deg 80deg auto"
        interaction-prompt="none"
        shadow-intensity="0.6"
        style={{
          display: "block",
          width: "100%",
          height: 320,
          borderRadius: 16,
          backgroundColor: "#e4e9ee",
        }}
      >
        {/* The caption reports loading; this hides the built-in bar. */}
        <span slot="progress-bar" hidden />
      </model-viewer>
      <figcaption
        className="mt-2 min-h-[1.25rem] text-xs text-white/55"
        role="status"
      >
        {state === "failed"
          ? "The model could not be opened. Upload it again."
          : state === "loading"
            ? "Loading the model"
            : `In the file: ${size} (width × depth × height). Drag to turn it.`}
      </figcaption>
    </figure>
  );
}
