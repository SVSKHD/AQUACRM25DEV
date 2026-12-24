import { motion } from "framer-motion";
import type { StageState } from "../../utils/socialPostCard";

export type PipelineStage = { key: string; label: string; state: StageState };

const STATE_TEXT: Record<StageState, string> = {
  done: "done",
  current: "waiting",
  working: "in progress",
  failed: "failed",
  todo: "not started",
};

// How full each rail is. Only transform is animated (scaleX), so a change
// from a refresh (a render finishing, a post going live) slides the fill on
// the compositor instead of re-laying out the card.
const FILL: Record<StageState, number> = {
  done: 1,
  failed: 1,
  working: 0.55,
  current: 0.18,
  todo: 0,
};

/**
 * The post's real stages as a row of rails: filled when done, red when it
 * failed, a moving sheen while the server works on it (off with reduced
 * motion). The text under each rail and the list's label carry the same
 * information for screen readers and without colour.
 */
export default function Pipeline({
  stages,
  summary,
  compact = false,
}: {
  stages: PipelineStage[];
  summary: string;
  compact?: boolean;
}) {
  return (
    <ol
      className={`nsoc-pipe${compact ? " is-compact" : ""}`}
      aria-label={`Progress: ${summary}`}
      title={summary}
      style={{
        gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))`,
      }}
    >
      {stages.map((stage, index) => (
        <li
          key={stage.key}
          className={`nsoc-pipe-step is-${stage.state}`}
          aria-current={
            stage.state === "working" || stage.state === "current"
              ? "step"
              : undefined
          }
        >
          <span className="nsoc-pipe-rail" aria-hidden="true">
            <motion.span
              className="nsoc-pipe-fill"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: FILL[stage.state] }}
              transition={{
                type: "spring",
                stiffness: 260,
                damping: 34,
                mass: 0.9,
                delay: Math.min(index, 6) * 0.06,
              }}
            />
          </span>
          <span className="nsoc-pipe-label">
            {stage.label}
            <span className="sr-only">: {STATE_TEXT[stage.state]}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
