import { useEffect, useMemo, useRef, useState } from "react";
import { useWavesurfer } from "@wavesurfer/react";
import RegionsPlugin, {
  type Region,
} from "wavesurfer.js/dist/plugins/regions.esm.js";
import { Pause, Play, Repeat } from "lucide-react";
import { LiquidButton } from "../../ui/liquid";
import { clockTime } from "../../../utils/socialReels";

// Waveform of an Audio Library file (WaveSurfer v7). With `selection`, a
// draggable/resizable region marks the part used in the Reel (trim); "Play
// selection" plays just that part, looping when `loop` is on.

type Props = {
  url: string;
  height?: number;
  selection?: { start: number; end: number } | null;
  onSelectionChange?: (start: number, end: number) => void;
  loop?: boolean;
};

const round2 = (value: number) => Math.round(value * 100) / 100;

export default function AudioWaveform({
  url,
  height = 72,
  selection = null,
  onSelectionChange,
  loop = false,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const regions = useMemo(() => RegionsPlugin.create(), []);
  const plugins = useMemo(() => [regions], [regions]);
  const regionRef = useRef<Region | null>(null);
  const loopRef = useRef(loop);
  const onChangeRef = useRef(onSelectionChange);
  const [loadError, setLoadError] = useState<string | null>(null);
  loopRef.current = loop;
  onChangeRef.current = onSelectionChange;

  const { wavesurfer, isReady, isPlaying, currentTime } = useWavesurfer({
    container: containerRef,
    url,
    height,
    waveColor: "rgba(100, 116, 139, 0.55)",
    progressColor: "rgba(14, 165, 233, 0.9)",
    cursorColor: "#0ea5e9",
    barWidth: 2,
    barGap: 1,
    barRadius: 2,
    normalize: true,
    dragToSeek: true,
    plugins,
  });

  useEffect(() => {
    if (!wavesurfer) return undefined;
    setLoadError(null);
    return wavesurfer.on("error", () =>
      setLoadError("The audio couldn't be loaded for the waveform."),
    );
  }, [wavesurfer]);

  // The selection region: created once the audio is ready, then kept in
  // step with the form (typed start/end).
  useEffect(() => {
    if (!isReady) return;
    if (!selection) {
      regions.clearRegions();
      regionRef.current = null;
      return;
    }
    const region = regionRef.current;
    if (!region) {
      regionRef.current = regions.addRegion({
        start: selection.start,
        end: selection.end,
        color: "rgba(14, 165, 233, 0.18)",
        drag: true,
        resize: true,
      });
    } else if (
      Math.abs(region.start - selection.start) > 0.01 ||
      Math.abs(region.end - selection.end) > 0.01
    ) {
      region.setOptions({ start: selection.start, end: selection.end });
    }
  }, [isReady, regions, selection]);

  useEffect(() => {
    const offUpdate = regions.on("region-updated", (region) =>
      onChangeRef.current?.(round2(region.start), round2(region.end)),
    );
    const offOut = regions.on("region-out", (region) => {
      if (loopRef.current) region.play();
      else wavesurfer?.pause();
    });
    return () => {
      offUpdate();
      offOut();
    };
  }, [regions, wavesurfer]);

  const playSelection = () => {
    if (!wavesurfer) return;
    if (isPlaying) {
      wavesurfer.pause();
      return;
    }
    if (regionRef.current) regionRef.current.play();
    else void wavesurfer.play();
  };

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white/60 px-1 dark:border-white/10 dark:bg-white/5"
        style={{ minHeight: height }}
      />
      {loadError && (
        <p className="text-xs text-rose-700 dark:text-rose-200">{loadError}</p>
      )}
      <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-600 dark:text-white/60">
        <LiquidButton
          type="button"
          variant="soft"
          disabled={!isReady}
          onClick={playSelection}
        >
          {isPlaying ? (
            <Pause className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4" aria-hidden="true" />
          )}
          {isPlaying ? "Pause" : selection ? "Play selection" : "Play"}
        </LiquidButton>
        {loop && selection && (
          <span className="inline-flex items-center gap-1">
            <Repeat className="h-3.5 w-3.5" aria-hidden="true" /> Loops
          </span>
        )}
        <span className="tabular-nums">
          {isReady
            ? `${clockTime(currentTime)} / ${clockTime(wavesurfer?.getDuration() || 0)}`
            : "Loading waveform…"}
        </span>
        {selection && (
          <span className="tabular-nums">
            Selected {clockTime(selection.start)}–{clockTime(selection.end)} (
            {round2(selection.end - selection.start)} s). Drag the blue area or
            its edges.
          </span>
        )}
      </div>
    </div>
  );
}
