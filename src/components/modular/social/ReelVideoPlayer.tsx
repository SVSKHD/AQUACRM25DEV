import { useCallback, useEffect, useRef, useState } from "react";
import {
  Download,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { LiquidIconButton, LiquidRange } from "../../ui/liquid";
import { clockTime } from "../../../utils/socialReels";

// Plays the rendered Reel MP4 itself (sound included) in a 9:16 frame.
// Native <video>: the browser streams it from Cloudinary with HTTP Range
// requests, so seeking works without downloading the whole file.

type Props = {
  src: string;
  poster?: string | null;
  title: string;
  downloadName: string;
};

export default function ReelVideoPlayer({
  src,
  poster,
  title,
  downloadName,
}: Props) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  // A new video (re-render) starts from the beginning.
  useEffect(() => {
    setPlaying(false);
    setEnded(false);
    setCurrent(0);
    setDuration(0);
    setError(null);
  }, [src]);

  useEffect(() => {
    const onChange = () =>
      setFullscreen(document.fullscreenElement === frameRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggle = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) {
      if (video.ended) video.currentTime = 0;
      void video.play().catch(() => setError("The browser blocked playback."));
    } else video.pause();
  }, []);

  const replay = () => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    void video.play().catch(() => {});
  };

  const seek = (value: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = value;
    setCurrent(value);
  };

  const changeVolume = (value: number) => {
    const video = videoRef.current;
    setVolume(value);
    if (!video) return;
    video.volume = value;
    video.muted = value === 0;
    setMuted(value === 0);
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    if (!video.muted && video.volume === 0) {
      video.volume = 1;
      setVolume(1);
    }
    setMuted(video.muted);
  };

  const toggleFullscreen = async () => {
    const frame = frameRef.current;
    const video = videoRef.current as
      (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (frame?.requestFullscreen) await frame.requestFullscreen();
      else video?.webkitEnterFullscreen?.(); // iPhone Safari
    } catch {
      setError("Fullscreen isn't available here.");
    }
  };

  // Saves the MP4 itself (a plain link would open it instead on another
  // origin).
  const download = async () => {
    setDownloading(true);
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error(String(response.status));
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = downloadName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      window.open(src, "_blank", "noopener,noreferrer");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      ref={frameRef}
      className={
        fullscreen
          ? "flex h-full w-full flex-col gap-2 bg-slate-950 p-4 text-white"
          : "space-y-2"
      }
    >
      <div
        className={`relative mx-auto overflow-hidden rounded-2xl bg-black ${
          fullscreen ? "min-h-0 flex-1" : ""
        }`}
        style={{
          aspectRatio: "9 / 16",
          maxHeight: fullscreen ? "100%" : "70vh",
        }}
      >
        <video
          ref={videoRef}
          src={src}
          poster={poster || undefined}
          title={title}
          playsInline
          preload="metadata"
          className="h-full w-full object-contain"
          onClick={toggle}
          onPlay={() => {
            setPlaying(true);
            setEnded(false);
          }}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setEnded(true);
          }}
          onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
          onLoadedMetadata={(event) => {
            setDuration(event.currentTarget.duration || 0);
            event.currentTarget.volume = volume;
          }}
          onWaiting={() => setWaiting(true)}
          onPlaying={() => setWaiting(false)}
          onCanPlay={() => setWaiting(false)}
          onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
          onError={() =>
            setError("The video couldn't be loaded. Refresh and try again.")
          }
        />
        {waiting && (
          <span className="pointer-events-none absolute inset-x-0 top-3 mx-auto w-fit rounded-full bg-black/60 px-3 py-1 text-xs text-white">
            Loading…
          </span>
        )}
      </div>

      <LiquidRange
        aria-label="Seek"
        min={0}
        max={duration || 0}
        step={0.01}
        value={Math.min(current, duration || 0)}
        disabled={!duration}
        valueLabel={`${clockTime(current)} / ${clockTime(duration)}`}
        onChange={(event) => seek(Number(event.target.value))}
      />

      <div className="flex flex-wrap items-center gap-2">
        <LiquidIconButton
          type="button"
          aria-label={playing ? "Pause" : ended ? "Play again" : "Play"}
          title={playing ? "Pause" : "Play"}
          onClick={toggle}
        >
          {playing ? (
            <Pause className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4" aria-hidden="true" />
          )}
        </LiquidIconButton>
        <LiquidIconButton
          type="button"
          aria-label="Replay from the start"
          title="Replay"
          onClick={replay}
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </LiquidIconButton>
        <LiquidIconButton
          type="button"
          aria-label={muted ? "Unmute" : "Mute"}
          title={muted ? "Unmute" : "Mute"}
          onClick={toggleMute}
        >
          {muted ? (
            <VolumeX className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4" aria-hidden="true" />
          )}
        </LiquidIconButton>
        <LiquidRange
          aria-label="Volume"
          wrapperClassName="w-28"
          min={0}
          max={1}
          step={0.05}
          value={muted ? 0 : volume}
          onChange={(event) => changeVolume(Number(event.target.value))}
        />
        <span className="ml-auto flex items-center gap-2">
          <LiquidIconButton
            type="button"
            aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
            title="Fullscreen"
            onClick={() => void toggleFullscreen()}
          >
            {fullscreen ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
          </LiquidIconButton>
          <LiquidIconButton
            type="button"
            aria-label="Download the video"
            title="Download MP4"
            disabled={downloading}
            onClick={() => void download()}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
          </LiquidIconButton>
        </span>
      </div>
      {error && (
        <p className="text-xs text-rose-700 dark:text-rose-200">{error}</p>
      )}
    </div>
  );
}
