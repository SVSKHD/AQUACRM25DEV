import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
  useReducedMotion,
} from "framer-motion";
import {
  AlertTriangle,
  BookOpen,
  Camera,
  Clock,
  FileText,
  Loader2,
  Play,
  RefreshCw,
  Repeat,
  RotateCcw,
  Settings2,
  Sparkles,
  Type,
  Wand2,
  XCircle,
} from "lucide-react";
import {
  LiquidCombobox,
  LiquidInput,
  LiquidTextarea,
} from "../../components/ui/liquid";
import {
  DirectionSummary,
  PhotoPlaceholder,
  Thumb,
  VisualCheckLine,
} from "../../components/tabs/ImageStudioParts";
import { useImageStudio, useNow } from "../../components/tabs/useImageStudio";
import ContentJobDrawer from "../../components/modular/content/ContentJobDrawer";
import CampaignBoard from "../../components/modular/social/CampaignBoard";
import JobConfirmDialog from "../../components/modular/jobs/JobConfirmDialog";
import {
  formatDateTime,
  statusTone,
  type StatusTone,
} from "../../utils/contentBoard";
import { usd } from "../../utils/imageGeneration";
import {
  MAX_NOTE,
  MAX_TOPIC,
  STUDIO_STEPS,
  studioActivity,
  studioErrorText,
  studioStatusLabel,
  type RequeueMode,
  type StudioJob,
} from "../../utils/imageStudio";
import type { StageState } from "../../utils/socialPostCard";
import Pipeline, { type PipelineStage } from "./Pipeline";
import { cardEnter, ease, glide } from "./socialMotion";
import "../billing/invoicesScreen.css";
import "../catalog/catalogScreens.css";
import "./socialScreens.css";
import { spotlight, useDeepLinkParam } from "../notifications/useDeepLink";
import { fly, landingFor, takeFlight } from "../notifications/flight";

const TIME_ZONE = "Asia/Kolkata";

const TONE_CHIP: Record<StatusTone, string> = {
  neutral: "ni-chip",
  working: "ni-chip is-info",
  done: "ni-chip is-good",
  warning: "ni-chip is-warn",
  error: "ni-chip is-bad",
};

/** The six studio steps as pipeline stages, from the job's real progress. */
const studioStages = (job: StudioJob): PipelineStage[] => {
  const failed = job.status.startsWith("failed:") || job.status === "missed";
  return STUDIO_STEPS.map((label, index) => {
    let state: StageState = "todo";
    if (index <= job.progress) state = "done";
    else if (index === job.progress + 1) {
      if (failed) state = "failed";
      else if (job.active) state = "working";
    }
    return { key: label, label, state };
  });
};

const stagesText = (job: StudioJob) => {
  const done = Math.min(Math.max(job.progress + 1, 0), STUDIO_STEPS.length);
  return `${done} of ${STUDIO_STEPS.length} steps done · ${studioStatusLabel(job)}`;
};

/** A photo slot: fades and settles in when its picture arrives. */
function PhotoSlot({
  url,
  label,
  waiting,
}: {
  url: string | null;
  label: string;
  waiting: boolean;
}) {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {url ? (
        <motion.div
          key={url}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.32, ease }}
        >
          <Thumb url={url} label={label} />
        </motion.div>
      ) : waiting ? (
        <motion.div key="waiting" exit={{ opacity: 0 }}>
          <PhotoPlaceholder label={`${label} (coming)`} />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function StudioJobCard({
  job,
  index,
  canManage,
  busy,
  onRetry,
  onRunNow,
  onCancel,
  onRequeue,
  onDetails,
  onOpenPosts,
}: {
  job: StudioJob;
  index: number;
  canManage: boolean;
  busy: boolean;
  onRetry: () => void;
  onRunNow: () => void;
  onCancel: () => void;
  onRequeue: (mode: RequeueMode) => void;
  onDetails: () => void;
  onOpenPosts: () => void;
}) {
  const [showCaption, setShowCaption] = useState(false);
  const tone: StatusTone =
    job.status === "skipped" ? "neutral" : statusTone(job);
  const now = useNow(job.active);
  const activity = studioActivity(job, now);
  const failure = studioErrorText(job.lastError);
  const failed = job.status.startsWith("failed:");
  const concept = job.concept;
  const title = job.studioTopic || job.blogTitle || "Studio post";

  return (
    <motion.li
      layout="position"
      className="nst-job"
      data-job-key={job.key}
      {...cardEnter(index)}
    >
      <div className="nst-job-head">
        <div className="nst-job-titles">
          <h3 className="nst-job-title">{title}</h3>
          <p className="ni-muted nst-job-meta">
            {formatDateTime(job.createdAt, TIME_ZONE)}
            {job.requestedBy ? ` · by ${job.requestedBy}` : ""}
            {job.blogTitle && job.studioTopic !== job.blogTitle
              ? ` · blog: ${job.blogTitle}`
              : ""}
            {job.fromJob
              ? job.sameConcept
                ? " · requeued, same concept"
                : " · requeued, new concept"
              : ""}
          </p>
        </div>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={
              activity ? (activity.waiting ? "waiting" : "working") : job.status
            }
            className={`${TONE_CHIP[activity ? "working" : tone]} nst-chip`}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.18 }}
          >
            {activity && !activity.waiting && (
              <Loader2 aria-hidden="true" className="ni-spin" />
            )}
            {activity
              ? activity.waiting
                ? "Waiting"
                : "Working…"
              : studioStatusLabel(job)}
          </motion.span>
        </AnimatePresence>
      </div>

      <Pipeline stages={studioStages(job)} summary={stagesText(job)} />

      {activity && (
        <div role="status" aria-live="polite" className="nst-activity">
          {activity.waiting ? (
            <Clock aria-hidden="true" />
          ) : (
            <Loader2 aria-hidden="true" className="ni-spin" />
          )}
          <div>
            <p className="nst-activity-text">{activity.text}</p>
            {activity.detail && <p className="ni-muted">{activity.detail}</p>}
          </div>
        </div>
      )}

      {failure && (
        <div className={`nst-problem${failed ? " is-bad" : " is-warn"}`}>
          <AlertTriangle aria-hidden="true" />
          <div>
            <p>
              <strong>
                {failed ? "Stopped" : "Problem"}
                {failure.step ? ` at ${failure.step}` : ""}:
              </strong>{" "}
              {failure.message}
              {failed
                ? canManage && job.actions.retry
                  ? " Press Retry or New concept."
                  : ""
                : job.active
                  ? " It tries again by itself."
                  : ""}
            </p>
            {failure.technical && (
              <details className="nst-tech">
                <summary>Technical details</summary>
                <p>{failure.technical}</p>
              </details>
            )}
          </div>
        </div>
      )}

      <div className="nst-job-body">
        <div className="nst-concept">
          {job.note && (
            <p>
              <span className="ni-muted">Note: </span>
              {job.note}
            </p>
          )}
          {concept ? (
            <>
              <div className="nst-headline">
                {concept.eyebrow && (
                  <p className="ni-muted nst-eyebrow">{concept.eyebrow}</p>
                )}
                <p className="nst-headline-text">{concept.headline}</p>
                {concept.subline && <p>{concept.subline}</p>}
              </div>
              {concept.subjects.length > 0 && (
                <p className="nst-subjects">
                  <span className="ni-muted">Must show: </span>
                  {concept.subjects.map((subject) => (
                    <span
                      key={subject.name}
                      className="ni-chip is-good"
                      title={subject.look}
                    >
                      {subject.name}
                    </span>
                  ))}
                </p>
              )}
              {concept.people && (
                <p>
                  <span className="ni-muted">People: </span>
                  {concept.people}
                </p>
              )}
              {concept.direction && (
                <DirectionSummary
                  direction={concept.direction}
                  references={job.catalogueReferences}
                />
              )}
              {concept.scene && (
                <p>
                  <span className="ni-muted">Scene for GPT Image: </span>
                  {concept.scene}
                </p>
              )}
              {concept.caption && (
                <div>
                  <button
                    type="button"
                    className="ni-row-action"
                    aria-expanded={showCaption}
                    onClick={() => setShowCaption((v) => !v)}
                  >
                    {showCaption ? "Hide caption" : "Show caption"}
                  </button>
                  <AnimatePresence initial={false}>
                    {showCaption && (
                      <motion.p
                        className="nst-caption"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.22, ease }}
                      >
                        {concept.caption}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </>
          ) : job.active ? (
            <div className="nst-concept-skel" aria-hidden="true">
              <span className="ni-skel" />
              <span className="ni-skel" />
              <span className="ni-skel" />
            </div>
          ) : (
            <p className="ni-muted">No concept was written.</p>
          )}
          {job.visualCheck && <VisualCheckLine check={job.visualCheck} />}
          {(job.imageModel || job.costUsd !== null) && (
            <p className="ni-muted nst-cost">
              {job.imageModel || "GPT Image"}
              {job.costUsd !== null ? ` · ${usd(job.costUsd, 3)}` : ""}
            </p>
          )}
        </div>
        {(job.photoUrl || job.finalUrl || job.active) && (
          <div className="nst-photos">
            <PhotoSlot
              url={job.photoUrl}
              label="GPT photo"
              waiting={job.active}
            />
            <PhotoSlot
              url={job.finalUrl}
              label="Post with logo"
              waiting={job.active}
            />
          </div>
        )}
      </div>

      <div className="nst-job-actions">
        {job.socialPostId && (
          <button
            type="button"
            className="nui-pill-btn is-primary"
            onClick={onOpenPosts}
          >
            <Camera aria-hidden="true" /> Review
          </button>
        )}
        <button type="button" className="nui-pill-btn" onClick={onDetails}>
          <FileText aria-hidden="true" /> Details
        </button>
        {canManage && job.actions.retry && (
          <button
            type="button"
            className="nui-pill-btn"
            onClick={onRetry}
            disabled={busy}
          >
            <RotateCcw aria-hidden="true" />
            {job.status === "skipped" ? "Resume" : "Retry"}
          </button>
        )}
        {canManage && job.actions.runNow && (
          <button
            type="button"
            className="nui-pill-btn"
            onClick={onRunNow}
            disabled={busy}
          >
            <Play aria-hidden="true" /> Run now
          </button>
        )}
        {canManage && job.actions.sameConcept && (
          <button
            type="button"
            className="nui-pill-btn"
            onClick={() => onRequeue("same_concept")}
            disabled={busy}
          >
            <Repeat aria-hidden="true" /> New photo, same concept
          </button>
        )}
        {canManage && job.actions.requeue && (
          <button
            type="button"
            className="nui-pill-btn"
            onClick={() => onRequeue("new_concept")}
            disabled={busy}
          >
            <Sparkles aria-hidden="true" /> New concept
          </button>
        )}
        {canManage && job.actions.cancel && (
          <button
            type="button"
            className="ni-row-action"
            onClick={onCancel}
            disabled={busy}
          >
            <XCircle aria-hidden="true" /> Cancel
          </button>
        )}
        {busy && (
          <span className="ni-muted nst-busy" role="status">
            <Loader2 aria-hidden="true" className="ni-spin" /> Starting…
          </span>
        )}
      </div>
    </motion.li>
  );
}

/**
 * Social → Image studio in the new UI: the classic studio (same status,
 * budget, New post form, confirm, queue actions, campaign board and job
 * drawer) with each queued post's six steps as a pipeline, photos that
 * settle in as they arrive and new posts sliding into the top of the queue.
 */
export default function ImageStudioScreen() {
  const s = useImageStudio();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const { status, budget, estimate, list } = s;

  // From a notification: show that picture's card.
  const [jobParam, clearJob] = useDeepLinkParam("job");
  useEffect(() => {
    if (!jobParam || !list) return undefined;
    const frame = window.requestAnimationFrame(() => {
      const selector = `.nst-job[data-job-key="${CSS.escape(jobParam)}"]`;
      const card = document.querySelector<HTMLElement>(selector);
      const flight = takeFlight();
      clearJob();
      if (!card) return;
      if (!flight || reduceMotion) {
        spotlight(card, Boolean(reduceMotion));
        return;
      }
      // The toast's picture flies into this card, then the card rings.
      card.scrollIntoView({ block: "center" });
      void fly(flight, () => {
        const fresh = document.querySelector<HTMLElement>(selector);
        return fresh ? landingFor(fresh, flight.src) : null;
      }).then(() => {
        const fresh = document.querySelector<HTMLElement>(selector);
        if (fresh) spotlight(fresh, true);
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [jobParam, list, clearJob, reduceMotion]);

  const stats = [
    {
      label: "GPT Image",
      value: status ? (status.ready ? "Ready" : "Not ready") : "—",
      tone: status ? (status.ready ? "is-good" : "is-warn") : "",
      foot: status ? status.modelLabel || status.model : "Checking…",
    },
    {
      label: "Cost per picture",
      value: estimate === null ? "—" : usd(estimate, 3),
      tone: "",
      foot: "Estimate from the server",
    },
    {
      label: "Budget left",
      value: budget ? usd(budget.remainingUsd) : "—",
      tone: "",
      foot: budget ? `of ${usd(budget.capUsd)}` : "",
    },
    {
      label: "Pictures today",
      value: budget ? `${budget.usedToday} / ${budget.dailyLimit}` : "—",
      tone: s.outOfToday ? "is-warn" : "",
      foot: s.outOfToday ? "Today's limit is used up" : "Daily limit",
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <section className="ni nsoc" aria-labelledby="nst-title">
        <header className="ni-head">
          <div className="ni-head-text">
            <h1 id="nst-title" className="ni-title">
              Image studio
            </h1>
            <p className="ni-lede">
              Give a topic or a blog: Claude writes the concept, GPT Image makes
              the photo from the same scene, the real Aquakart logo goes on top,
              and the post waits in Social posts for approval.
            </p>
          </div>
          <div className="ni-head-actions">
            <button
              type="button"
              className="nui-pill-btn"
              onClick={() => navigate("/app/social/posts")}
            >
              <Camera aria-hidden="true" /> Social posts
            </button>
            <button
              type="button"
              className="ni-icon-btn"
              onClick={() => void s.load()}
              disabled={s.state === "loading"}
              aria-label="Refresh the queue"
              title="Refresh the queue"
            >
              <RefreshCw
                aria-hidden="true"
                className={s.state === "loading" ? "ni-spin" : undefined}
              />
            </button>
          </div>
        </header>

        <ul className="ni-stats is-4" aria-label="Image generation">
          {stats.map((stat) => (
            <li key={stat.label} className="ni-stat">
              <p className="ni-stat-label">{stat.label}</p>
              <p className={`ni-stat-value ${stat.tone}`}>{stat.value}</p>
              {stat.foot && <p className="ni-stat-foot">{stat.foot}</p>}
            </li>
          ))}
        </ul>

        {s.notReady && status && status.problems.length > 0 && (
          <div className="nst-notready" role="alert">
            <AlertTriangle aria-hidden="true" />
            <div>
              <ul>
                {status.problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
              <button
                type="button"
                className="nui-pill-btn"
                onClick={() => navigate("/app/social/settings")}
              >
                <Settings2 aria-hidden="true" /> Open settings
              </button>
            </div>
          </div>
        )}

        {s.manage && (
          <section className="nst-compose" aria-labelledby="nst-compose-title">
            <div className="nst-compose-head">
              <h2 id="nst-compose-title" className="nst-h2">
                <Sparkles aria-hidden="true" /> New post
              </h2>
              <LayoutGroup id="nst-source">
                <div
                  className="nsoc-seg"
                  role="group"
                  aria-label="What the post is about"
                >
                  {(
                    [
                      { id: "topic", label: "A topic", icon: Type },
                      { id: "blog", label: "From a blog", icon: BookOpen },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={s.source === id}
                      onClick={() => {
                        s.setSource(id);
                        if (id === "blog") void s.loadBlogs();
                      }}
                    >
                      {s.source === id && (
                        <motion.span
                          layoutId="nst-source-glider"
                          className="nsoc-seg-glider"
                          transition={reduceMotion ? { duration: 0 } : glide}
                        />
                      )}
                      <span className="nsoc-seg-text">
                        <Icon aria-hidden="true" /> {label}
                      </span>
                    </button>
                  ))}
                </div>
              </LayoutGroup>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={s.source}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease }}
              >
                {s.source === "topic" ? (
                  <LiquidInput
                    label="Topic"
                    placeholder="e.g. Hard water stains on taps and how a softener helps"
                    value={s.form.topic}
                    maxLength={MAX_TOPIC}
                    onChange={(event) =>
                      s.setForm((f) => ({ ...f, topic: event.target.value }))
                    }
                    aria-invalid={Boolean(s.fieldErrors.topic)}
                  />
                ) : (
                  <>
                    <LiquidCombobox
                      label="Blog"
                      placeholder={
                        s.blogs ? "Type to search blogs" : "Loading blogs…"
                      }
                      value={s.blogText}
                      onValueChange={(text) => {
                        s.setBlogText(text);
                        if (s.form.blogId)
                          s.setForm((f) => ({ ...f, blogId: "" }));
                      }}
                      options={s.blogOptions}
                      selectedValue={s.form.blogId}
                      onPick={(option) => {
                        s.setBlogText(option.label);
                        s.setForm((f) => ({ ...f, blogId: option.value }));
                      }}
                      emptyText={s.blogs ? "No blog matches" : "Loading blogs…"}
                      invalid={Boolean(s.fieldErrors.topic)}
                    />
                    {s.blogsError && (
                      <p className="nst-field-error">{s.blogsError}</p>
                    )}
                  </>
                )}
              </motion.div>
            </AnimatePresence>
            {s.fieldErrors.topic && (
              <p className="nst-field-error" role="alert">
                {s.source === "blog" && !s.form.blogId
                  ? "Pick a blog from the list"
                  : s.fieldErrors.topic}
              </p>
            )}

            <LiquidTextarea
              label="Note for Claude (optional)"
              placeholder="e.g. a family in the kitchen, morning light, show a wall-mounted RO purifier"
              wrapperClassName="nst-note"
              rows={2}
              maxLength={MAX_NOTE}
              value={s.form.note}
              onChange={(event) =>
                s.setForm((f) => ({ ...f, note: event.target.value }))
              }
            />
            {s.fieldErrors.note && (
              <p className="nst-field-error" role="alert">
                {s.fieldErrors.note}
              </p>
            )}

            <div className="nst-compose-foot">
              <button
                type="button"
                className="nui-pill-btn is-primary"
                onClick={s.startGenerate}
                disabled={s.sending || s.notReady || s.outOfToday}
              >
                {s.sending ? (
                  <Loader2 aria-hidden="true" className="ni-spin" />
                ) : (
                  <Wand2 aria-hidden="true" />
                )}
                {s.sending ? "Queueing…" : "Generate"}
              </button>
              <span className="ni-muted">
                {s.outOfToday
                  ? "Today's picture limit is used up."
                  : "Square 1000×1000 post. Nothing is published until someone approves it in Social posts."}
              </span>
            </div>
          </section>
        )}

        <CampaignBoard
          openPostId={s.reviewId}
          onOpenHandled={s.reviewHandled}
        />

        <div className="nst-queue-head">
          <h2 className="nst-h2">Queue</h2>
          {list && (
            <span className="ni-muted" aria-live="polite">
              {list.jobs.filter((job) => job.active).length} working ·{" "}
              {list.jobs.length} in the list
            </span>
          )}
        </div>

        {s.state === "error" && s.error && (
          <div className="ncat-error nsoc-error" role="alert">
            <span>{s.error}</span>
            <button
              type="button"
              className="nui-pill-btn"
              onClick={() => void s.load()}
            >
              Retry
            </button>
          </div>
        )}

        {!list && s.state === "loading" ? (
          <ul
            className="nst-queue"
            aria-busy="true"
            aria-label="Loading the queue"
          >
            {[0, 1].map((i) => (
              <li key={i} className="nst-job is-skeleton" />
            ))}
          </ul>
        ) : list && list.jobs.length === 0 ? (
          <div className="nsoc-empty">
            <Wand2 aria-hidden="true" />
            <p>
              Nothing generated yet. Give a topic above to make the first post.
            </p>
          </div>
        ) : (
          <ul className="nst-queue" aria-label="Queue">
            <AnimatePresence mode="popLayout">
              {list?.jobs.map((job, index) => (
                <StudioJobCard
                  key={job.id}
                  job={job}
                  index={index}
                  canManage={s.manage}
                  busy={s.busy === job.key}
                  onRetry={() => void s.action(job, "retry")}
                  onRunNow={() => void s.action(job, "run-now")}
                  onCancel={() => s.setPending({ type: "cancel", job })}
                  onRequeue={(mode) =>
                    s.setPending({ type: "requeue", job, mode })
                  }
                  onDetails={() => s.setDetailKey(job.key)}
                  onOpenPosts={() =>
                    job.socialPostId && s.setReviewId(job.socialPostId)
                  }
                />
              ))}
            </AnimatePresence>
          </ul>
        )}

        <ContentJobDrawer
          jobKey={s.detailKey}
          timeZone={TIME_ZONE}
          onClose={() => s.setDetailKey(null)}
        />
        <JobConfirmDialog
          open={s.pending !== null}
          title={
            s.pending?.type === "cancel"
              ? "Cancel this post?"
              : s.pending?.type === "requeue"
                ? s.pending.mode === "same_concept"
                  ? "New photo, same concept?"
                  : "New concept and photo?"
                : "Generate this post?"
          }
          message={s.confirmText()}
          confirmLabel={
            s.pending?.type === "cancel"
              ? "Cancel post"
              : s.pending?.type === "requeue"
                ? "Requeue"
                : "Generate"
          }
          tone={s.pending?.type === "cancel" ? "danger" : "warning"}
          onConfirm={s.confirmPending}
          onCancel={() => s.setPending(null)}
        />
      </section>
    </MotionConfig>
  );
}
