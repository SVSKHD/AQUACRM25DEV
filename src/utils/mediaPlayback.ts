// Native audio/video playback helpers for the Audio Library, Reel editor and
// Reel player. Playback never depends on WaveSurfer: the waveform is only a
// picture on top of a normal <audio> element.

// Only one track plays at a time across the CRM: starting one pauses the
// one that was playing.
let current: HTMLMediaElement | null = null;
export const claimPlayback = (element: HTMLMediaElement) => {
  if (current && current !== element && !current.paused) current.pause();
  current = element;
};
export const releasePlayback = (element: HTMLMediaElement) => {
  if (current === element) current = null;
};

// MediaError.code → what to tell staff.
export const mediaErrorMessage = (code: number | null | undefined) => {
  switch (code) {
    case 1:
      return "Playback was stopped before the audio loaded.";
    case 2:
      return "The audio couldn't be downloaded (network or storage problem).";
    case 3:
      return "The browser couldn't decode this audio file.";
    case 4:
      return "This browser can't play the file, or the playback link expired. Reload the library.";
    default:
      return "The audio couldn't be played.";
  }
};

const round2 = (value: number) => Math.round(value * 100) / 100;

// A segment of `length` seconds starting at `from`, kept inside the track.
export const segmentFrom = (from: number, duration: number, length = 10) => {
  if (!Number.isFinite(duration) || duration <= 0)
    return { start: 0, end: length };
  if (duration <= length) return { start: 0, end: round2(duration) };
  const start = Math.min(Math.max(0, from), duration - length);
  return { start: round2(start), end: round2(start + length) };
};

// The default segment for a track used in a Reel of `length` seconds:
// skips a quiet intro on longer tracks (same rule as the server's
// automatic pick).
export const defaultSegment = (duration: number | null, length = 10) => {
  const total = duration ?? length;
  if (total <= length + 0.5) return { start: 0, end: round2(total) };
  const start =
    total >= 30 ? Math.min(Math.round(total * 0.1), total - length) : 0;
  return { start, end: round2(start + length) };
};
