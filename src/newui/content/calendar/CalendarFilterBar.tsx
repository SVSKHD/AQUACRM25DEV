import { useState } from "react";
import { ChevronDown, Filter, Search, X } from "lucide-react";
import {
  LiquidInput,
  LiquidMultiSelect,
  LiquidSelect,
} from "../../../components/ui/liquid";
import {
  CERTAINTY_LABELS,
  EMPTY_FILTERS,
  PLATFORM_LABELS,
  STAGE_LABELS,
  TYPE_LABELS,
  activeFilterCount,
  type CalendarFilters,
} from "../../../utils/contentCalendar";

const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

// One filter set for every view (kept between visits, except the search).
export default function CalendarFilterBar({
  filters,
  festivals,
  onChange,
}: {
  filters: CalendarFilters;
  festivals: string[];
  onChange: (filters: CalendarFilters) => void;
}) {
  const [open, setOpen] = useState(false);
  const count = activeFilterCount({ ...filters, q: "" });
  const set = <K extends keyof CalendarFilters>(
    key: K,
    value: CalendarFilters[K],
  ) => onChange({ ...filters, [key]: value });
  return (
    <>
      <div className="ni-filterbar" role="group" aria-label="Find content">
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            type="search"
            aria-label="Search title, campaign, festival or job id"
            placeholder="Title, campaign, festival, job"
            value={filters.q}
            onChange={(event) => set("q", event.target.value)}
          />
        </label>
        <div className="ni-filters">
          <label
            className={`ni-filter ncal-select${filters.source ? " is-active" : ""}`}
          >
            <span className="ni-filter-label">Show:</span>
            <select
              aria-label="Actual or projected"
              value={filters.source}
              onChange={(event) =>
                set("source", event.target.value as CalendarFilters["source"])
              }
            >
              <option value="">Everything</option>
              <option value="actual">Actual only</option>
              <option value="projected">Projected only</option>
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          <button
            type="button"
            className={`ni-filter ncal-more${open || count ? " is-active" : ""}`}
            aria-expanded={open}
            aria-controls="calendar-filters"
            onClick={() => setOpen((value) => !value)}
          >
            <Filter aria-hidden="true" />
            Filters{count ? ` (${count})` : ""}
          </button>
          {count > 0 && (
            <button
              type="button"
              className="ni-text-btn"
              onClick={() => onChange({ ...EMPTY_FILTERS, q: filters.q })}
            >
              <X aria-hidden="true" /> Clear
            </button>
          )}
        </div>
      </div>
      {open && (
        <div id="calendar-filters" className="ncal-card ncal-filter-panel">
          <LiquidMultiSelect
            label="Content type"
            values={filters.types}
            options={[
              ...options(TYPE_LABELS),
              { value: "instagram_story", label: "Instagram Story" },
              { value: "threads", label: "Threads post" },
              { value: "facebook", label: "Facebook post" },
            ]}
            onChange={(values) => set("types", values)}
            placeholder="All types"
          />
          <LiquidMultiSelect
            label="Platform"
            values={filters.platforms}
            options={options(PLATFORM_LABELS)}
            onChange={(values) => set("platforms", values)}
            placeholder="All platforms"
          />
          <LiquidMultiSelect
            label="Status"
            values={filters.stages}
            options={options(STAGE_LABELS)}
            onChange={(values) => set("stages", values)}
            placeholder="Any status"
          />
          <LiquidMultiSelect
            label="Certainty"
            values={filters.certainty}
            options={options(CERTAINTY_LABELS)}
            onChange={(values) => set("certainty", values)}
            placeholder="Any"
          />
          <LiquidSelect
            label="Approval"
            value={filters.approval}
            onChange={(e) =>
              set("approval", e.target.value as CalendarFilters["approval"])
            }
          >
            <option value="">Any</option>
            <option value="pending">Waiting for approval</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="not_yet">Not made yet</option>
          </LiquidSelect>
          <LiquidSelect
            label="Festival"
            value={filters.festival}
            onChange={(e) => set("festival", e.target.value)}
          >
            <option value="">Any</option>
            {festivals.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </LiquidSelect>
          <LiquidSelect
            label="Picture provider"
            value={filters.provider}
            onChange={(e) => set("provider", e.target.value)}
          >
            <option value="">Any</option>
            <option value="openai">OpenAI GPT Image</option>
            <option value="gemini">Gemini</option>
            <option value="svg">Claude SVG</option>
            <option value="cloudflare">Cloudflare</option>
          </LiquidSelect>
          <LiquidInput
            label="Campaign"
            value={filters.campaign}
            placeholder="Topic or campaign"
            onChange={(e) => set("campaign", e.target.value)}
          />
        </div>
      )}
    </>
  );
}
