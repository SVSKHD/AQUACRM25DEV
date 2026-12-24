import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  Download,
  Pencil,
  RefreshCw,
  Search,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import { GSTDialogs } from "../../components/modular/reports/GSTFilingReport";
import useHoldHeight from "../../components/ui/useHoldHeight";
import useChangeMotion from "../../components/ui/useChangeMotion";
import {
  currency,
  currentFY,
  currentMonth,
  months,
  useGSTFiling,
  type GSTView,
} from "../../components/modular/reports/useGSTFiling";
import {
  LiquidCheckbox,
  LiquidInput,
  LiquidSelect,
} from "../../components/ui/liquid";
import {
  GST_STATES,
  GST3B_MANUAL_ROWS,
  zeroGST,
  type GSTAmounts,
  type GSTInvoice,
} from "../../utils/gstReport";
import "./invoicesScreen.css";
import "../home/reportScreens.css";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const taxOf = (amounts: Pick<GSTAmounts, "igst" | "cgst" | "sgst" | "cess">) =>
  amounts.igst + amounts.cgst + amounts.sgst + amounts.cess;

const VIEWS: { value: GSTView; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Needs review" },
  { value: "reviewed", label: "Reviewed" },
  { value: "excluded", label: "Excluded" },
];

const viewOf = (invoice: GSTInvoice): GSTView =>
  invoice.excluded
    ? "excluded"
    : invoice.issues.length
      ? "pending"
      : "reviewed";

type Section = "register" | "gstr3b";

/**
 * Billing → GST filing in the new UI. Settings, invoice loading, reviews,
 * GSTR-3B amounts and the working-paper export come from useGSTFiling /
 * GSTDialogs (shared with the classic GSTFilingReport). Nothing here
 * changes invoices.
 */
export default function GstScreen() {
  const g = useGSTFiling();
  const periodKey = `${g.fy}|${g.frequency}|${g.period}|${g.settings.gstin}`;
  const holdRef = useHoldHeight(periodKey);
  // Results and totals settle in briefly when the period changes, so the
  // recalculation is visible without anything moving (useChangeMotion).
  const statsRef = useRef<HTMLUListElement>(null);
  useChangeMotion(holdRef, periodKey, () => ({ opacity: 0.55 }), 180);
  useChangeMotion(statsRef, periodKey, () => ({ opacity: 0.55 }), 180);
  const {
    raw,
    loading,
    loaded,
    error,
    fy,
    setFY,
    frequency,
    setFrequency,
    period,
    setPeriod,
    settings,
    setSettings,
    manual,
    reconciled,
    setReconciled,
    exporting,
    editing,
    manualKey,
    setManualKey,
    setManualDraft,
    view,
    setView,
    range,
    report,
    threeB,
    load,
    changeSettings,
    review,
    shown,
    exportReport,
  } = g;

  const [section, setSection] = useState<Section>("register");
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  // Search narrows the review filter's list by invoice, date, customer or
  // recipient GSTIN (the classic table's own filter box).
  const listed = useMemo(() => {
    const value = search.trim().toLowerCase();
    if (!value) return shown;
    return shown.filter((invoice) =>
      [invoice.number, invoice.date, invoice.customer, invoice.recipient].some(
        (field) =>
          String(field || "")
            .toLowerCase()
            .includes(value),
      ),
    );
  }, [shown, search]);

  const counts = useMemo(() => {
    const result: Record<GSTView, number> = {
      all: report.invoices.length,
      pending: 0,
      reviewed: 0,
      excluded: 0,
    };
    for (const invoice of report.invoices) result[viewOf(invoice)] += 1;
    return result;
  }, [report.invoices]);

  const sectionCount = (name: string) =>
    new Set(
      report.sales.filter((row) => row.section === name).map((row) => row.key),
    ).size;

  // "/" focuses the register search (not while typing or in a drawer).
  const anyDialog = Boolean(editing) || Boolean(manualKey);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (
        event.defaultPrevented ||
        anyDialog ||
        isTyping(event.target) ||
        document.querySelector('[aria-modal="true"], [role="dialog"]')
      )
        return;
      if (event.key === "/") {
        event.preventDefault();
        setSection("register");
        requestAnimationFrame(() => searchRef.current?.focus());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [anyDialog]);

  const first = loading && !loaded;
  const stats = [
    {
      label: "Reviewed sales",
      value: new Set(report.sales.map((row) => row.key)).size,
      tone: "",
      foot: `B2B ${sectionCount("B2B")} · B2CL ${sectionCount("B2CL")} · B2CS ${sectionCount("B2CS")}`,
    },
    {
      label: "Needs invoice review",
      value: report.pending.length,
      tone: report.pending.length ? "is-warn" : "",
      foot: `${report.excluded.length} excluded documents`,
    },
    {
      label: "Taxable sales",
      value: currency(report.totals.taxable),
      tone: "",
      foot: "Reviewed sales only",
    },
    {
      label: "GST on reviewed sales",
      value: currency(
        report.totals.igst + report.totals.cgst + report.totals.sgst,
      ),
      tone: "",
      foot: `Cess ${currency(report.totals.cess)}`,
    },
  ];

  const columns: AquaTableColumn<GSTInvoice>[] = [
    {
      key: "number",
      header: "Invoice",
      render: (invoice) => (
        <span className="ni-cell-stack">
          <strong>{invoice.number || "Missing number"}</strong>
          <span className="ni-muted">{invoice.date || "Invalid date"}</span>
        </span>
      ),
      sortValue: (invoice) => invoice.date || "",
    },
    {
      key: "customer",
      header: "Customer",
      wrap: true,
      render: (invoice) =>
        invoice.customer || <span className="ni-muted">Missing</span>,
      sortValue: (invoice) => (invoice.customer || "").toLowerCase(),
    },
    {
      key: "recipient",
      header: "Recipient GSTIN",
      render: (invoice) =>
        invoice.recipient ? (
          <span className="ni-mono">{invoice.recipient}</span>
        ) : (
          <span className="ni-muted">Unregistered</span>
        ),
    },
    {
      key: "pos",
      header: "Place of supply",
      render: (invoice) =>
        GST_STATES[invoice.pos] ? (
          `${invoice.pos} - ${GST_STATES[invoice.pos]}`
        ) : (
          <span className="ni-chip is-warn">Needs review</span>
        ),
    },
    {
      key: "total",
      header: "Saved value",
      align: "right",
      render: (invoice) => <strong>{currency(invoice.total)}</strong>,
      sortValue: (invoice) => invoice.total,
    },
    {
      key: "issues",
      header: "Review status",
      wrap: true,
      headerClassName: "min-w-[16rem]",
      render: (invoice) =>
        invoice.excluded ? (
          <span className="ni-cell-stack nrep-wrap">
            <span className="ni-chip">Excluded</span>
            <span className="ni-muted">{invoice.reason}</span>
          </span>
        ) : invoice.issues.length ? (
          <span className="ni-cell-stack nrep-wrap">
            <span className="ni-chip is-warn">Needs review</span>
            <ul className="nrep-issues">
              {invoice.issues.map((issue, index) => (
                <li key={index}>{issue}</li>
              ))}
            </ul>
          </span>
        ) : (
          <span className="ni-cell-stack nrep-wrap">
            <span className="ni-chip is-good">Reviewed</span>
            <span className="ni-muted">
              {report.configIssues.length
                ? "Invoice reviewed; complete supplier setup"
                : "Reviewed domestic sale"}
            </span>
          </span>
        ),
    },
  ];

  const renderRowActions = (invoice: GSTInvoice) => (
    <div
      className="ni-row-actions"
      role="group"
      aria-label={`Actions for ${invoice.number || "invoice"}`}
    >
      <button
        type="button"
        className="ni-row-action"
        aria-label={`Review tax details for ${invoice.number || "invoice"}`}
        onClick={(event) => {
          event.stopPropagation();
          review(invoice);
        }}
      >
        <Pencil aria-hidden="true" />
        Review tax details
      </button>
    </div>
  );

  const endLabel = new Date(`${range.end}T00:00:00Z`).toLocaleDateString(
    "en-IN",
    { timeZone: "UTC" },
  );
  const draftStatus =
    report.configIssues.length || report.pending.length || !reconciled;

  return (
    <section className="ni" aria-labelledby="ngst-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="ngst-title" className="ni-title">
            GST filing
          </h1>
          <p className="ni-lede">
            GSTR-1 sales working paper and GSTR-3B reconciliation for your
            accountant. Prices include GST. Not a return submission.
          </p>
        </div>
        <div className="ni-head-actions">
          <button
            type="button"
            className="nui-pill-btn"
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw
              aria-hidden="true"
              className={loading ? "ni-spin" : undefined}
            />
            Refresh invoices
          </button>
          <button
            type="button"
            className="nui-pill-btn is-primary"
            onClick={() => void exportReport()}
            disabled={!loaded || loading || exporting || Boolean(error)}
          >
            <Download aria-hidden="true" />
            {exporting ? "Exporting…" : "Export working paper"}
          </button>
        </div>
      </header>

      <section className="nrep-card nrep-settings" aria-labelledby="ngst-set">
        <h2 id="ngst-set" className="nrep-card-title">
          Period and settings
        </h2>
        <div className="nrep-fields">
          <LiquidSelect
            label="Financial year (April-March)"
            value={fy}
            onChange={(event) => {
              setFY(Number(event.target.value));
              setReconciled(false);
            }}
          >
            {Array.from({ length: 8 }, (_, i) => currentFY + 1 - i).map(
              (year) => (
                <option key={year} value={year}>
                  {year}-{String(year + 1).slice(-2)}
                </option>
              ),
            )}
          </LiquidSelect>
          <LiquidSelect
            label="Report period"
            value={frequency}
            onChange={(event) => {
              const next = event.target.value as typeof frequency;
              setFrequency(next);
              setPeriod(next === "quarterly" ? 0 : currentMonth);
              setReconciled(false);
            }}
          >
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly (QRMP working paper)</option>
          </LiquidSelect>
          <LiquidSelect
            label={frequency === "monthly" ? "Month" : "Quarter"}
            value={period}
            onChange={(event) => {
              setPeriod(Number(event.target.value));
              setReconciled(false);
            }}
          >
            {frequency === "monthly"
              ? months.map((month) => (
                  <option key={month} value={month}>
                    {new Date(2020, month - 1, 1).toLocaleString("en-IN", {
                      month: "long",
                    })}
                  </option>
                ))
              : [
                  "April-June",
                  "July-September",
                  "October-December",
                  "January-March",
                ].map((label, index) => (
                  <option key={index} value={index}>
                    {label}
                  </option>
                ))}
          </LiquidSelect>
          <LiquidInput
            label="Supplier GSTIN"
            value={settings.gstin}
            maxLength={15}
            placeholder="Enter business GSTIN"
            onChange={(event) =>
              changeSettings({ gstin: event.target.value.toUpperCase().trim() })
            }
          />
          <LiquidInput
            label="Default GST rate (%) - confirm product rates"
            type="number"
            min="0.01"
            max="100"
            step="0.01"
            value={settings.rate}
            placeholder="e.g. 18; line rates can differ"
            onChange={(event) => changeSettings({ rate: event.target.value })}
          />
          <LiquidSelect
            label="Saved invoice price means"
            value={settings.priceBasis}
            onChange={(event) =>
              changeSettings({
                priceBasis: event.target.value as "line" | "unit",
              })
            }
          >
            <option value="line">
              Line amount (current CRM total calculation)
            </option>
            <option value="unit">Unit price x quantity</option>
          </LiquidSelect>
          <LiquidSelect
            label="Minimum HSN/SAC digits for your turnover"
            value={settings.hsnDigits}
            onChange={(event) =>
              changeSettings({ hsnDigits: Number(event.target.value) as 4 | 6 })
            }
          >
            <option value="6">6 digits (or 8)</option>
            <option value="4">4 digits (or 6/8), where permitted</option>
          </LiquidSelect>
        </div>
        <LiquidCheckbox
          wrapperClassName="nrep-check"
          checked={settings.confirmed}
          onChange={(event) =>
            setSettings((previous) => ({
              ...previous,
              confirmed: event.target.checked,
            }))
          }
          label="I checked the supplier GSTIN, product tax rates and price basis against the sales ledger."
        />
        <p className="nrep-sub">
          Report review changes stay in this screen only (leaving GST filing
          discards them); they do not alter invoices. Refreshing resets invoice
          reviews. The workbook preserves your review inputs and exclusions.
        </p>
      </section>

      {error && (
        <div className="nrep-note is-bad" role="alert">
          <p>{error}</p>
          <button
            type="button"
            className="nui-pill-btn"
            onClick={() => void load()}
          >
            Retry
          </button>
        </div>
      )}
      {report.configIssues.length > 0 && (
        <div className="nrep-note is-warn" role="status">
          <AlertTriangle aria-hidden="true" />
          <p>
            <strong>Check the settings.</strong> {report.configIssues.join(" ")}{" "}
            Unreviewed or invalid invoices are excluded from tax totals.
          </p>
        </div>
      )}

      <ul ref={statsRef} className="ni-stats is-4" aria-label="GST summary">
        {stats.map((stat) => (
          <li key={stat.label} className="ni-stat">
            <p className="ni-stat-label">{stat.label}</p>
            <p className={`ni-stat-value ${stat.tone}`}>
              {first ? "…" : stat.value}
            </p>
            <p className="ni-stat-foot">{stat.foot}</p>
          </li>
        ))}
      </ul>
      <p className="ni-note">
        IGST <strong>{currency(report.totals.igst)}</strong> · CGST{" "}
        <strong>{currency(report.totals.cgst)}</strong> · SGST/UTGST{" "}
        <strong>{currency(report.totals.sgst)}</strong> · Cess{" "}
        <strong>{currency(report.totals.cess)}</strong>. Unpaid invoices remain
        included when otherwise reportable.
      </p>

      <div
        className="nui-segmented nrep-segments"
        role="tablist"
        aria-label="GST report section"
      >
        {(
          [
            ["register", `Sales register (${report.invoices.length})`],
            ["gstr3b", "GSTR-3B reconciliation"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={section === value}
            aria-pressed={section === value}
            onClick={() => setSection(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Holds its height when the period changes, so nothing below the
          settings jumps (useHoldHeight). */}
      <div ref={holdRef}>
        {section === "register" ? (
          <>
            <div
              className="ni-filterbar"
              role="group"
              aria-label="Find invoices"
            >
              <label className="ni-search">
                <Search aria-hidden="true" />
                <input
                  ref={searchRef}
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Invoice, customer or GSTIN"
                  aria-label="Search invoices or customers"
                  aria-keyshortcuts="/"
                />
                {!search && <kbd aria-hidden="true">/</kbd>}
              </label>
              <div className="ni-filters">
                <label
                  className={`ni-filter${view !== "all" ? " is-active" : ""}`}
                >
                  <span className="ni-filter-label">Review:</span>
                  <select
                    value={view}
                    onChange={(event) => setView(event.target.value as GSTView)}
                    aria-label="GST invoice review filter"
                  >
                    {VIEWS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label} ({counts[item.value]})
                      </option>
                    ))}
                  </select>
                  <ChevronDown aria-hidden="true" />
                </label>
              </div>
            </div>

            <AquaGenericTable
              heading="GST sales register"
              subHeading={`Invoice dates ${range.start} to ${endLabel} (end exclusive). ${raw.length} source records loaded.`}
              columns={columns}
              data={listed}
              isLoading={loading}
              getRowId={(invoice) => invoice.key}
              emptyMessage={
                loaded
                  ? "No matching invoice records in this period."
                  : "Load invoices to prepare the report."
              }
              emptyHint={
                loaded && (search || view !== "all")
                  ? "Change the search or the review filter."
                  : undefined
              }
              onRowClick={review}
              actions={[
                {
                  label: "Review tax details",
                  icon: <Pencil aria-hidden="true" />,
                  onClick: review,
                },
              ]}
              rowFooter={renderRowActions}
              pageSizeOptions={[10, 25, 50, 100]}
            />
          </>
        ) : (
          <section className="nrep-card" aria-labelledby="ngst-3b">
            <h2 id="ngst-3b" className="nrep-card-title">
              GSTR-3B reconciliation
            </h2>
            <p className="nrep-sub">
              Reviewed domestic sales populate 3.1(a). Enter other supplies,
              reverse charge, eligible ITC and reversals from your books and
              GSTR-2B. These are working totals, not tax payment or ITC
              cross-utilisation instructions.
            </p>
            <ul className="nrep-figures" aria-label="GSTR-3B totals">
              {[
                ["3.1(a) taxable outward", currency(threeB.outward.taxable)],
                ["4(A) total eligible ITC", currency(taxOf(threeB.itc))],
                ["4(B) total reversals", currency(taxOf(threeB.reversed))],
                ["4(C) net ITC", currency(taxOf(threeB.net))],
              ].map(([label, value]) => (
                <li key={label}>
                  <p className="ni-stat-label">{label}</p>
                  <p className="nrep-figure">{value}</p>
                </li>
              ))}
            </ul>
            <h3 className="nrep-subhead">Amounts from your books</h3>
            <ul className="nrep-manual">
              {GST3B_MANUAL_ROWS.map(([key, label]) => {
                const entered = manual[key];
                return (
                  <li key={key}>
                    <span className="ni-cell-stack">
                      <strong>{label}</strong>
                      <span className="ni-muted">
                        {entered
                          ? `${currency(entered.taxable)} taxable · ${currency(taxOf(entered))} tax`
                          : "Blank, counts as zero"}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="nui-pill-btn"
                      aria-label={`Enter amounts: ${label}`}
                      onClick={() => {
                        setManualKey(key);
                        setManualDraft({ ...(manual[key] || zeroGST()) });
                      }}
                    >
                      <Pencil aria-hidden="true" />
                      {entered ? "Edit" : "Enter"}
                    </button>
                  </li>
                );
              })}
            </ul>
            <LiquidCheckbox
              wrapperClassName="nrep-check"
              checked={reconciled}
              onChange={(event) => setReconciled(event.target.checked)}
              label="I reconciled this period with the sales/purchase books and GSTR-2B, including amounts absent from CRM. Blank manual rows represent confirmed zero amounts."
            />
            <div className="nrep-note is-warn">
              <AlertTriangle aria-hidden="true" />
              <p>
                Reconcile separately before filing: credit/debit notes and
                amendments, advances, exports/SEZ, ECO table 3.1.1,
                composition/UIN recipients in 3.2, inward exempt supplies (5),
                interest/late fees (5.1), and payment/offset (6). This report
                does not claim a complete or filed GSTR-3B.
              </p>
            </div>
          </section>
        )}
      </div>

      <p
        role="status"
        className={`nrep-status ${draftStatus ? "is-warn" : "is-good"}`}
      >
        {draftStatus
          ? "Draft: reconciliation is incomplete."
          : "Reviewed working paper. Complete remaining GST Portal sections before filing."}
      </p>
      <p className="nrep-sub">
        Accountant working paper only; not a GST Portal upload file. GSTIN
        format checks do not verify active registration. Guidance:{" "}
        <a
          className="ni-link"
          target="_blank"
          rel="noreferrer"
          href="https://tutorial.gst.gov.in/userguide/returns/Creation_of_Outward_Supplies_Return_in_GSTR-1.htm"
        >
          GSTR-1
        </a>{" "}
        ·{" "}
        <a
          className="ni-link"
          target="_blank"
          rel="noreferrer"
          href="https://tutorial.gst.gov.in/userguide/returns/GSTR3B.htm"
        >
          GSTR-3B
        </a>
      </p>

      <GSTDialogs g={g} />
    </section>
  );
}
