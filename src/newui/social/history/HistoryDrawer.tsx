import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import SidebarDialog from "../../../components/ui/SidebarDialog";
import {
  PLATFORM_NAMES,
  STATUS_NAMES,
  STATUS_TONES,
  brandingLabel,
  chipClass,
  dateTimeText,
  languageName,
  releaseLabel,
  resultLabel,
  sourceLabel,
  type HistoryRecord,
  type PlatformResult,
} from "../../../utils/publishingHistory";

const SKIPPED: Record<string, string> = {
  not_selected: "It wasn't chosen for this post.",
  post_tick_off: "It was switched off for this post.",
  not_a_video: "Only videos go there.",
  skipped_by_staff: "Staff skipped it.",
};

function Preview({
  record,
  timeZone,
}: {
  record: HistoryRecord;
  timeZone: string;
}) {
  const [broken, setBroken] = useState(false);
  const { media } = record;
  if (media.kind === "video" && media.previewUrl && !broken)
    return (
      <video
        className="nhis-preview"
        src={media.previewUrl}
        poster={media.thumbnailUrl || undefined}
        controls
        playsInline
        preload="none"
        aria-label={`Video of ${record.title}`}
        onError={() => setBroken(true)}
      />
    );
  const removedOn = dateTimeText(media.removedAt, timeZone);
  const note = media.removed
    ? `The stored ${media.kind === "video" ? "video" : "picture"} was removed after publishing${removedOn ? ` on ${removedOn}` : ""}. This record and the live links stay.`
    : media.kind === "video" || !media.thumbnailUrl
      ? "No stored copy to preview."
      : null;
  return (
    <>
      {media.thumbnailUrl && (
        <img
          className="nhis-preview"
          src={media.thumbnailUrl}
          alt={record.title}
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
      )}
      {note && <p className="nhis-note">{note}</p>}
    </>
  );
}

function Facts({ rows }: { rows: [string, string | null | undefined][] }) {
  return (
    <dl className="nhis-facts">
      {rows.map(([label, value]) =>
        value ? (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}

function PlatformSection({
  result,
  timeZone,
}: {
  result: PlatformResult;
  timeZone: string;
}) {
  const name = PLATFORM_NAMES[result.platform];
  const state = resultLabel(result);
  const live = result.status === "published";
  return (
    <section className="nhis-section" aria-label={name}>
      <header>
        <h3>{name}</h3>
        <span className={chipClass(state.tone)}>{state.label}</span>
        {result.url && (
          <a
            className="ni-text-btn"
            href={result.url}
            target="_blank"
            rel="noreferrer"
          >
            Open on {name} <ExternalLink aria-hidden="true" />
          </a>
        )}
      </header>
      {result.status === "uncertain" && (
        <p className="nhis-problem is-warn">
          {name} may already have it. It is being checked; don't post it again.
        </p>
      )}
      {result.error && (
        <p
          className={`nhis-problem${result.status === "failed" ? "" : " is-warn"}`}
        >
          {result.error.message || "The last try didn't work."}{" "}
          <span className="nhis-code">{result.error.code}</span>
        </p>
      )}
      {result.status === "skipped" && (
        <p className="nhis-note">
          {SKIPPED[result.skippedReason || ""] || "Not sent there."}
        </p>
      )}
      <Facts
        rows={[
          ["Published", dateTimeText(result.publishedAt, timeZone)],
          ["Next try", live ? null : dateTimeText(result.plannedAt, timeZone)],
          [
            "Last try",
            live ? null : dateTimeText(result.attemptedAt, timeZone),
          ],
          [
            "Title",
            result.title ||
              (result.platform === "youtube" ? null : `${name} has no title`),
          ],
          ["Description", result.description || "None"],
          ["Hashtags", result.hashtags.join(" ") || "None"],
          ["Tags", result.tags.join(", ")],
          ["Language", languageName(result.language)],
          ["Visibility", result.privacy],
          ["Live URL", result.url],
        ]}
      />
    </section>
  );
}

/** One original and what happened to it on every platform. Read-only. */
export default function HistoryDrawer({
  record,
  timeZone,
  onClose,
}: {
  record: HistoryRecord | null;
  timeZone: string;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  return (
    <SidebarDialog
      open={Boolean(record)}
      onClose={onClose}
      title={record?.title || ""}
      description={
        record ? (
          <span className="nhis-sub">
            <span className={chipClass(STATUS_TONES[record.status])}>
              {STATUS_NAMES[record.status]}
            </span>
            {record.publications === 1
              ? "1 publication"
              : `${record.publications} publications`}
          </span>
        ) : undefined
      }
      widthStorageKey="aquacrm:publishing-history-width"
      footer={
        record?.postId ? (
          <button
            type="button"
            className="nhis-foot-btn"
            onClick={() => navigate(`/app/social/posts?post=${record.postId}`)}
          >
            Open in Social posts
          </button>
        ) : undefined
      }
    >
      {record && (
        <div className="nhis-drawer" key={record.id}>
          <Preview record={record} timeZone={timeZone} />
          <Facts
            rows={[
              ["Source", sourceLabel(record.source)],
              [
                "MCP client",
                record.source.kind === "claude_mcp"
                  ? record.source.client
                  : null,
              ],
              ["Released", releaseLabel(record)],
              ["Topic", record.topic || "Not recorded"],
              ["Language", languageName(record.language) || "Not recorded"],
              ["Created", dateTimeText(record.createdAt, timeZone)],
              ["Branding", brandingLabel(record.branding)],
              [
                "Story",
                record.storyState === "verified"
                  ? "Also posted as an Instagram Story (not counted)"
                  : null,
              ],
            ]}
          />
          {record.platforms.map((result) => (
            <PlatformSection
              key={result.platform}
              result={result}
              timeZone={timeZone}
            />
          ))}
        </div>
      )}
    </SidebarDialog>
  );
}
