import { useEffect, useRef } from "react";
import {
  ChevronDown,
  Edit2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import { DealDialogs } from "../../components/tabs/DealsTab";
import {
  leadLabel,
  lostReasonOptions,
  stageOptions,
  useDealsScreen,
  type Deal,
  type DealStage,
} from "../../components/tabs/useDealsScreen";
import "../billing/invoicesScreen.css";
import "./salesScreens.css";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const rupees = (value: number) =>
  `₹${Math.round(value).toLocaleString("en-IN")}`;

const stageLabel = (stage: DealStage) =>
  stageOptions.find((option) => option.value === stage)?.label || stage;

const stageTone = (stage: DealStage) => {
  if (stage === "closed_won") return "is-good";
  if (stage === "closed_lost") return "is-bad";
  if (stage === "proposal" || stage === "negotiation") return "is-warn";
  return "is-info";
};

const quoteLabel = (deal: Deal) =>
  typeof deal.quotation_id === "string"
    ? deal.quotation_id
    : // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (deal.quotation_id as any)?.quotationNo || "Linked";

const isOpen = (deal: Deal) =>
  !["closed_won", "closed_lost"].includes(deal.stage);

/**
 * Sales → Deals in the new UI. Loading, saves and the form drawer come from
 * useDealsScreen / DealDialogs (shared with the classic DealsTab).
 */
export default function DealsScreen() {
  const s = useDealsScreen();
  const {
    deals,
    loading,
    search,
    setSearch,
    stageFilter,
    setStageFilter,
    filteredDeals,
    totalPipeline,
    weightedPipeline,
    fetchDeals,
    openCreate,
    openEdit,
    deleteDeal,
    formOpen,
  } = s;

  const searchRef = useRef<HTMLInputElement>(null);

  // "/" focuses search and "N" adds a deal (not while typing, with
  // modifiers, or while a drawer is open).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.defaultPrevented ||
        formOpen ||
        isTyping(event.target) ||
        document.querySelector('[aria-modal="true"], [role="dialog"]')
      )
        return;
      if (event.key === "/") {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        openCreate();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [formOpen, openCreate]);

  const openCount = deals.filter(isOpen).length;
  const stats = [
    {
      label: "Open pipeline",
      value: rupees(totalPipeline),
      foot: `${openCount.toLocaleString("en-IN")} open ${openCount === 1 ? "deal" : "deals"}`,
      tone: "",
    },
    {
      label: "Weighted value",
      value: rupees(weightedPipeline),
      foot: "Amount × probability",
      tone: "",
    },
    {
      label: "Won",
      value: deals
        .filter((deal) => deal.stage === "closed_won")
        .length.toLocaleString("en-IN"),
      foot: "",
      tone: "is-good",
    },
  ];

  // Same actions as the classic card buttons.
  const actions: AquaTableAction<Deal>[] = [
    {
      label: "Edit",
      icon: <Edit2 aria-hidden="true" />,
      onClick: (row) => openEdit(row),
    },
    {
      label: "Delete",
      icon: <Trash2 aria-hidden="true" />,
      onClick: (row) => void deleteDeal(row),
      tone: "danger",
    },
  ];

  const columns: AquaTableColumn<Deal>[] = [
    {
      key: "title",
      header: "Deal",
      wrap: true,
      headerClassName: "min-w-[14rem]",
      render: (row) => (
        <span className="ni-cell-stack">
          <strong>{row.title}</strong>
          {row.notes && <span className="ni-muted nd-notes">{row.notes}</span>}
        </span>
      ),
      sortValue: (row) => row.title.toLowerCase(),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      render: (row) => (
        <strong className="ni-amount">{rupees(row.amount)}</strong>
      ),
      sortValue: (row) => row.amount,
    },
    {
      key: "probability",
      header: "Probability",
      align: "right",
      render: (row) => <span className="ni-amount">{row.probability}%</span>,
      sortValue: (row) => row.probability,
    },
    {
      key: "stage",
      header: "Stage",
      render: (row) => (
        <span className={`ni-chip ${stageTone(row.stage)}`}>
          {stageLabel(row.stage)}
        </span>
      ),
      sortValue: (row) =>
        stageOptions.findIndex((option) => option.value === row.stage),
    },
    {
      key: "expected_close_date",
      header: "Expected close",
      render: (row) =>
        row.expected_close_date ? (
          <span className="ni-nowrap">
            {new Date(row.expected_close_date).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
        ) : (
          <span className="ni-muted">—</span>
        ),
      sortValue: (row) =>
        row.expected_close_date
          ? new Date(row.expected_close_date).getTime()
          : Infinity,
    },
    {
      key: "lead",
      header: "Lead",
      wrap: true,
      render: (row) =>
        row.lead_id ? (
          <span>{leadLabel(row.lead_id)}</span>
        ) : (
          <span className="ni-muted">No linked lead</span>
        ),
    },
    {
      key: "links",
      header: "Links",
      wrap: true,
      render: (row) => {
        const parts = [
          row.quotation_id ? `Quote: ${quoteLabel(row)}` : "",
          row.stage === "closed_lost"
            ? `Lost: ${lostReasonOptions.find((option) => option.value && option.value === row.lost_reason?.category)?.label || row.lost_reason?.category || "—"}${row.lost_reason?.competitor ? ` · ${row.lost_reason.competitor}` : ""}`
            : "",
        ].filter(Boolean);
        return parts.length ? (
          <span className="ni-cell-stack">
            {parts.map((part) => (
              <span
                key={part}
                className={part.startsWith("Lost") ? "nd-lost" : undefined}
              >
                {part}
              </span>
            ))}
          </span>
        ) : (
          <span className="ni-muted">—</span>
        );
      },
    },
  ];

  const renderRowActions = (row: Deal) => (
    <div
      className="ni-row-actions"
      role="group"
      aria-label={`Actions for ${row.title}`}
    >
      {actions.map((action) => (
        <button
          key={action.label}
          type="button"
          className={`ni-row-action${action.tone === "danger" ? " is-danger" : ""}`}
          aria-label={`${action.label} ${row.title}`}
          onClick={(event) => {
            event.stopPropagation();
            action.onClick(row);
          }}
        >
          {action.icon}
          {action.label}
        </button>
      ))}
    </div>
  );

  return (
    <section className="ni" aria-labelledby="nd-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nd-title" className="ni-title">
            Deals
          </h1>
          <p className="ni-lede">
            Lead-linked Aquakart opportunities, quotations and closing outcomes.
          </p>
        </div>
        <div className="ni-head-actions">
          <button
            type="button"
            className="nui-pill-btn is-primary"
            onClick={openCreate}
          >
            <Plus aria-hidden="true" /> Add deal <kbd>N</kbd>
          </button>
        </div>
      </header>

      <ul className="ni-stats is-3" aria-label="Deals summary">
        {stats.map((stat) => (
          <li key={stat.label} className="ni-stat">
            <p className="ni-stat-label">{stat.label}</p>
            <p className={`ni-stat-value ${stat.tone}`}>
              {loading && !deals.length ? "…" : stat.value}
            </p>
            {stat.foot && <p className="ni-stat-foot">{stat.foot}</p>}
          </li>
        ))}
      </ul>

      <div className="ni-filterbar" role="group" aria-label="Find deals">
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search deal, lead, customer, quote…"
            aria-label="Search deals"
            aria-keyshortcuts="/"
          />
          {!search && <kbd aria-hidden="true">/</kbd>}
        </label>
        <div className="ni-filters">
          <label
            className={`ni-filter${stageFilter !== "all" ? " is-active" : ""}`}
          >
            <span className="ni-filter-label">Stage:</span>
            <select
              value={stageFilter}
              onChange={(event) => setStageFilter(event.target.value)}
            >
              <option value="all">All stages</option>
              {stageOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          <button
            type="button"
            className="ni-icon-btn"
            onClick={() => void fetchDeals()}
            disabled={loading}
            aria-label="Refresh deals"
            title="Refresh deals"
          >
            <RefreshCw
              aria-hidden="true"
              className={loading ? "ni-spin" : undefined}
            />
          </button>
        </div>
      </div>

      <AquaGenericTable
        heading={
          stageFilter === "all"
            ? "All deals"
            : `${stageLabel(stageFilter as DealStage)} deals`
        }
        subHeading={`${filteredDeals.length.toLocaleString("en-IN")} records · select a row to edit it`}
        columns={columns}
        data={filteredDeals}
        isLoading={loading}
        emptyMessage="No deals match this view"
        emptyHint="Change the stage or search, or add a deal."
        onRowClick={(row) => openEdit(row)}
        actions={actions}
        rowFooter={renderRowActions}
        getRowId={(row) => row.id}
        pageSizeOptions={[25, 50, 100]}
      />

      <DealDialogs s={s} />
    </section>
  );
}
