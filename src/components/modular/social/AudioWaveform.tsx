import { useEffect, useMemo, useRef, useState } from "react";
import { useWavesurfer } from "@wavesurfer/react";
import RegionsPlugin, {
  type Region,
} from "wavesurfer.js/dist/plugins/regions.esm.js";

// Waveform picture of an Audio Library track (WaveSurfer v7), optional.
// It never plays sound: WaveSurfer gets its own muted media element, and the
// real playback is the parent's native <audio> (AudioPlayer). So if the
// file can't be fetched or decoded for the waveform (CORS, codec, size), the
// track still plays and only the picture is missing.
// - currentTime: the player's position, drawn as progress
// - onSeek: a click/drag on the waveform
// - selection + onSelectionChange: a draggable/resizable region (the part
//   of the track used in the Reel)

type Props = {
  url: string;
  height?: number;
  currentTime?: number;
  onSeek?: (time: number) => void;
  selection?: { start: number; end: number } | null;
  onSelectionChange?: (start: number, end: number) => void;
  onUnavailable?: (reason: string) => void;
};

const round2 = (value: number) => Math.round(value * 100) / 100;

export default function AudioWaveform({
  url,
  height = 64,
  currentTime = 0,
  onSeek,
  selection = null,
  onSelectionChange,
  onUnavailable,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  // Silent element owned by the waveform; never played.
  const [media] = useState(() => {
    const element = document.createElement("audio");
    element.muted = true;
    element.preload = "metadata";
    element.crossOrigin = "anonymous";
    return element;
  });
  const regions = useMemo(() => RegionsPlugin.create(), []);
  const plugins = useMemo(() => [regions], [regions]);
  const regionRef = useRef<Region | null>(null);
  const onChangeRef = useRef(onSelectionChange);
  const onSeekRef = useRef(onSeek);
  const onUnavailableRef = useRef(onUnavailable);
  const [failed, setFailed] = useState(false);
  onChangeRef.current = onSelectionChange;
  onSeekRef.current = onSeek;
  onUnavailableRef.current = onUnavailable;

  const { wavesurfer, isReady } = useWavesurfer({
    container: containerRef,
    url,
    media,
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
    setFailed(false);
    const offError = wavesurfer.on("error", (error) => {
      setFailed(true);
      onUnavailableRef.current?.(
        String((error as Error)?.message || error || "decode failed"),
      );
    });
    const offInteraction = wavesurfer.on("interaction", (time) => {
      media.pause();
      onSeekRef.current?.(time);
    });
    return () => {
      offError();
      offInteraction();
    };
  }, [wavesurfer, media]);

  useEffect(() => () => media.removeAttribute("src"), [media]);

  // Progress follows the real player.
  useEffect(() => {
    if (!wavesurfer || !isReady) return;
    if (Math.abs(wavesurfer.getCurrentTime() - currentTime) > 0.05)
      wavesurfer.setTime(currentTime);
  }, [wavesurfer, isReady, currentTime]);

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

  useEffect(
    () =>
      regions.on("region-updated", (region) =>
        onChangeRef.current?.(round2(region.start), round2(region.end)),
      ),
    [regions],
  );

  if (failed)
    return (
      <p className="text-xs text-neutral-500 dark:text-white/50">
        Waveform unavailable for this file. Playback and the start/end fields
        still work.
      </p>
    );
  return (
    <div>
      <div
        ref={containerRef}
        className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white/60 px-1 dark:border-white/10 dark:bg-white/5"
        style={{ minHeight: height }}
      />
      {!isReady && (
        <p className="mt-1 text-xs text-neutral-500 dark:text-white/50">
          Drawing the waveform…
        </p>
      )}
    </div>
  );
}
