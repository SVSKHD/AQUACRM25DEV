import { useCallback, useEffect, useRef, useState } from "react";
import {
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Volume2,
  VolumeX,
} from "lucide-react";
import { LiquidButton, LiquidIconButton, LiquidRange } from "../../ui/liquid";
import { clockTime } from "../../../utils/socialReels";
import {
  claimPlayback,
  mediaErrorMessage,
  releasePlayback,
  segmentFrom,
} from "../../../utils/mediaPlayback";
import AudioWaveform from "./AudioWaveform";

// Audio Library track player: a native <audio> element with its own
// controls (play/pause, seek, volume, mute, time, loading, clear errors,
// retry). Works on desktop and mobile; only one track plays at a time in
// the CRM. The waveform is an optional picture on top (AudioWaveform) and
// can fail without affecting playback.
// With `selection`, "Play segment" plays just that part (looping when
// `loop`), and "Use 10 s from here" moves the segment to the current
// position.

type Props = {
  url: string;
  title: string;
  selection?: { start: number; end: number } | null;
  onSelectionChange?: (start: number, end: number) => void;
  segmentLength?: number;
  loop?: boolean;
  waveform?: boolean;
  compact?: boolean;
};

export default function AudioPlayer({
  url,
  title,
  selection = null,
  onSelectionChange,
  segmentLength = 10,
  loop = false,
  waveform = true,
  compact = false,
}: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [segmentMode, setSegmentMode] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const selectionRef = useRef(selection);
  const loopRef = useRef(loop);
  const segmentRef = useRef(segmentMode);
  selectionRef.current = selection;
  loopRef.current = loop;
  segmentRef.current = segmentMode;

  useEffect(() => {
    setPlaying(false);
    setCurrent(0);
    setDuration(0);
    setError(null);
    setLoading(true);
  }, [url]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;
    const on = (name: string, fn: () => void) => {
      audio.addEventListener(name, fn);
      return () => audio.removeEventListener(name, fn);
    };
    const offs = [
      on("loadedmetadata", () => {
        setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
        setLoading(false);
      }),
      on("canplay", () => setLoading(false)),
      on("waiting", () => setLoading(true)),
      on("playing", () => setLoading(false)),
      on("play", () => {
        claimPlayback(audio);
        setPlaying(true);
      }),
      on("pause", () => setPlaying(false)),
      on("ended", () => setPlaying(false)),
      on("timeupdate", () => {
        setCurrent(audio.currentTime);
        const part = selectionRef.current;
        if (segmentRef.current && part && audio.currentTime >= part.end) {
          if (loopRef.current) audio.currentTime = part.start;
          else {
            audio.pause();
            audio.currentTime = part.start;
          }
        }
      }),
      on("error", () => {
        setLoading(false);
        setPlaying(false);
        setError(mediaErrorMessage(audio.error?.code));
      }),
    ];
    // Metadata may already be there (cached file) before the listeners.
    if (audio.readyState >= 1) {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      setLoading(false);
    }
    return () => {
      offs.forEach((off) => off());
      audio.pause();
      releasePlayback(audio);
    };
  }, [url]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);
  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
  }, [muted]);

  const start = useCallback(async (from?: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (from !== undefined) audio.currentTime = from;
    setError(null);
    try {
      await audio.play();
    } catch (caught) {
      // Autoplay rules or a load error; the error event explains the latter.
      if ((caught as Error)?.name === "NotAllowedError")
        setError("The browser blocked playback. Press play again.");
    }
  }, []);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    setSegmentMode(false);
    void start();
  };

  const toggleSegment = () => {
    const audio = audioRef.current;
    if (!audio || !selection) return;
    if (!audio.paused && segmentMode) {
      audio.pause();
      return;
    }
    setSegmentMode(true);
    void start(selection.start);
  };

  const retry = () => {
    const audio = audioRef.current;
    if (!audio) return;
    setError(null);
    setLoading(true);
    audio.load();
  };

  const seek = (time: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(time)) return;
    audio.currentTime = Math.max(0, Math.min(time, duration || time));
    setCurrent(audio.currentTime);
  };

  const useHere = () => {
    if (!onSelectionChange) return;
    const part = segmentFrom(current, duration, segmentLength);
    onSelectionChange(part.start, part.end);
  };

  return (
    <div className="space-y-2" aria-label={`Audio player: ${title}`}>
      {/* No crossOrigin: plain playback needs no CORS, so a storage
          without CORS headers can't break it (only the waveform needs it). */}
      <audio ref={audioRef} src={url} preload="metadata" />
      {waveform && !error && (
        <AudioWaveform
          url={url}
          height={compact ? 48 : 64}
          currentTime={current}
          onSeek={seek}
          selection={selection}
          onSelectionChange={onSelectionChange}
        />
      )}
      <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-600 dark:text-white/60">
        <LiquidButton
          type="button"
          variant="soft"
          onClick={toggle}
          disabled={Boolean(error)}
          aria-label={playing && !segmentMode ? "Pause" : "Play"}
        >
          {loading && playing ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : playing && !segmentMode ? (
            <Pause className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4" aria-hidden="true" />
          )}
          {playing && !segmentMode ? "Pause" : "Play"}
        </LiquidButton>
        {selection && (
          <LiquidButton
            type="button"
            variant="soft"
            onClick={toggleSegment}
            disabled={Boolean(error)}
          >
            {playing && segmentMode ? (
              <Pause className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4" aria-hidden="true" />
            )}
            {playing && segmentMode ? "Pause" : "Play segment"}
          </LiquidButton>
        )}
        {selection && onSelectionChange && (
          <LiquidButton
            type="button"
            variant="soft"
            onClick={useHere}
            disabled={!duration}
            title={`Use ${segmentLength} seconds starting at the current position`}
          >
            <Scissors className="h-4 w-4" aria-hidden="true" />
            Use {segmentLength} s from here
          </LiquidButton>
        )}
        <span className="tabular-nums">
          {loading && !duration ? (
            <span className="inline-flex items-center gap-1">
              <Loader2
                className="h-3.5 w-3.5 animate-spin"
                aria-hidden="true"
              />
              Loading audio…
            </span>
          ) : (
            `${clockTime(current)} / ${clockTime(duration)}`
          )}
        </span>
        <LiquidIconButton
          type="button"
          onClick={() => setMuted((m) => !m)}
          aria-label={muted ? "Unmute" : "Mute"}
          title={muted ? "Unmute" : "Mute"}
        >
          {muted || volume === 0 ? (
            <VolumeX className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4" aria-hidden="true" />
          )}
        </LiquidIconButton>
        <LiquidRange
          aria-label="Volume"
          min={0}
          max={100}
          step={5}
          value={Math.round(volume * 100)}
          onChange={(e) => setVolume(Number(e.target.value) / 100)}
          wrapperClassName="w-24"
        />
      </div>
      <LiquidRange
        aria-label="Position"
        min={0}
        max={Math.max(0.1, duration)}
        step={0.1}
        value={Math.min(current, duration || 0)}
        disabled={!duration || Boolean(error)}
        onChange={(e) => seek(Number(e.target.value))}
      />
      {selection && (
        <p className="text-xs tabular-nums text-neutral-600 dark:text-white/60">
          Segment {clockTime(selection.start)}–{clockTime(selection.end)} (
          {Math.round((selection.end - selection.start) * 10) / 10} s)
          {waveform ? ". Drag the blue area or its edges." : ""}
        </p>
      )}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-300/60 bg-rose-50/80 px-3 py-2 text-xs text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-100"
        >
          <span>{error}</span>
          <LiquidButton type="button" variant="soft" onClick={retry}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Retry
          </LiquidButton>
        </div>
      )}
    </div>
  );
}
