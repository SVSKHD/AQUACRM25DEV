import { useState } from "react";
import { Camera } from "lucide-react";
import { LiquidBadge, LiquidButton } from "../ui/liquid";
import {
  MOTION_LABELS,
  compositionLabel,
  type StudioDirection,
  type StudioVisualCheck,
} from "../../utils/imageStudio";

export function Thumb({ url, label }: { url: string; label: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="block overflow-hidden rounded-xl border border-slate-200 dark:border-white/10"
      title={`Open the ${label.toLowerCase()}`}
    >
      <img
        src={url}
        alt={label}
        className="aspect-square w-full object-cover"
        loading="lazy"
      />
      <span className="block px-2 py-1 text-[11px] text-neutral-600 dark:text-white/60">
        {label}
      </span>
    </a>
  );
}

export function PhotoPlaceholder({ label }: { label: string }) {
  return (
    <div
      className="block overflow-hidden rounded-xl border border-dashed border-slate-300 dark:border-white/15"
      aria-hidden="true"
    >
      <div className="flex aspect-square w-full animate-pulse items-center justify-center bg-slate-100 dark:bg-white/5">
        <Camera className="h-6 w-6 text-slate-400 dark:text-white/30" />
      </div>
      <span className="block px-2 py-1 text-[11px] text-neutral-500 dark:text-white/50">
        {label}
      </span>
    </div>
  );
}

const label = "text-xs text-neutral-500 dark:text-white/50";

/** Claude's creative direction for a v2 concept: style, message, why there is
 *  (or isn't) a person, the close-up and the Reel motion. */
export function DirectionSummary({
  direction,
  references,
}: {
  direction: StudioDirection;
  references: string[];
}) {
  const style = compositionLabel(direction.composition);
  return (
    <div className="space-y-1 text-neutral-700 dark:text-white/75">
      {style && (
        <p>
          <span className={label}>Style: </span>
          <LiquidBadge className="bg-cyan-100 text-cyan-900 dark:bg-cyan-500/20 dark:text-cyan-100">
            {style}
          </LiquidBadge>
          {direction.compositionReason && (
            <span> {direction.compositionReason}</span>
          )}
        </p>
      )}
      {direction.message && (
        <p>
          <span className={label}>Message: </span>
          {direction.message}
        </p>
      )}
      <p>
        <span className={label}>People: </span>
        {direction.peopleNeeded ? "Yes" : "None"}
        {direction.peopleReason ? ` (${direction.peopleReason})` : ""}
      </p>
      {direction.detail && (
        <p>
          <span className={label}>Close-up: </span>
          {direction.detail.subject}
          {direction.detail.why ? ` (${direction.detail.why})` : ""}
        </p>
      )}
      {direction.motion && (
        <p>
          <span className={label}>Reel motion: </span>
          {MOTION_LABELS[direction.motion] || direction.motion}
          {direction.motion !== "still" ? " (title and logo stay still)" : ""}
        </p>
      )}
      {references.length > 0 && (
        <p>
          <span className={label}>Real catalogue photo used: </span>
          {references.join(", ")}
        </p>
      )}
    </div>
  );
}

/** The check Claude made of the GPT photo, and any photos it turned down. */
export function VisualCheckLine({ check }: { check: StudioVisualCheck }) {
  const [open, setOpen] = useState(false);
  const status = check.skipped
    ? {
        text: "Picture check off",
        tone: "bg-slate-100 text-slate-800 dark:bg-white/10 dark:text-white/80",
      }
    : check.passed
      ? {
          text: "Picture check passed",
          tone: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200",
        }
      : {
          text: "Picture check failed",
          tone: "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200",
        };
  const extra = check.warnings.length + check.rejected.length;
  return (
    <div className="space-y-1 text-xs text-neutral-700 dark:text-white/75">
      <div className="flex flex-wrap items-center gap-2">
        <LiquidBadge className={status.tone}>
          {status.text}
          {check.score !== null ? ` · ${check.score}/10` : ""}
        </LiquidBadge>
        {check.rejected.length > 0 && (
          <span>
            {check.rejected.length} earlier picture
            {check.rejected.length === 1 ? " was" : "s were"} turned down
          </span>
        )}
        {extra > 0 && (
          <LiquidButton
            type="button"
            variant="ghost"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
          >
            {open ? "Hide check details" : "Check details"}
          </LiquidButton>
        )}
      </div>
      {check.summary && <p>{check.summary}</p>}
      {open && (
        <ul className="list-disc space-y-1 pl-5">
          {check.warnings.map((w) => (
            <li key={w} className="text-amber-800 dark:text-amber-200">
              {w}
            </li>
          ))}
          {check.rejected.map((r, i) => (
            <li key={r.url || i}>
              Turned down
              {r.score !== null ? ` (${r.score}/10)` : ""}:{" "}
              {r.failures.join(", ") || "no reason given"}
              {r.url && (
                <>
                  {" · "}
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    see picture
                  </a>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
