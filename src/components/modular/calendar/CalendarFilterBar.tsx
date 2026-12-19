import { useState } from "react";
import { Filter, Search, X } from "lucide-react";
import {
  LiquidButton,
  LiquidInput,
  LiquidMultiSelect,
  LiquidSelect,
} from "../../ui/liquid";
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
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="relative min-w-0 flex-1 basis-full sm:basis-auto sm:max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <LiquidInput
            aria-label="Search title, campaign, festival or job id"
            placeholder="Search title, campaign, festival, job"
            value={filters.q}
            onChange={(e) => set("q", e.target.value)}
            className="!pl-9"
          />
        </div>
        <LiquidSelect
          aria-label="Actual or projected"
          value={filters.source}
          onChange={(e) =>
            set("source", e.target.value as CalendarFilters["source"])
          }
          wrapperClassName="w-48"
        >
          <option value="">Everything</option>
          <option value="actual">Actual only</option>
          <option value="projected">Projected only</option>
        </LiquidSelect>
        <LiquidButton
          type="button"
          variant={open || count ? "primary" : "soft"}
          aria-expanded={open}
          aria-controls="calendar-filters"
          onClick={() => setOpen((v) => !v)}
        >
          <Filter className="h-4 w-4" aria-hidden="true" />
          Filters{count ? ` (${count})` : ""}
        </LiquidButton>
        {count > 0 && (
          <LiquidButton
            type="button"
            variant="ghost"
            onClick={() => onChange({ ...EMPTY_FILTERS, q: filters.q })}
          >
            <X className="h-4 w-4" aria-hidden="true" /> Clear
          </LiquidButton>
        )}
      </div>
      {open && (
        <div
          id="calendar-filters"
          className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-4 dark:border-white/10"
        >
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
    </div>
  );
}
