import { useState } from "react";
import { ExternalLink, Film, Image as ImageIcon } from "lucide-react";
import {
  HISTORY_PLATFORMS,
  PLATFORM_NAMES,
  STATUS_NAMES,
  STATUS_TONES,
  chipClass,
  dateTimeText,
  languageName,
  resultLabel,
  sourceLabel,
  type HistoryRecord,
} from "../../../utils/publishingHistory";

// The picture, or an icon once the stored copy is gone.
function Thumbnail({ record }: { record: HistoryRecord }) {
  const [broken, setBroken] = useState(false);
  const url = record.media.thumbnailUrl;
  const Icon = record.format === "reel" ? Film : ImageIcon;
  return (
    <span className="nhis-thumb" aria-hidden="true">
      {url && !broken ? (
        <img src={url} alt="" loading="lazy" onError={() => setBroken(true)} />
      ) : (
        <Icon />
      )}
    </span>
  );
}

function Row({
  record,
  timeZone,
  onOpen,
}: {
  record: HistoryRecord;
  timeZone: string;
  onOpen: () => void;
}) {
  const meta = [
    record.format === "reel" ? "Reel" : "Picture",
    record.topic,
    languageName(record.language),
  ].filter(Boolean);
  return (
    <li className="nhis-row">
      <button
        type="button"
        className="nhis-main"
        aria-label={`Details of ${record.title}`}
        onClick={onOpen}
      >
        <Thumbnail record={record} />
        <span className="nhis-text">
          <strong className="nhis-title">{record.title}</strong>
          <span className="nhis-meta">{meta.join(" · ")}</span>
          <span className="nhis-meta">
            {dateTimeText(record.date, timeZone)} · {sourceLabel(record.source)}
          </span>
        </span>
        <span
          className={`${chipClass(STATUS_TONES[record.status])} nhis-status`}
        >
          {STATUS_NAMES[record.status]}
        </span>
      </button>
      <ul className="nhis-platforms" aria-label="Platforms">
        {HISTORY_PLATFORMS.map((platform) => {
          const result = record.platforms.find((r) => r.platform === platform);
          const state = result ? resultLabel(result) : null;
          return (
            <li key={platform} className={result ? undefined : "is-none"}>
              <span className="nhis-platform">{PLATFORM_NAMES[platform]}</span>
              {state ? (
                <span className={chipClass(state.tone)}>{state.label}</span>
              ) : (
                <span className="ni-muted nhis-none">Not used</span>
              )}
              {result?.url && (
                <a
                  href={result.url}
                  target="_blank"
                  rel="noreferrer"
                  className="nhis-open"
                  aria-label={`Open ${record.title} on ${PLATFORM_NAMES[platform]}`}
                  title={`Open on ${PLATFORM_NAMES[platform]}`}
                >
                  <ExternalLink aria-hidden="true" />
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </li>
  );
}

export default function HistoryList({
  items,
  timeZone,
  onOpen,
}: {
  items: HistoryRecord[];
  timeZone: string;
  onOpen: (record: HistoryRecord) => void;
}) {
  return (
    <ul className="nhis-card nhis-list" aria-label="Published content">
      {items.map((record) => (
        <Row
          key={record.id}
          record={record}
          timeZone={timeZone}
          onOpen={() => onOpen(record)}
        />
      ))}
    </ul>
  );
}
