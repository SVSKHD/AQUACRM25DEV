import { useState } from "react";
import {
  bucketLabel,
  bucketTick,
  type HistoryGroup,
  type PublishingHistory,
} from "../../../utils/publishingHistory";
import { inr } from "../../../utils/intlCache";

const GROUPS: { id: HistoryGroup; label: string }[] = [
  { id: "day", label: "Daily" },
  { id: "week", label: "Weekly" },
  { id: "month", label: "Monthly" },
];

const niceMax = (value: number) => {
  if (value <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(value));
  const nice = [1, 2, 4, 5, 10].find((n) => n * step >= value) || 10;
  return Math.ceil((nice * step) / 2) * 2;
};

/*
 * Publications for each day, week or month, with the unique content in front
 * (content is never more than publications, so both share one baseline).
 * The numbers are also in a table for screen readers.
 */
export default function HistoryChart({
  series,
  groupBy,
  onGroupBy,
}: {
  series: PublishingHistory["series"] | null;
  groupBy: HistoryGroup;
  onGroupBy: (group: HistoryGroup) => void;
}) {
  const [active, setActive] = useState<number | null>(null);
  const buckets = series?.buckets || [];
  // Labels follow the data shown, not the button just pressed.
  const group = series?.groupBy || groupBy;
  const max = niceMax(Math.max(0, ...buckets.map((b) => b.publications)));
  const every = Math.max(1, Math.ceil(buckets.length / 6));
  const shown = active !== null ? buckets[active] : undefined;
  const range = buckets.length
    ? `${bucketLabel(buckets[0].start, group)} to ${bucketLabel(buckets[buckets.length - 1].start, group)}`
    : "";
  return (
    <section className="nhis-card nhis-chart" aria-labelledby="nhis-chart-h">
      <header className="nhis-chart-head">
        <div className="nhis-chart-title">
          <h2 id="nhis-chart-h">Publications over time</h2>
          <p className="ni-muted">{range || "\u00a0"}</p>
        </div>
        <ul className="nhis-legend" aria-hidden="true">
          <li>
            <span className="nhis-key is-publications" /> Publications
          </li>
          <li>
            <span className="nhis-key is-content" /> Unique content
          </li>
        </ul>
        <div
          className="nui-segmented nhis-group"
          role="group"
          aria-label="Count by"
        >
          {GROUPS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={groupBy === item.id}
              onClick={() => {
                setActive(null);
                onGroupBy(item.id);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>
      <div
        className="nhis-plot"
        aria-hidden="true"
        onPointerLeave={() => setActive(null)}
      >
        <span className="nhis-axis is-max">{inr(max)}</span>
        <span className="nhis-axis is-mid">{inr(max / 2)}</span>
        <span className="nhis-axis is-zero">0</span>
        <div className="nhis-bars">
          {buckets.map((bucket, index) => (
            <div
              key={bucket.start}
              className={`nhis-slot${active === index ? " is-active" : ""}`}
              onPointerEnter={() => setActive(index)}
              onPointerDown={() => setActive(index)}
            >
              <span
                className="nhis-bar is-publications"
                style={{ height: `${(bucket.publications / max) * 100}%` }}
              />
              <span
                className="nhis-bar is-content"
                style={{ height: `${(bucket.content / max) * 100}%` }}
              />
              {index % every === 0 && (
                <span className="nhis-tick">
                  {bucketTick(bucket.start, group)}
                </span>
              )}
            </div>
          ))}
          {shown && active !== null && (
            <div
              className="nhis-tip"
              style={{
                left: `clamp(84px, ${((active + 0.5) / buckets.length) * 100}%, calc(100% - 84px))`,
              }}
            >
              <strong>{bucketLabel(shown.start, group)}</strong>
              <span>
                <b>{inr(shown.publications)}</b> publications
              </span>
              <span>
                <b>{inr(shown.content)}</b> unique content
              </span>
            </div>
          )}
        </div>
      </div>
      <table className="ni-sr">
        <caption>Publications and unique content over time</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            <th scope="col">Publications</th>
            <th scope="col">Unique content</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map((bucket) => (
            <tr key={bucket.start}>
              <th scope="row">{bucketLabel(bucket.start, group)}</th>
              <td>{bucket.publications}</td>
              <td>{bucket.content}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
