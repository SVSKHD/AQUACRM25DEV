import { ChevronDown, Search } from "lucide-react";
import {
  HISTORY_PLATFORMS,
  HISTORY_SOURCES,
  PERIODS,
  PLATFORM_NAMES,
  SOURCE_NAMES,
  type HistoryFilters,
} from "../../../utils/publishingHistory";
import type { PublishingHistoryScreenState } from "../../../components/tabs/usePublishingHistoryScreen";

function Pick({
  label,
  value,
  all,
  options,
  className = "",
  onChange,
}: {
  label: string;
  value: string;
  all?: string;
  options: { value: string; label: string }[];
  className?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label
      className={`ni-filter nhis-select ${className}${all && value ? " is-active" : ""}`}
    >
      <span className="ni-filter-label">{label}:</span>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {all && <option value="">{all}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" />
    </label>
  );
}

// Every control is always there and keeps its width, so choosing a filter
// never moves the page.
export default function HistoryFilterBar({
  s,
}: {
  s: PublishingHistoryScreenState;
}) {
  const { filters, change } = s;
  const topics = (s.data?.topics || []).map((row) => ({
    value: row.topic,
    label: `${row.topic} (${row.count})`,
  }));
  // The chosen topic stays in the list when other filters leave none of it.
  if (filters.topic && !topics.some((row) => row.value === filters.topic))
    topics.unshift({ value: filters.topic, label: filters.topic });
  return (
    <div
      className="ni-filterbar nhis-filterbar"
      role="group"
      aria-label="Filter the history"
    >
      <label className="ni-search">
        <Search aria-hidden="true" />
        <input
          type="search"
          aria-label="Search titles, texts, tags and links"
          placeholder="Title, text, tag or link"
          value={filters.q}
          onChange={(event) => change({ q: event.target.value })}
        />
      </label>
      <Pick
        label="Dates"
        className="is-period"
        value={filters.period}
        options={PERIODS.map((p) => ({ value: p.id, label: p.label }))}
        onChange={(period) => change({ period })}
      />
      <label className="ni-filter nhis-date">
        <span className="ni-filter-label">From</span>
        <input
          type="date"
          aria-label="From date"
          value={filters.from}
          onChange={(event) => change({ from: event.target.value })}
        />
      </label>
      <label className="ni-filter nhis-date">
        <span className="ni-filter-label">To</span>
        <input
          type="date"
          aria-label="To date"
          value={filters.to}
          onChange={(event) => change({ to: event.target.value })}
        />
      </label>
      <Pick
        label="Platform"
        value={filters.platform}
        all="All"
        options={HISTORY_PLATFORMS.map((p) => ({
          value: p,
          label: PLATFORM_NAMES[p],
        }))}
        onChange={(platform) =>
          change({ platform: platform as HistoryFilters["platform"] })
        }
      />
      <Pick
        label="Source"
        className="is-source"
        value={filters.source}
        all="All"
        options={HISTORY_SOURCES.map((p) => ({
          value: p,
          label: SOURCE_NAMES[p],
        }))}
        onChange={(source) =>
          change({ source: source as HistoryFilters["source"] })
        }
      />
      <Pick
        label="Topic"
        className="is-topic"
        value={filters.topic}
        all="All"
        options={topics}
        onChange={(topic) => change({ topic })}
      />
    </div>
  );
}
