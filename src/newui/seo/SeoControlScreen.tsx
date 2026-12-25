import { useEffect, useRef } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  XCircle,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import { SeoControlDialogs } from "../../components/tabs/SeoControlDialogs";
import {
  ENTITY_LABELS,
  SEO_STATUS_OPTIONS,
  merchantMissingFields,
  seoMissingFields,
  statusLabel,
  useSeoControl,
  type CoverageItem,
} from "../../components/tabs/useSeoControl";
import "../billing/invoicesScreen.css";
import "./seoScreens.css";

import { inr } from "../../utils/intlCache";

type Filter = "all" | "complete" | "incomplete" | "missing";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const ENDPOINTS = [
  {
    label: "Sitemap",
    path: "/sitemap.xml",
    hint: "Google search discovery and page coverage",
  },
  {
    label: "Google product feed",
    path: "/google-products.xml",
    hint: "Merchant Center product source",
  },
  {
    label: "AI discovery",
    path: "/llms.txt",
    hint: "Supplementary AI/search crawler guidance",
  },
];

/**
 * SEO → SEO control in the new UI. Loading, deep links, drafts, the editor,
 * imports, Claude fill and saves come from useSeoControl and
 * SeoControlDialogs (shared with the classic SEO & Indexing Control Center).
 */
export default function SeoControlScreen() {
  const s = useSeoControl();
  const searchRef = useRef<HTMLInputElement>(null);
  const { openNew } = s;

  // "/" focuses search and "N" adds SEO (not while typing, with modifiers,
  // or while a dialog is open).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.defaultPrevented ||
        isTyping(event.target) ||
        document.querySelector('[aria-modal="true"], [role="dialog"]')
      )
        return;
      if (event.key === "/") {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        openNew();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openNew]);

  const stats: {
    label: string;
    value: number;
    filter: Filter;
    tone: string;
  }[] = [
    { label: "Total pages", value: s.summary.total, filter: "all", tone: "" },
    {
      label: "Complete",
      value: s.summary.complete,
      filter: "complete",
      tone: "is-good",
    },
    {
      label: "Incomplete",
      value: s.summary.incomplete,
      filter: "incomplete",
      tone: "is-warn",
    },
    {
      label: "Needs SEO",
      value: s.summary.missing,
      filter: "missing",
      tone: "is-bad",
    },
  ];

  const columns: AquaTableColumn<CoverageItem>[] = [
    {
      key: "page",
      header: "Page",
      wrap: true,
      sortValue: (item) => item.label.toLowerCase(),
      render: (item) => (
        <span className="ni-cell-stack">
          <span className="nseo-page-title">{item.label}</span>
          <span className="ni-muted">{ENTITY_LABELS[item.type]}</span>
        </span>
      ),
    },
    {
      key: "pageKey",
      header: "Page key",
      wrap: true,
      sortValue: (item) => item.pageKey,
      render: (item) => <code className="nctl-code">{item.pageKey}</code>,
    },
    {
      key: "route",
      header: "Route",
      wrap: true,
      sortValue: (item) => item.route,
      render: (item) => <span className="nctl-route">{item.route}</span>,
    },
    {
      key: "status",
      header: "SEO status",
      sortValue: (item) => statusLabel(s.recordByKey.get(item.pageKey)),
      render: (item) => {
        const status = statusLabel(s.recordByKey.get(item.pageKey));
        return status === "COMPLETE" ? (
          <span className="ni-chip is-good">
            <CheckCircle2 aria-hidden="true" /> Complete
          </span>
        ) : status === "INCOMPLETE" ? (
          <span className="ni-chip is-warn">
            <AlertTriangle aria-hidden="true" /> Incomplete
          </span>
        ) : (
          <span className="ni-chip is-bad">
            <XCircle aria-hidden="true" /> Needs SEO
          </span>
        );
      },
    },
    {
      key: "missing",
      header: "Missing",
      wrap: true,
      render: (item) => {
        const record = s.recordByKey.get(item.pageKey);
        return statusLabel(record) === "COMPLETE" ? (
          <span className="ni-muted">Nothing</span>
        ) : (
          <span className="nkw-issue">
            {seoMissingFields(record).join(", ")}
          </span>
        );
      },
    },
  ];

  // Same labels and rules as the classic row buttons.
  const editLabel = (item: CoverageItem) =>
    s.recordByKey.get(item.pageKey)
      ? "Edit / review"
      : item.recommendation
        ? "Review suggestion"
        : "Add SEO";
  const actions: AquaTableAction<CoverageItem>[] = [
    {
      label: "Edit / review",
      icon: <Pencil aria-hidden="true" />,
      onClick: (item) => s.openCoverageTarget(item),
    },
    {
      label: "Fill with Claude",
      icon: <Sparkles aria-hidden="true" />,
      hidden: (item) =>
        statusLabel(s.recordByKey.get(item.pageKey)) === "COMPLETE",
      onClick: (item) => s.setClaudeTargets([s.claudeTargetFor(item)]),
    },
  ];

  const renderRowActions = (item: CoverageItem) => (
    <div
      className="ni-row-actions"
      role="group"
      aria-label={`Actions for ${item.label}`}
    >
      <button
        type="button"
        className="ni-row-action"
        onClick={(event) => {
          event.stopPropagation();
          s.openCoverageTarget(item);
        }}
      >
        {s.recordByKey.get(item.pageKey) ? (
          <Pencil aria-hidden="true" />
        ) : (
          <Plus aria-hidden="true" />
        )}
        {editLabel(item)}
      </button>
      {statusLabel(s.recordByKey.get(item.pageKey)) !== "COMPLETE" && (
        <button
          type="button"
          className="ni-row-action"
          aria-label={`Fill with Claude: ${item.label}`}
          onClick={(event) => {
            event.stopPropagation();
            s.setClaudeTargets([s.claudeTargetFor(item)]);
          }}
        >
          <Sparkles aria-hidden="true" /> Fill with Claude
        </button>
      )}
    </div>
  );

  type MerchantProduct = (typeof s.merchantProducts)[number];
  const merchantColumns: AquaTableColumn<MerchantProduct>[] = [
    {
      key: "product",
      header: "Product",
      wrap: true,
      sortValue: (product) => String(product.title || "").toLowerCase(),
      render: (product) => (
        <span className="ni-cell-stack">
          <span className="nseo-page-title">{product.title}</span>
          <span className="ni-muted">{product.slug || product._id}</span>
        </span>
      ),
    },
    {
      key: "status",
      header: "Merchant status",
      sortValue: (product) => merchantMissingFields(product).length,
      render: (product) =>
        merchantMissingFields(product).length ? (
          <span className="ni-chip is-warn">Needs fix</span>
        ) : (
          <span className="ni-chip is-good">Ready</span>
        ),
    },
    {
      key: "ids",
      header: "Identifiers",
      render: (product) => (
        <span className="ni-muted">
          {product.gtin
            ? `GTIN: ${product.gtin}`
            : product.mpn
              ? `MPN: ${product.mpn}`
              : "None"}
        </span>
      ),
    },
    {
      key: "category",
      header: "Google category",
      wrap: true,
      render: (product) => (
        <span className="ni-muted">
          {product.googleProductCategory || "Not added"}
        </span>
      ),
    },
    {
      key: "missing",
      header: "Missing",
      wrap: true,
      render: (product) => {
        const missing = merchantMissingFields(product);
        return (
          <span className={missing.length ? "nkw-issue" : "ni-muted"}>
            {missing.length ? missing.join(", ") : "Nothing"}
          </span>
        );
      },
    },
  ];
  const merchantReady = s.merchantProducts.filter(
    (product) => merchantMissingFields(product).length === 0,
  ).length;

  return (
    <section className="ni" aria-labelledby="nseo-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nseo-title" className="ni-title">
            SEO control
          </h1>
          <p className="ni-lede">
            Review prefilled SEO recommendations for every storefront page,
            product, category, subcategory and blog.
          </p>
          {s.recommendationSource && (
            <p
              className={`ni-chip nctl-source ${s.recommendationSource.connected ? "is-good" : "is-warn"}`}
              title={s.recommendationSource.error || undefined}
            >
              {s.recommendationSource.connected ? (
                <CheckCircle2 aria-hidden="true" />
              ) : (
                <AlertTriangle aria-hidden="true" />
              )}
              {s.recommendationSource.connected
                ? `Storefront recommendations connected · ${s.recommendationSource.count} static pages`
                : "Storefront recommendations unavailable · using fallback list"}
            </p>
          )}
        </div>
        <div className="ni-head-actions">
          <button
            type="button"
            className="nui-pill-btn"
            disabled={s.loading || s.visibleClaudeTargets.length === 0}
            title="Claude fills the incomplete and needs-SEO pages in the list below (up to 10). You review before saving."
            onClick={() => s.setClaudeTargets(s.visibleClaudeTargets)}
          >
            <Sparkles aria-hidden="true" /> Fill with Claude
            {s.visibleClaudeTargets.length > 0 &&
              ` (${s.visibleClaudeTargets.length})`}
          </button>
          <button
            type="button"
            className="nui-pill-btn is-primary"
            onClick={s.openNew}
          >
            <Plus aria-hidden="true" /> Add SEO <kbd>N</kbd>
          </button>
        </div>
      </header>

      <ul className="ni-stats is-4" aria-label="SEO coverage summary">
        {stats.map((stat) => (
          <li key={stat.label} className="ni-stat">
            {/* Same as the classic summary cards: picks the status filter. */}
            <button
              type="button"
              className="nctl-stat-btn"
              aria-pressed={s.filter === stat.filter}
              onClick={() => s.setFilter(stat.filter)}
            >
              <p className="ni-stat-label">{stat.label}</p>
              <p className={`ni-stat-value ${stat.value ? stat.tone : ""}`}>
                {s.loading ? "…" : inr(stat.value)}
              </p>
            </button>
          </li>
        ))}
      </ul>

      <div className="ni-filterbar" role="group" aria-label="Find pages">
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={s.search}
            onChange={(event) => s.setSearch(event.target.value)}
            placeholder="Search page, page key or route"
            aria-label="Search SEO coverage"
            aria-keyshortcuts="/"
          />
          {!s.search && <kbd aria-hidden="true">/</kbd>}
        </label>
        <div className="ni-filters">
          <label
            className={`ni-filter${s.filter !== "all" ? " is-active" : ""}`}
          >
            <span className="ni-filter-label">Status:</span>
            <select
              value={s.filter}
              onChange={(event) => s.setFilter(event.target.value as Filter)}
            >
              {SEO_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          <button
            type="button"
            className="nui-pill-btn"
            onClick={() => void s.loadData()}
            disabled={s.loading}
          >
            <RefreshCw
              aria-hidden="true"
              className={s.loading ? "ni-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </div>

      {s.loading ? (
        <p className="nseo-empty" role="status">
          Checking SEO coverage…
        </p>
      ) : (
        <AquaGenericTable
          heading="SEO coverage"
          subHeading="Static pages, products, categories, subcategories and blogs are checked against CRM SEO records."
          columns={columns}
          data={s.coverage}
          emptyMessage="No pages match these filters"
          emptyHint="Change the status or search."
          onRowClick={(item) => s.openCoverageTarget(item)}
          actions={actions}
          rowFooter={renderRowActions}
          getRowId={(item) => item.pageKey}
          pageSizeOptions={[25, 50, 100]}
        />
      )}

      <div className="nctl-gap" />
      <AquaGenericTable
        heading="Google product readiness"
        subHeading={`${merchantReady}/${s.merchantProducts.length} ready · products marked Ready have the core data the live Merchant feed needs. Fix missing fields from Products.`}
        columns={merchantColumns}
        data={s.merchantProducts}
        emptyMessage={s.loading ? "Loading products…" : "No products loaded"}
        getRowId={(product) =>
          String(product._id || product.slug || product.title)
        }
        pageSizeOptions={[10, 25, 50]}
      />

      <section
        className="nseo-panel nctl-endpoints"
        aria-labelledby="nctl-endpoints-title"
      >
        <h2 id="nctl-endpoints-title" className="nkw-panel-title">
          Indexing endpoints
        </h2>
        <p className="nkw-panel-lede">
          Deploy status targets used by Google and AI/search engines.
        </p>
        <ul className="ni-stats is-3">
          {ENDPOINTS.map((endpoint) => (
            <li key={endpoint.path} className="ni-stat">
              <p className="ni-stat-label">{endpoint.label}</p>
              <p className="nctl-endpoint">{endpoint.path}</p>
              <p className="ni-stat-foot">{endpoint.hint}</p>
            </li>
          ))}
        </ul>
      </section>

      <SeoControlDialogs s={s} />
    </section>
  );
}
