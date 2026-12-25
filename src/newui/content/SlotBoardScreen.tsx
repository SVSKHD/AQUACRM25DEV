import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  ImagePlus,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  XCircle,
} from "lucide-react";
import { SlotBoardDialogs } from "../../components/tabs/SlotBoardDialogs";
import { useSlotBoardScreen } from "../../components/tabs/useSlotBoardScreen";
import {
  jobLineState,
  useHealthRun,
} from "../../components/modular/content/contentHealth";
import type { JobActionName } from "../../services/contentAutomationService";
import {
  STEP_LABELS,
  describeJob,
  formatDateTime,
  formatTime,
  isDue,
  jobActions,
  jobStatusLabel,
  statusTone,
  type BoardJob,
  type SlotBoard,
  type StatusTone,
} from "../../utils/contentBoard";
import { focusLabelFor } from "../../utils/topicMix";
import "../billing/invoicesScreen.css";
import "../sales/salesScreens.css";
import "./contentScreens.css";

import { inr } from "../../utils/intlCache";

const CHIP: Record<StatusTone, string> = {
  neutral: "",
  working: " is-info",
  done: " is-good",
  warning: " is-warn",
  error: " is-bad",
};

function ToneIcon({ tone }: { tone: StatusTone }) {
  if (tone === "done") return <CheckCircle2 aria-hidden="true" />;
  if (tone === "error") return <XCircle aria-hidden="true" />;
  if (tone === "warning") return <AlertTriangle aria-hidden="true" />;
  if (tone === "working")
    return <Loader2 aria-hidden="true" className="ni-spin" />;
  return <Clock aria-hidden="true" />;
}

/** Same step rules as the classic StepBar. */
function Steps({ job }: { job: BoardJob }) {
  const failed = job.status.startsWith("failed:") || job.status === "missed";
  const working = job.active && isDue(job);
  return (
    <ol className="nslot-steps" aria-label="Pipeline steps">
      {STEP_LABELS.map((label, index) => {
        const done = index <= job.progress;
        const current = index === job.progress + 1 && working;
        const broken = failed && index === job.progress + 1;
        const state = broken
          ? "is-bad"
          : done
            ? "is-done"
            : current
              ? "is-current"
              : "";
        return (
          <li key={label} className={state}>
            <span aria-hidden="true" />
            {label}
            <span className="sr-only">
              {broken
                ? " (failed)"
                : done
                  ? " (done)"
                  : current
                    ? " (in progress)"
                    : ""}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const jobTitle = (job: BoardJob) =>
  job.kind === "buffer"
    ? `Spare post ${job.key}`
    : job.kind === "banner"
      ? "Banner"
      : job.kind === "social"
        ? job.festival
          ? `Festival greeting · ${job.festival} (${job.date || ""})`
          : `Instagram · ${(job.slot || "").replace(/^ig-/, "")}`
        : job.slot || "";

function JobCard({
  job,
  timeZone,
  canManage,
  busy,
  onAction,
  onDetails,
  focusLabel,
}: {
  job: BoardJob;
  timeZone: string;
  canManage: boolean;
  busy: JobActionName | null;
  onAction: (job: BoardJob, action: JobActionName) => void;
  onDetails: (job: BoardJob) => void;
  focusLabel: string | null;
}) {
  const navigate = useNavigate();
  const [showHistory, setShowHistory] = useState(false);
  const tone = statusTone(job);
  const can = jobActions(job);
  const failed = job.status.startsWith("failed:") || job.status === "missed";
  const image = job.bannerUrl || job.rawImageUrl;
  const name = jobTitle(job);
  return (
    <article
      className={`nslot-card${failed ? " is-failed" : ""}`}
      aria-label={name}
    >
      <header className="nslot-card-head">
        <div>
          <h3 className="nslot-card-title">{name}</h3>
          {job.kind === "slot" && (
            <p className="ni-muted nslot-time">
              Starts {formatTime(job.prepareAt, timeZone)} · draft by{" "}
              {formatTime(job.draftBy, timeZone)}
            </p>
          )}
          {focusLabel && (
            <p className="nslot-focus">
              {job.focus ? "Focus" : "Planned focus"}: {focusLabel}
            </p>
          )}
        </div>
        <span className={`ni-chip nslot-status${CHIP[tone]}`}>
          <ToneIcon tone={tone} />
          {job.running ? "Working…" : jobStatusLabel(job)}
        </span>
      </header>

      <Steps job={job} />

      <p className="nslot-describe">{describeJob(job, timeZone)}</p>

      <div className={`nslot-body${image ? " has-image" : ""}`}>
        {image && (
          <a
            href={image}
            target="_blank"
            rel="noreferrer"
            className="nslot-image"
            title={job.bannerUrl ? "Open the banner" : "Open the illustration"}
          >
            <img
              src={image}
              alt={
                job.bannerUrl
                  ? "Banner for this post"
                  : "Illustration for this post"
              }
              loading="lazy"
            />
          </a>
        )}
        <div className="nslot-facts">
          {(job.title || job.topic) && (
            <>
              <p className="ni-muted nslot-label">
                {job.title ? "Title" : "Topic"}
              </p>
              <p className="nslot-value">{job.title || job.topic}</p>
            </>
          )}
          {job.wordCount !== null && (
            <p className="ni-muted nslot-meta">
              {inr(job.wordCount)} words
              {job.imageProvider ? ` · image: ${job.imageProvider}` : ""}
              {job.attempts > 0
                ? ` · attempt ${job.attempts} of ${job.maxAttempts}`
                : ""}
            </p>
          )}
          {job.lastError && !job.status.startsWith("failed:") && (
            <p className="nslot-warn">
              Last error ({job.lastError.stage}): {job.lastError.code}
            </p>
          )}
          {job.warnings.length > 0 && (
            <ul className="nslot-warnings">
              {job.warnings.slice(0, 3).map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="ni-row-actions nslot-actions">
        {job.kind === "social" && job.socialPostId && (
          <button
            type="button"
            className="ni-row-action"
            onClick={() => navigate("/app/social/posts")}
          >
            <Camera aria-hidden="true" /> Open in Social Posts
          </button>
        )}
        {job.kind !== "social" && job.blogId && job.adminUrl && (
          <button
            type="button"
            className="ni-row-action"
            onClick={() => window.open(job.adminUrl!, "_blank", "noreferrer")}
          >
            <ExternalLink aria-hidden="true" /> Open draft
          </button>
        )}
        {job.kind !== "social" && job.blogId && !job.adminUrl && (
          <span className="ni-muted nslot-meta">
            Draft saved in Content → Blogs{job.slug ? ` (${job.slug})` : ""}.
          </span>
        )}
        <button
          type="button"
          className="ni-row-action"
          onClick={() => onDetails(job)}
        >
          <FileText aria-hidden="true" /> Details
        </button>
        {canManage && can.retry && (
          <button
            type="button"
            className="ni-row-action is-primary"
            onClick={() => onAction(job, "retry")}
            disabled={busy !== null}
          >
            <RotateCcw aria-hidden="true" />
            {busy === "retry"
              ? "Starting…"
              : job.status === "skipped"
                ? "Resume"
                : "Retry"}
          </button>
        )}
        {canManage && can.runNow && (
          <button
            type="button"
            className="ni-row-action"
            onClick={() => onAction(job, "run-now")}
            disabled={busy !== null}
          >
            <Play aria-hidden="true" />
            {busy === "run-now" ? "Starting…" : "Run now"}
          </button>
        )}
        {canManage && can.skip && (
          <button
            type="button"
            className="ni-row-action"
            onClick={() => onAction(job, "skip")}
            disabled={busy !== null}
          >
            <SkipForward aria-hidden="true" />
            {busy === "skip" ? "Skipping…" : "Skip"}
          </button>
        )}
        {job.history.length > 0 && (
          <button
            type="button"
            className="ni-row-action"
            aria-expanded={showHistory}
            onClick={() => setShowHistory((value) => !value)}
          >
            {showHistory ? "Hide history" : "History"}
          </button>
        )}
      </div>

      {showHistory && (
        <ol className="nslot-history">
          {job.history.map((entry, index) => (
            <li key={`${entry.at}-${index}`}>
              <span className="ni-muted ni-mono">
                {formatDateTime(entry.at, timeZone)}
              </span>
              <span>
                {jobStatusLabel({ kind: job.kind, status: entry.status })}
                {entry.note ? ` — ${entry.note}` : ""}
              </span>
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}

/** Same content and actions as the classic ContentHealthPanel. */
function HealthCard({
  board,
  canManage,
  onChanged,
}: {
  board: SlotBoard;
  canManage: boolean;
  onChanged: () => void;
}) {
  const { running, run } = useHealthRun(onChanged);
  const { dispatcher, watchdogJob, watchdog } = board.health;
  const timeZone = board.timezone;
  const findings = watchdog?.findings || [];
  const storage = watchdog?.storage || null;
  const lines = [
    { label: "Blog job", every: "every 5 min", job: dispatcher },
    { label: "Watchdog", every: "every 10 min", job: watchdogJob },
  ];
  return (
    <section className="nslot-health" aria-labelledby="nslot-health-title">
      <header className="nslot-health-head">
        <h2 id="nslot-health-title">
          <ShieldCheck aria-hidden="true" /> Health and watchdog
        </h2>
        {canManage && board.enabled && (
          <div className="ni-head-actions">
            <button
              type="button"
              className="nui-pill-btn"
              onClick={() => void run("watchdog")}
              disabled={running !== null}
            >
              <Activity aria-hidden="true" />
              {running === "watchdog" ? "Starting…" : "Check now"}
            </button>
            <button
              type="button"
              className="nui-pill-btn"
              onClick={() => void run("dispatcher")}
              disabled={running !== null}
            >
              <Play aria-hidden="true" />
              {running === "dispatcher" ? "Starting…" : "Run blog job now"}
            </button>
          </div>
        )}
      </header>
      {!board.enabled ? (
        <p className="ni-muted">
          The blog job and the watchdog run only while automation is on.
        </p>
      ) : (
        <>
          <dl className="nslot-health-lines">
            {lines.map(({ label, every, job }) => {
              const { text, bad, error } = jobLineState(job, timeZone);
              return (
                <div key={label}>
                  <dt className="ni-muted">
                    {label} · {every}
                  </dt>
                  <dd className={bad ? "is-bad" : undefined}>
                    {text}
                    {error}
                  </dd>
                </div>
              );
            })}
          </dl>
          <p className="ni-muted nslot-meta">
            {watchdog?.checkedAt
              ? `Watchdog last checked ${formatDateTime(watchdog.checkedAt, timeZone)}. It looks for late or stuck slots, a missing key, a stopped blog job, Cloudinary space and server disk.`
              : "The watchdog hasn't checked yet. Its first check runs within 10 minutes of switching automation on (or press Check now)."}
          </p>
          {findings.length > 0 ? (
            <ul className="nslot-findings">
              {findings.map((finding) => (
                <li
                  key={finding.key}
                  className={
                    finding.level === "critical"
                      ? "is-bad"
                      : finding.level === "warning"
                        ? "is-warn"
                        : ""
                  }
                >
                  {finding.level === "info" ? (
                    <Clock aria-hidden="true" />
                  ) : (
                    <AlertTriangle aria-hidden="true" />
                  )}
                  <span>{finding.message}</span>
                </li>
              ))}
            </ul>
          ) : (
            watchdog?.checkedAt && (
              <p className="nslot-ok">
                <CheckCircle2 aria-hidden="true" /> No problems found.
              </p>
            )
          )}
          {storage &&
            (storage.cloudinaryPercent !== null ||
              storage.diskFreeBytes !== null) && (
              <div className="nslot-storage">
                {storage.cloudinaryPercent !== null && (
                  <label>
                    Cloudinary used: {Math.round(storage.cloudinaryPercent)}%
                    <progress
                      max={100}
                      value={Math.min(100, storage.cloudinaryPercent)}
                    />
                  </label>
                )}
                {storage.diskFreeBytes !== null && (
                  <span>
                    Server disk free:{" "}
                    {(storage.diskFreeBytes / 1024 ** 3).toFixed(1)} GB
                  </span>
                )}
              </div>
            )}
        </>
      )}
    </section>
  );
}

/**
 * Content → Blog automation (slot board) in the new UI. Loading, the
 * 30-second refresh, retry / run now / skip and the drawers come from
 * useSlotBoardScreen / SlotBoardDialogs (shared with the classic
 * ContentSlotBoard); the health actions from contentHealth.
 */
export default function SlotBoardScreen() {
  const navigate = useNavigate();
  const s = useSlotBoardScreen();
  const {
    date,
    setDate,
    board,
    state,
    error,
    setDetailKey,
    setBannersOpen,
    busy,
    load,
    onAction,
    timeZone,
    slotsWithoutJobs,
    manage,
  } = s;

  const card = (job: BoardJob) => (
    <JobCard
      key={job.id}
      job={job}
      timeZone={timeZone}
      canManage={manage}
      busy={busy?.key === job.key ? busy.action : null}
      onAction={onAction}
      onDetails={(item) => setDetailKey(item.key)}
      focusLabel={
        job.kind === "slot" || job.kind === "buffer"
          ? focusLabelFor(board?.topicMix ?? null, job)
          : null
      }
    />
  );

  const slotJobs = board?.jobs.filter((job) => job.kind === "slot") || [];
  const slotCount = board?.slots.length || 0 || slotJobs.length;
  const drafted = slotJobs.filter((job) => statusTone(job) === "done").length;
  const attention = (board?.jobs || []).filter((job) =>
    ["error", "warning"].includes(statusTone(job)),
  ).length;

  const section = (
    id: string,
    title: string,
    icon: React.ReactNode,
    text: string,
    jobs: BoardJob[],
    empty: string,
    action?: React.ReactNode,
  ) => (
    <section className="nslot-section" aria-labelledby={id}>
      <header className="nslot-section-head">
        <h2 id={id}>
          {icon}
          {title}
        </h2>
        {action}
      </header>
      <p className="ni-muted nslot-section-text">{text}</p>
      {jobs.length > 0 ? (
        <div className="nslot-grid">{jobs.map(card)}</div>
      ) : (
        <p className="nslot-empty">{empty}</p>
      )}
    </section>
  );

  return (
    <section className="ni" aria-labelledby="nslot-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nslot-title" className="ni-title">
            Blog automation
          </h1>
          <p className="ni-lede">
            Today&apos;s blog slots: what each one is doing, retries and errors,
            the banner, and the draft once it&apos;s saved. Updates every 30
            seconds. Drafts are never published automatically.
          </p>
        </div>
        <div className="ni-head-actions">
          <label className="ni-filter nslot-date">
            <span className="ni-filter-label">Day:</span>
            <input
              type="date"
              value={date || board?.date || ""}
              onChange={(event) => setDate(event.target.value)}
              aria-label="Day"
            />
          </label>
          <button
            type="button"
            className="nui-pill-btn"
            onClick={() => void load()}
            disabled={state === "loading"}
          >
            <RefreshCw
              aria-hidden="true"
              className={state === "loading" ? "ni-spin" : undefined}
            />
            {state === "loading" ? "Loading…" : "Refresh"}
          </button>
        </div>
      </header>

      {board && (
        <p className="nslot-summary" aria-live="polite">
          <span>
            <strong>{drafted}</strong> of {slotCount} slots drafted
          </span>
          <span className={attention ? "is-bad" : undefined}>
            <strong>{attention}</strong> need attention
          </span>
          <span>
            <strong>{board.buffer.ready}</strong> of {board.buffer.target} spare
            posts
          </span>
          {board.generatedAt && (
            <span className="ni-muted">
              Updated {formatTime(board.generatedAt, timeZone)}
            </span>
          )}
        </p>
      )}

      {state === "error" && error && (
        <p className="no-feedback is-bad" role="alert">
          <span>
            <strong>Couldn&apos;t load the slot board.</strong> {error}
          </span>
        </p>
      )}

      {board && !board.enabled && (
        <div className="nslot-off" role="status">
          <AlertTriangle aria-hidden="true" />
          <p>
            Automation is off. Turn it on in Automation settings (tick
            “Automation on”, then Save settings) to start making drafts.
          </p>
          <button
            type="button"
            className="nui-pill-btn"
            onClick={() => navigate("/app/content/automation-settings")}
          >
            Open settings
          </button>
        </div>
      )}

      {board && (
        <>
          <HealthCard
            board={board}
            canManage={manage}
            onChanged={() => void load(true)}
          />

          <section className="nslot-section" aria-labelledby="nslot-slots">
            <header className="nslot-section-head">
              <h2 id="nslot-slots">Slots</h2>
            </header>
            {board.topicMix && (
              <p className="ni-muted nslot-section-text">
                <strong>Topic mix:</strong>{" "}
                {board.topicMix.groups
                  .map((g, _i, all) => {
                    const total = all.reduce((sum, x) => sum + x.weight, 0);
                    return `${g.label} ${total ? Math.round((g.weight / total) * 100) : 0} %`;
                  })
                  .join(" · ")}
                . Change it in Automation settings → Topic mix.
              </p>
            )}
            <div className="nslot-grid">
              {board.jobs.map(card)}
              {slotsWithoutJobs.map((slot) => (
                <article key={slot.name} className="nslot-card">
                  <h3 className="nslot-card-title">{slot.name}</h3>
                  <p className="ni-muted">
                    {slot.prepareAt}–{slot.draftBy}. Not planned for this day
                    {board.enabled
                      ? " (the time may already have passed)."
                      : "."}
                  </p>
                </article>
              ))}
            </div>
          </section>

          {section(
            "nslot-instagram",
            "Instagram posts",
            <Camera aria-hidden="true" />,
            "After each blog draft, a 1000×1000 Instagram post is made (a Gemini photo or the blog illustration, with a Claude caption), plus a greeting post a few days before each festival. They wait in Social Posts until someone approves and publishes them (Automation settings → Instagram and Festival greetings).",
            board.social.jobs,
            "No Instagram posts for this day yet.",
            <button
              type="button"
              className="nui-pill-btn"
              onClick={() => navigate("/app/social/posts")}
            >
              <Camera aria-hidden="true" /> Open Social Posts
            </button>,
          )}

          {section(
            "nslot-banners",
            "Images for existing blogs",
            <ImagePlus aria-hidden="true" />,
            "Drafts and published blogs without an image can get a Claude banner here (published ones only after you confirm they are live). Only the title image is added; the article isn't changed.",
            board.banners.jobs,
            "No banner jobs today.",
            manage ? (
              <button
                type="button"
                className="nui-pill-btn is-primary"
                onClick={() => setBannersOpen(true)}
              >
                <ImagePlus aria-hidden="true" /> Add images to blogs
              </button>
            ) : undefined,
          )}

          {section(
            "nslot-spare",
            "Spare posts",
            null,
            `${board.buffer.ready} of ${board.buffer.target} ready. Spare posts are made each night at 01:00; one is drafted when a slot fails or misses its deadline.`,
            board.buffer.jobs,
            "No spare posts yet.",
          )}
        </>
      )}

      <SlotBoardDialogs s={s} />
    </section>
  );
}
