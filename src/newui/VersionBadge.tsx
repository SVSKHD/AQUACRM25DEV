import { useEffect, useId, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import {
  BUILD,
  apiTarget,
  buildDetails,
  versionLabel,
  type BuildInfo,
} from "../config/version";
import "./versionBadge.css";

const formatBuilt = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
};

/**
 * Header badge: "v1.0.153" with a dot for the backend in use (green
 * Production, amber Local, blue Custom). Click for the commit, branch, build
 * time and API address, with Copy details for bug reports.
 */
export function VersionBadge({ info = BUILD }: { info?: BuildInfo }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const panelId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const target = apiTarget(info.apiOrigin);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    <div className="nvb" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`nvb-btn is-${target.toLowerCase()}`}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={`Version ${info.version}, ${info.mode} build, ${target} API. Details`}
        title="Version and build details"
        onClick={() => setOpen((value) => !value)}
      >
        <span className="nvb-dot" aria-hidden="true" />
        {versionLabel(info)}
      </button>
      {open && (
        <div
          id={panelId}
          className="nvb-panel"
          role="group"
          aria-label="Version and build"
        >
          <p className="nvb-title">Aquakart CRM v{info.version}</p>
          <dl className="nvb-facts">
            <dt>Commit</dt>
            <dd className="ni-mono">
              {info.commit || "unknown"}
              {info.dirty && <span className="nvb-note"> + local changes</span>}
            </dd>
            {info.branch && (
              <>
                <dt>Branch</dt>
                <dd className="ni-mono">{info.branch}</dd>
              </>
            )}
            <dt>Build</dt>
            <dd>
              {info.mode === "development"
                ? "Development (npm run dev)"
                : "Production"}
            </dd>
            {info.builtAt && (
              <>
                <dt>
                  {info.mode === "development" ? "Server started" : "Built"}
                </dt>
                <dd>{formatBuilt(info.builtAt)}</dd>
              </>
            )}
            <dt>API</dt>
            <dd>
              <span className={`nvb-api is-${target.toLowerCase()}`}>
                {target}
              </span>{" "}
              <span className="ni-mono nvb-origin">{info.apiOrigin}</span>
            </dd>
          </dl>
          <button
            type="button"
            className="nvb-copy"
            onClick={() => {
              void navigator.clipboard
                ?.writeText(buildDetails(info))
                .then(() => setCopied(true))
                .catch(() => undefined);
            }}
          >
            {copied ? (
              <Check aria-hidden="true" />
            ) : (
              <Copy aria-hidden="true" />
            )}
            {copied ? "Copied" : "Copy details"}
          </button>
        </div>
      )}
    </div>
  );
}
