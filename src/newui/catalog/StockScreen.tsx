import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  Edit2,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import { StockDialogs } from "../../components/tabs/StockTab";
import StockStatusDialog from "./StockStatusDialog";
import {
  formatCurrency,
  useStockScreen,
  type StockItem,
} from "../../components/tabs/useStockScreen";
import "../billing/invoicesScreen.css";
import "./catalogScreens.css";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

type Level = "all" | "in" | "out";

const updatedLabel = (value: string) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

/**
 * Catalog → Stock in the new UI. CRM stock loading, the form, saves,
 * deletes and the stock status send come from useStockScreen / StockDialogs
 * (shared with the classic StockTab).
 */
export default function StockScreen() {
  const s = useStockScreen();
  const {
    products,
    productOptions,
    loading,
    dialogOpen,
    sendStatusOpen,
    setSendStatusOpen,
    deleteTarget,
    setDeleteTarget,
    totals,
    fetchStock,
    openCreate,
    openEdit,
  } = s;

  // Search and Level narrow the loaded list only (the server call is
  // unchanged); search covers the same fields as the classic table filter.
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState<Level>("all");
  const searchRef = useRef<HTMLInputElement>(null);

  const listed = useMemo(() => {
    const value = search.trim().toLowerCase();
    return products.filter((item) => {
      if (level === "in" && !(item.quantity > 0)) return false;
      if (level === "out" && item.quantity > 0) return false;
      if (!value) return true;
      return [
        item.name,
        item.id,
        item.dpPrice,
        item.quantity,
        item.quantity * item.dpPrice,
      ].some((field) => String(field).toLowerCase().includes(value));
    });
  }, [products, search, level]);

  const outCount = products.filter((item) => !(item.quantity > 0)).length;
  const anyDialog = dialogOpen || sendStatusOpen || Boolean(deleteTarget);

  // "/" focuses search and "N" adds stock (not while typing, with
  // modifiers, or while a dialog is open).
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
        searchRef.current?.focus();
      } else if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        openCreate();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [anyDialog, openCreate]);

  const stats = [
    {
      label: "Items",
      value: products.length.toLocaleString("en-IN"),
      tone: "",
      foot: `${productOptions.length.toLocaleString("en-IN")} products to choose from`,
    },
    {
      label: "Units",
      value: totals.totalUnits.toLocaleString("en-IN"),
      tone: "",
      foot: "CRM stock count",
    },
    {
      label: "Stock value",
      value: formatCurrency(totals.totalValue),
      tone: "is-good",
      foot: "Quantity × distributor price",
    },
    {
      label: "Out of stock",
      value: outCount.toLocaleString("en-IN"),
      tone: outCount ? "is-warn" : "",
      foot: "",
    },
  ];

  const actions: AquaTableAction<StockItem>[] = [
    {
      label: "Edit",
      icon: <Edit2 aria-hidden="true" />,
      onClick: openEdit,
    },
    {
      label: "Delete",
      icon: <Trash2 aria-hidden="true" />,
      onClick: setDeleteTarget,
      tone: "danger",
    },
  ];

  const columns: AquaTableColumn<StockItem>[] = [
    {
      key: "name",
      header: "Product",
      wrap: true,
      headerClassName: "min-w-[14rem]",
      render: (row) => (
        <span className="ni-cell-stack">
          <strong>{row.name}</strong>
          <span className="ni-muted nst-id">Stock ID {row.id || "—"}</span>
        </span>
      ),
      sortValue: (row) => row.name.toLowerCase(),
    },
    {
      key: "quantity",
      header: "Quantity",
      align: "right",
      render: (row) =>
        row.quantity > 0 ? (
          row.quantity.toLocaleString("en-IN")
        ) : (
          <span className="ni-chip is-warn">
            {row.quantity.toLocaleString("en-IN")}
          </span>
        ),
      sortValue: (row) => row.quantity,
    },
    {
      key: "dpPrice",
      header: "Distributor price",
      align: "right",
      render: (row) => formatCurrency(row.dpPrice),
      sortValue: (row) => row.dpPrice,
    },
    {
      key: "totalValue",
      header: "Value",
      align: "right",
      render: (row) => (
        <strong>{formatCurrency(row.quantity * row.dpPrice)}</strong>
      ),
      sortValue: (row) => row.quantity * row.dpPrice,
    },
    {
      key: "lastUpdated",
      header: "Updated",
      render: (row) =>
        updatedLabel(row.lastUpdated) || <span className="ni-muted">—</span>,
      sortValue: (row) =>
        row.lastUpdated ? new Date(row.lastUpdated).getTime() || 0 : 0,
    },
    {
      key: "history",
      header: "Recent history",
      wrap: true,
      render: (row) => {
        const history = (row.history || []).slice(0, 2);
        if (!history.length) return <span className="ni-muted">—</span>;
        return (
          <span className="nst-history">
            {history.map((entry, index) => (
              <span key={`${entry.date}-${index}`}>
                <span className="ni-muted">{entry.date}</span>{" "}
                <strong className={entry.change >= 0 ? "is-up" : "is-down"}>
                  {entry.change >= 0 ? "+" : ""}
                  {entry.change}
                </strong>{" "}
                {entry.note}
              </span>
            ))}
          </span>
        );
      },
    },
  ];

  const renderRowActions = (row: StockItem) => (
    <div
      className="ni-row-actions"
      role="group"
      aria-label={`Actions for ${row.name}`}
    >
      {actions.map((action) => (
        <button
          key={action.label}
          type="button"
          className={`ni-row-action${action.tone === "danger" ? " is-danger" : ""}`}
          aria-label={`${action.label} ${row.name}`}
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
    <section className="ni" aria-labelledby="nst-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nst-title" className="ni-title">
            CRM stock
          </h1>
          <p className="ni-lede">
            Warehouse counts at distributor price. Separate from the store stock
            shown on products.
          </p>
        </div>
        <div className="ni-head-actions">
          <button
            type="button"
            className="nui-pill-btn"
            onClick={() => setSendStatusOpen(true)}
          >
            <Send aria-hidden="true" /> Send stock status
          </button>
          <button
            type="button"
            className="nui-pill-btn is-primary"
            onClick={openCreate}
          >
            <Plus aria-hidden="true" /> Add stock <kbd>N</kbd>
          </button>
        </div>
      </header>

      <ul className="ni-stats is-4" aria-label="Stock summary">
        {stats.map((stat) => (
          <li key={stat.label} className="ni-stat">
            <p className="ni-stat-label">{stat.label}</p>
            <p className={`ni-stat-value ${stat.tone}`}>
              {loading && !products.length ? "…" : stat.value}
            </p>
            {stat.foot && <p className="ni-stat-foot">{stat.foot}</p>}
          </li>
        ))}
      </ul>

      <div className="ni-filterbar" role="group" aria-label="Find stock">
        <label className="ni-search">
          <Search aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Product, stock ID or value"
            aria-label="Search stock"
            aria-keyshortcuts="/"
          />
          {!search && <kbd aria-hidden="true">/</kbd>}
        </label>
        <div className="ni-filters">
          <label className={`ni-filter${level !== "all" ? " is-active" : ""}`}>
            <span className="ni-filter-label">Level:</span>
            <select
              value={level}
              onChange={(event) => setLevel(event.target.value as Level)}
            >
              <option value="all">All levels</option>
              <option value="in">In stock</option>
              <option value="out">Out of stock</option>
            </select>
            <ChevronDown aria-hidden="true" />
          </label>
          <button
            type="button"
            className="ni-icon-btn"
            onClick={() => void fetchStock()}
            disabled={loading}
            aria-label="Refresh stock"
            title="Refresh stock"
          >
            <RefreshCw
              aria-hidden="true"
              className={loading ? "ni-spin" : undefined}
            />
          </button>
        </div>
      </div>

      <AquaGenericTable
        heading="CRM stock products"
        subHeading={`${products.length.toLocaleString("en-IN")} records · ${totals.totalUnits.toLocaleString("en-IN")} units · ${formatCurrency(totals.totalValue)} valuation`}
        columns={columns}
        data={listed}
        isLoading={loading}
        emptyMessage={
          products.length
            ? "No stock matches these filters"
            : "No CRM stock records found"
        }
        emptyHint={
          products.length
            ? "Change the search or the level."
            : "Add stock and choose from the complete product list."
        }
        onRowClick={openEdit}
        actions={actions}
        rowFooter={renderRowActions}
        getRowId={(row) => row.id}
        pageSizeOptions={[10, 25, 50]}
      />

      <StockDialogs s={s} SendDialog={StockStatusDialog} />
    </section>
  );
}
