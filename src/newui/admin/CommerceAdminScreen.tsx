import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Archive,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import AquaGenericTable, {
  type AquaTableAction,
  type AquaTableColumn,
} from "../../components/modular/invoices/invoiceTable";
import ResizableFloatingSidebar from "../../components/ui/ResizableFloatingSidebar";
import { CommerceAdminForm } from "../../components/tabs/CommerceAdminForms";
import {
  commerceFormTitle,
  date,
  money,
  useCommerceAdminScreen,
  type RecordItem,
} from "../../components/tabs/useCommerceAdminScreen";
import "../billing/invoicesScreen.css";
import "./adminScreens.css";

export type AdminCommerceView =
  | "coupons"
  | "payments"
  | "referrals"
  | "staff"
  | "roles"
  | "audit"
  | "seo";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const GOOD = ["active", "paid", "approved", "enabled", "success", "completed"];
const BAD = ["disabled", "archived", "rejected", "failed", "ended", "expired"];
const WARN = ["pending", "processing", "paused", "initiated"];

/** Coloured status chip; same labels as the classic Status badge. */
function StatusChip({ value }: { value: unknown }) {
  const label = String(value || "unknown");
  const key = label.toLowerCase();
  const tone = GOOD.includes(key)
    ? " is-good"
    : BAD.includes(key)
      ? " is-bad"
      : WARN.includes(key)
        ? " is-warn"
        : "";
  return <span className={`ni-chip nadm-status${tone}`}>{label}</span>;
}

const dateTime = (value: unknown) => {
  if (!value) return "—";
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime())
    ? String(value)
    : parsed.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

const statusFor = (view: AdminCommerceView, row: RecordItem) =>
  view === "roles"
    ? row.isActive === false
      ? "archived"
      : "active"
    : view === "seo"
      ? row.active
        ? "active"
        : "disabled"
      : String(row.status || "");

const shortDate = (value: unknown) => {
  if (!value) return "—";
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime())
    ? date(value)
    : parsed.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

const staffName = (staff: RecordItem) =>
  [staff.firstName, staff.lastName].filter(Boolean).join(" ") || "Unnamed";

const COPY: Record<
  AdminCommerceView,
  { title: string; lede: string; create?: string; search?: string }
> = {
  coupons: {
    title: "Coupons",
    lede: "Checkout discount codes for aquakart.co.in.",
    create: "Create coupon",
    search: "Code or description",
  },
  payments: {
    title: "Payments",
    lede: "Online payment attempts and the gateways customers can use.",
    search: "Transaction, order, gateway",
  },
  referrals: {
    title: "Referrals",
    lede: "Referral campaigns, attributed referrals and rewards awaiting approval.",
    create: "Create campaign",
  },
  staff: {
    title: "Staff",
    lede: "CRM accounts and the role each one has.",
    create: "Create staff",
    search: "Name, email, role",
  },
  roles: {
    title: "Roles",
    lede: "What each kind of staff account can see and change.",
    create: "Create role",
    search: "Role or description",
  },
  audit: {
    title: "Audit log",
    lede: "Who changed what in the admin area.",
    search: "Action, person, resource",
  },
  seo: {
    title: "Page SEO",
    lede: "The title, description and share image each storefront page uses, by page key. Readiness scores are in SEO control.",
    create: "Create page SEO",
    search: "Page key, route or title",
  },
};

type RowAction = {
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
};

function RowActions({ name, items }: { name: string; items: RowAction[] }) {
  if (!items.length) return null;
  return (
    <div
      className="ni-row-actions"
      role="group"
      aria-label={`Actions for ${name}`}
    >
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          className={`ni-row-action${item.danger ? " is-danger" : ""}`}
          aria-label={`${item.label} ${name}`}
          disabled={item.disabled}
          onClick={(event) => {
            event.stopPropagation();
            if (!item.disabled) item.onClick();
          }}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Admin → Coupons, Payments, Referrals, Staff, Roles and Audit log in the new
 * UI. Loading, saves, archive/enable calls, reconcile and reward approvals come
 * from useCommerceAdminScreen; the create/edit form is the shared
 * CommerceAdminForm (also used inline by the classic CommerceAdminTab).
 */
export default function CommerceAdminScreen({
  view,
}: {
  view: AdminCommerceView;
}) {
  const s = useCommerceAdminScreen(view);
  const {
    service,
    rows,
    secondary,
    permissions,
    loading,
    page,
    setPage,
    totalPages,
    formOpen,
    setFormOpen,
    load,
    done,
    openCreate,
    openEdit,
  } = s;
  const copy = COPY[view];

  // Search and the pills narrow the loaded records only; the server calls
  // are the classic ones. Page SEO searches on the server, as classic does.
  const [localSearch, setLocalSearch] = useState("");
  const search = view === "seo" ? "" : localSearch;
  const searchText = view === "seo" ? s.search : localSearch;
  const setSearchText = (value: string) => {
    if (view === "seo") {
      setPage(1);
      s.setSearch(value);
    } else setLocalSearch(value);
  };
  const [status, setStatus] = useState("all");
  const [role, setRole] = useState("all");
  const [resource, setResource] = useState("all");
  const [section, setSection] = useState<"campaigns" | "referrals" | "rewards">(
    "campaigns",
  );
  const searchRef = useRef<HTMLInputElement>(null);

  // Rewards arrive as JSON strings in `permissions` (classic loader).
  const rewards = useMemo<RecordItem[]>(
    () =>
      view === "referrals"
        ? permissions.map((raw) => {
            try {
              return JSON.parse(raw) as RecordItem;
            } catch {
              return {};
            }
          })
        : [],
    [permissions, view],
  );

  const statusOf = (row: RecordItem) => statusFor(view, row);
  const statusOptions = useMemo(
    () =>
      Array.from(
        new Set(rows.map((row) => statusFor(view, row)).filter(Boolean)),
      ).sort(),
    [rows, view],
  );
  const roleOptions = useMemo(
    () =>
      Array.from(
        new Set(rows.map((row) => row.roleRef?.name || "Legacy admin")),
      ).sort(),
    [rows],
  );
  const resourceOptions = useMemo(
    () =>
      Array.from(
        new Set(
          rows.map((row) => String(row.resourceType || "")).filter(Boolean),
        ),
      ).sort(),
    [rows],
  );

  const listed = useMemo(() => {
    const value = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (status !== "all" && statusFor(view, row) !== status) return false;
      if (
        view === "staff" &&
        role !== "all" &&
        (row.roleRef?.name || "Legacy admin") !== role
      )
        return false;
      if (
        view === "audit" &&
        resource !== "all" &&
        String(row.resourceType || "") !== resource
      )
        return false;
      if (!value) return true;
      const fields: unknown[] =
        view === "coupons"
          ? [row.code, row.description]
          : view === "payments"
            ? [row.merchantTransactionId, row.orderId, row.gateway, row.status]
            : view === "staff"
              ? [staffName(row), row.email, row.roleRef?.name, row.phone]
              : view === "roles"
                ? [row.name, row.description]
                : view === "audit"
                  ? [
                      row.action,
                      row.resourceType,
                      row.resourceId,
                      row.actorEmail,
                      row.userId,
                    ]
                  : [row.name];
      return fields.some((field) =>
        String(field ?? "")
          .toLowerCase()
          .includes(value),
      );
    });
  }, [rows, search, status, role, resource, view]);

  const filtered =
    Boolean(search.trim()) ||
    status !== "all" ||
    role !== "all" ||
    resource !== "all";

  // "/" focuses search and "N" creates (not while typing, with modifiers,
  // or while a form or dialog is open).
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
      if (event.key === "/" && searchRef.current) {
        event.preventDefault();
        searchRef.current.focus();
      } else if (event.key.toLowerCase() === "n" && copy.create) {
        event.preventDefault();
        openCreate();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [copy.create, formOpen, openCreate]);

  // ---- per-view rows ---------------------------------------------------

  const rowActions = (row: RecordItem): RowAction[] => {
    if (view === "coupons")
      return [
        {
          label: "Edit",
          icon: <Pencil aria-hidden="true" />,
          onClick: () => openEdit(row),
        },
        {
          label: "Archive",
          icon: <Archive aria-hidden="true" />,
          danger: true,
          disabled: row.status === "archived",
          onClick: () =>
            row._id &&
            void done(service.archiveCoupon(row._id), "Coupon archived"),
        },
      ];
    if (view === "payments")
      return [
        {
          label: "Reconcile",
          icon: <RefreshCw aria-hidden="true" />,
          onClick: () =>
            row._id &&
            void done(service.reconcilePayment(row._id), "Payment reconciled"),
        },
      ];
    if (view === "staff")
      return [
        {
          label: "Edit",
          icon: <Pencil aria-hidden="true" />,
          onClick: () => openEdit(row),
        },
        {
          label: row.status === "active" ? "Disable" : "Enable",
          danger: row.status === "active",
          onClick: () =>
            row._id &&
            void done(
              service.setStaffStatus(
                row._id,
                row.status === "active" ? "disabled" : "active",
              ),
              "Staff status updated",
            ),
        },
      ];
    if (view === "roles")
      return [
        {
          label: "Edit",
          icon: <Pencil aria-hidden="true" />,
          disabled: Boolean(row.isSystem),
          onClick: () => openEdit(row),
        },
        {
          label: "Archive",
          icon: <Archive aria-hidden="true" />,
          danger: true,
          disabled: Boolean(row.isSystem),
          onClick: () =>
            row._id && void done(service.archiveRole(row._id), "Role archived"),
        },
      ];
    if (view === "referrals")
      return [
        {
          label: "Edit",
          icon: <Pencil aria-hidden="true" />,
          onClick: () => openEdit(row),
        },
      ];
    if (view === "seo")
      return [
        {
          label: "Edit",
          icon: <Pencil aria-hidden="true" />,
          onClick: () => openEdit(row),
        },
        {
          label: row.active ? "Disable" : "Enable",
          danger: Boolean(row.active),
          onClick: () =>
            row._id &&
            void done(
              service.updateSeo(row._id, {
                active: !row.active,
              }),
              `SEO ${row.active ? "disabled" : "enabled"}`,
            ),
        },
      ];
    return [];
  };

  const rowName = (row: RecordItem) =>
    view === "coupons"
      ? String(row.code || "coupon")
      : view === "payments"
        ? String(row.merchantTransactionId || "payment")
        : view === "staff"
          ? staffName(row)
          : view === "audit"
            ? String(row.action || "entry")
            : view === "seo"
              ? String(row.pageKey || "page")
              : String(row.name || "record");

  const columnsByView: Record<
    AdminCommerceView,
    AquaTableColumn<RecordItem>[]
  > = {
    coupons: [
      {
        key: "code",
        header: "Code",
        wrap: true,
        render: (row) => (
          <span className="ni-cell-stack">
            <strong className="ni-mono">{row.code}</strong>
            {row.description && (
              <span className="ni-muted">{row.description}</span>
            )}
          </span>
        ),
        sortValue: (row) => String(row.code || "").toLowerCase(),
      },
      {
        key: "discount",
        header: "Discount",
        wrap: true,
        render: (row) => (
          <span className="ni-cell-stack">
            <span>
              {row.discountType === "percentage"
                ? `${row.discountValue}%`
                : money(row.discountValue)}
              {row.maxDiscount ? ` (max ${money(row.maxDiscount)})` : ""}
            </span>
            <span className="ni-muted">Min {money(row.minimumOrder)}</span>
          </span>
        ),
      },
      {
        key: "window",
        header: "Valid",
        render: (row) =>
          `${shortDate(row.startsAt)} – ${shortDate(row.endsAt)}`,
        sortValue: (row) => new Date(String(row.endsAt || 0)).getTime() || 0,
      },
      {
        key: "usage",
        header: "Used",
        align: "right",
        render: (row) => `${row.usageCount || 0} / ${row.usageLimit || "∞"}`,
        sortValue: (row) => Number(row.usageCount || 0),
      },
      {
        key: "status",
        header: "Status",
        render: (row) => <StatusChip value={row.status} />,
      },
    ],
    payments: [
      {
        key: "transaction",
        header: "Transaction",
        wrap: true,
        render: (row) => (
          <span className="ni-cell-stack">
            <strong className="ni-mono">{row.merchantTransactionId}</strong>
            {row.orderId && (
              <span className="ni-muted ni-mono">{row.orderId}</span>
            )}
          </span>
        ),
      },
      {
        key: "gateway",
        header: "Gateway",
        render: (row) => row.gateway || "—",
      },
      {
        key: "amount",
        header: "Amount",
        align: "right",
        render: (row) => <strong>{money(row.amount)}</strong>,
        sortValue: (row) => Number(row.amount || 0),
      },
      {
        key: "status",
        header: "Status",
        render: (row) => <StatusChip value={row.status} />,
      },
      {
        key: "created",
        header: "Created",
        render: (row) => shortDate(row.createdAt),
        sortValue: (row) => new Date(String(row.createdAt || 0)).getTime() || 0,
      },
    ],
    referrals: [
      {
        key: "name",
        header: "Campaign",
        render: (row) => <strong>{row.name}</strong>,
        sortValue: (row) => String(row.name || "").toLowerCase(),
      },
      {
        key: "rewards",
        header: "Rewards",
        render: (row) =>
          `${money(row.referrerReward)} referrer · ${money(row.referredReward)} friend`,
      },
      {
        key: "minimum",
        header: "Min. paid order",
        align: "right",
        render: (row) => money(row.minimumPaidOrder),
        sortValue: (row) => Number(row.minimumPaidOrder || 0),
      },
      {
        key: "delay",
        header: "Reward after",
        align: "right",
        render: (row) => `${row.rewardDelayDays || 0} days`,
        sortValue: (row) => Number(row.rewardDelayDays || 0),
      },
      {
        key: "status",
        header: "Status",
        render: (row) => <StatusChip value={row.status} />,
      },
    ],
    staff: [
      {
        key: "staff",
        header: "Staff",
        wrap: true,
        render: (row) => (
          <span className="ni-cell-stack">
            <strong>{staffName(row)}</strong>
            <span className="ni-muted">{row.email}</span>
          </span>
        ),
        sortValue: (row) => staffName(row).toLowerCase(),
      },
      {
        key: "role",
        header: "Role",
        render: (row) => row.roleRef?.name || "Legacy admin",
        sortValue: (row) => String(row.roleRef?.name || "").toLowerCase(),
      },
      {
        key: "status",
        header: "Status",
        render: (row) => <StatusChip value={row.status} />,
      },
    ],
    roles: [
      {
        key: "role",
        header: "Role",
        wrap: true,
        render: (row) => (
          <span className="ni-cell-stack">
            <strong>
              {row.name}
              {row.isSystem && (
                <span className="ni-chip nadm-system">System</span>
              )}
            </strong>
            <span className="ni-muted">
              {row.description || "No description"}
            </span>
          </span>
        ),
        sortValue: (row) => String(row.name || "").toLowerCase(),
      },
      {
        key: "permissions",
        header: "Permissions",
        align: "right",
        render: (row) => row.permissions?.length || 0,
        sortValue: (row) => row.permissions?.length || 0,
      },
      {
        key: "status",
        header: "Status",
        render: (row) => <StatusChip value={statusOf(row)} />,
      },
    ],
    seo: [
      {
        key: "page",
        header: "Page",
        wrap: true,
        render: (row) => (
          <span className="ni-cell-stack">
            <strong className="ni-mono">{row.pageKey}</strong>
            <span className="ni-muted ni-mono">{row.route}</span>
          </span>
        ),
        sortValue: (row) => String(row.pageKey || ""),
      },
      {
        key: "preview",
        header: "Search preview",
        wrap: true,
        headerClassName: "min-w-[20rem]",
        render: (row) => (
          <span className="nadm-serp">
            <strong>{row.title}</strong>
            <span className="nadm-serp-url">
              {row.canonicalUrl || row.route}
            </span>
            <span className="ni-muted">
              {row.description || "No description provided"}
            </span>
          </span>
        ),
      },
      {
        key: "social",
        header: "Social",
        render: (row) =>
          row.ogImage || row.twitterImage ? (
            <span className="ni-chip is-good">Configured</span>
          ) : (
            <span className="ni-chip">Default</span>
          ),
      },
      {
        key: "status",
        header: "Status",
        render: (row) => <StatusChip value={statusOf(row)} />,
      },
    ],
    audit: [
      {
        key: "date",
        header: "Date",
        render: (row) => dateTime(row.createdAt),
        sortValue: (row) => new Date(String(row.createdAt || 0)).getTime() || 0,
      },
      {
        key: "actor",
        header: "Actor",
        render: (row) => (
          <strong>{row.actorEmail || row.userId || "System"}</strong>
        ),
      },
      {
        key: "action",
        header: "Action",
        render: (row) => <span className="ni-mono">{row.action}</span>,
        sortValue: (row) => String(row.action || ""),
      },
      {
        key: "resource",
        header: "Resource",
        wrap: true,
        render: (row) => (
          <span className="ni-cell-stack">
            <span>{row.resourceType}</span>
            {row.resourceId && (
              <span className="ni-muted ni-mono nadm-id">{row.resourceId}</span>
            )}
          </span>
        ),
      },
    ],
  };

  const tableActions = (row: RecordItem): RowAction[] => rowActions(row);
  // Phone cards take the same actions (disabled ones are left out there).
  const phoneActions: AquaTableAction<RecordItem>[] = (
    view === "coupons"
      ? ["Edit", "Archive"]
      : view === "payments"
        ? ["Reconcile"]
        : view === "staff"
          ? ["Edit", "Status"]
          : view === "roles"
            ? ["Edit", "Archive"]
            : view === "referrals"
              ? ["Edit"]
              : view === "seo"
                ? ["Edit", "Status"]
                : []
  ).map((label, index) => ({
    label: label === "Status" ? "Enable / disable" : label,
    icon:
      label === "Edit" ? (
        <Pencil aria-hidden="true" />
      ) : label === "Archive" ? (
        <Archive aria-hidden="true" />
      ) : (
        <RefreshCw aria-hidden="true" />
      ),
    tone: label === "Archive" ? "danger" : undefined,
    onClick: (row: RecordItem) => {
      const item = tableActions(row)[index];
      if (item && !item.disabled) item.onClick();
    },
  }));

  const canEditRow = (row: RecordItem) =>
    view === "coupons" ||
    view === "staff" ||
    view === "referrals" ||
    view === "seo" ||
    (view === "roles" && !row.isSystem);

  const table = (
    <AquaGenericTable
      heading={view === "referrals" ? "Referral campaigns" : copy.title}
      subHeading={`${listed.length.toLocaleString("en-IN")}${
        filtered ? ` of ${rows.length.toLocaleString("en-IN")}` : ""
      } records${totalPages > 1 ? ` · page ${page} of ${totalPages}` : ""}`}
      columns={columnsByView[view]}
      data={listed}
      isLoading={loading}
      emptyMessage={
        rows.length ? "Nothing matches these filters" : "No records found."
      }
      emptyHint={rows.length ? "Change the search or the filters." : undefined}
      onRowClick={(row) => {
        if (canEditRow(row)) openEdit(row);
      }}
      actions={phoneActions.length ? phoneActions : undefined}
      rowFooter={
        view === "audit"
          ? undefined
          : (row) => (
              <RowActions name={rowName(row)} items={tableActions(row)} />
            )
      }
      getRowId={(row) => String(row._id || row.key || JSON.stringify(row))}
      pageSizeOptions={[10, 25, 50]}
    />
  );

  const pager = totalPages > 1 && (
    <nav className="ni-pager" aria-label={`${copy.title} pages`}>
      <button
        type="button"
        className="ni-icon-btn"
        aria-label="Previous page"
        disabled={page === 1 || loading}
        onClick={() => setPage(page - 1)}
      >
        <ChevronLeft aria-hidden="true" />
      </button>
      <span aria-live="polite">
        Page {page} of {totalPages}
      </span>
      <button
        type="button"
        className="ni-icon-btn"
        aria-label="Next page"
        disabled={page === totalPages || loading}
        onClick={() => setPage(page + 1)}
      >
        <ChevronRight aria-hidden="true" />
      </button>
    </nav>
  );

  const refreshButton = (
    <button
      type="button"
      className="ni-icon-btn"
      onClick={() => void load()}
      disabled={loading}
      aria-label={`Refresh ${copy.title.toLowerCase()}`}
      title="Refresh"
    >
      <RefreshCw
        aria-hidden="true"
        className={loading ? "ni-spin" : undefined}
      />
    </button>
  );

  const pill = (
    label: string,
    value: string,
    onChange: (value: string) => void,
    allLabel: string,
    options: string[],
  ) => (
    <label className={`ni-filter${value !== "all" ? " is-active" : ""}`}>
      <span className="ni-filter-label">{label}:</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="all">{allLabel}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option.charAt(0).toUpperCase() + option.slice(1)}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" />
    </label>
  );

  const filterBar = copy.search && (
    <div
      className="ni-filterbar"
      role="group"
      aria-label={`Find ${copy.title.toLowerCase()}`}
    >
      <label className="ni-search">
        <Search aria-hidden="true" />
        <input
          ref={searchRef}
          type="search"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder={copy.search}
          aria-label={`Search ${copy.title.toLowerCase()}`}
          aria-keyshortcuts="/"
        />
        {!searchText && <kbd aria-hidden="true">/</kbd>}
      </label>
      <div className="ni-filters">
        {view !== "audit" &&
          pill("Status", status, setStatus, "All statuses", statusOptions)}
        {view === "staff" &&
          pill("Role", role, setRole, "All roles", roleOptions)}
        {view === "audit" &&
          pill(
            "Resource",
            resource,
            setResource,
            "All resources",
            resourceOptions,
          )}
        {refreshButton}
      </div>
    </div>
  );

  // ---- referrals extras ---------------------------------------------------

  const pendingRewards = rewards.filter(
    (reward) => reward.status === "pending",
  );
  const referralStats = [
    {
      label: "Active campaigns",
      value: rows.filter((row) => row.status === "active").length,
      tone: "",
    },
    { label: "Referrals", value: secondary.length, tone: "" },
    {
      label: "Rewards pending",
      value: pendingRewards.length,
      tone: pendingRewards.length ? "is-warn" : "",
    },
  ];

  const referralsList = (
    <section className="nadm-list" aria-label="Referrals">
      {!secondary.length ? (
        <p className="nadm-empty">
          {loading ? "Loading records…" : "No referrals yet."}
        </p>
      ) : (
        <ul>
          {secondary.map((item, index) => (
            <li key={item._id || index}>
              <strong className="ni-mono">{item.code}</strong>
              <StatusChip value={item.status} />
              <span className="ni-muted">{shortDate(item.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  const rewardsList = (
    <section className="nadm-list" aria-label="Reward approvals">
      {!rewards.length ? (
        <p className="nadm-empty">
          {loading ? "Loading records…" : "No rewards yet."}
        </p>
      ) : (
        <ul>
          {rewards.map((reward, index) => (
            <li key={reward._id || index}>
              <strong>{money(reward.amount)}</strong>
              <StatusChip value={reward.status} />
              {reward.status === "pending" && (
                <span className="ni-row-actions">
                  <button
                    type="button"
                    className="ni-row-action"
                    onClick={() =>
                      void done(
                        service.setRewardStatus(
                          reward._id as string,
                          "approved",
                        ),
                        "Reward approved",
                      )
                    }
                  >
                    <Check aria-hidden="true" /> Approve
                  </button>
                  <button
                    type="button"
                    className="ni-row-action is-danger"
                    onClick={() =>
                      void done(
                        service.setRewardStatus(
                          reward._id as string,
                          "rejected",
                          "Rejected by administrator",
                        ),
                        "Reward rejected",
                      )
                    }
                  >
                    <X aria-hidden="true" /> Reject
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  // ---- payments extras ------------------------------------------------------

  const gateways = (
    <section className="nadm-card" aria-labelledby="nadm-gateways">
      <h2 id="nadm-gateways" className="nadm-card-title">
        Payment gateways
      </h2>
      {!secondary.length ? (
        <p className="nadm-empty">
          {loading ? "Loading records…" : "No gateways."}
        </p>
      ) : (
        <ul className="nadm-gateways">
          {secondary.map((gateway) => (
            <li key={gateway.key}>
              <div className="ni-cell-stack">
                <strong>
                  {gateway.displayName || gateway.key}{" "}
                  <span className="ni-muted ni-mono">{gateway.key}</span>
                </strong>
                <span className="ni-muted">
                  {gateway.methods?.join(", ") || "No public methods"} ·
                  priority {gateway.priority || 100} ·{" "}
                  {gateway.config?.mode || "production"}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(gateway.enabled)}
                className="nadm-switch"
                aria-label={`${gateway.displayName || gateway.key} enabled`}
                onClick={() =>
                  void done(
                    service.updateGateway(gateway.key, {
                      displayName: gateway.displayName,
                      enabled: !gateway.enabled,
                      priority: gateway.priority,
                      methods: gateway.methods,
                      config: gateway.config,
                    }),
                    `Gateway ${gateway.enabled ? "disabled" : "enabled"}`,
                  )
                }
              >
                <span className="nadm-switch-track" aria-hidden="true">
                  <span className="nadm-switch-thumb" />
                </span>
                {gateway.enabled ? "Enabled" : "Disabled"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <section className="ni" aria-labelledby="nadm-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nadm-title" className="ni-title">
            {copy.title}
          </h1>
          <p className="ni-lede">{copy.lede}</p>
        </div>
        <div className="ni-head-actions">
          {copy.create && (
            <button
              type="button"
              className="nui-pill-btn is-primary"
              onClick={openCreate}
            >
              <Plus aria-hidden="true" /> {copy.create} <kbd>N</kbd>
            </button>
          )}
        </div>
      </header>

      {view === "referrals" && (
        <>
          <ul className="ni-stats is-3" aria-label="Referral summary">
            {referralStats.map((stat) => (
              <li key={stat.label} className="ni-stat">
                <p className="ni-stat-label">{stat.label}</p>
                <p className={`ni-stat-value ${stat.tone}`}>
                  {loading && !rows.length
                    ? "…"
                    : stat.value.toLocaleString("en-IN")}
                </p>
              </li>
            ))}
          </ul>
          <div
            className="ni-filterbar"
            role="group"
            aria-label="Referral sections"
          >
            <div className="nui-segmented" role="group" aria-label="Show">
              {(
                [
                  { id: "campaigns", label: `Campaigns (${rows.length})` },
                  { id: "referrals", label: `Referrals (${secondary.length})` },
                  { id: "rewards", label: `Rewards (${rewards.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={section === tab.id}
                  onClick={() => setSection(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="ni-filters">{refreshButton}</div>
          </div>
          {section === "campaigns" && table}
          {section === "referrals" && referralsList}
          {section === "rewards" && rewardsList}
        </>
      )}

      {view !== "referrals" && (
        <>
          {filterBar}
          {table}
          {pager}
          {view === "payments" && gateways}
        </>
      )}

      <ResizableFloatingSidebar
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={commerceFormTitle(s)}
        widthStorageKey="aquacrm:admin-form-width"
        initialWidth={view === "roles" ? 720 : 640}
        minWidth={420}
        maxWidth={1040}
      >
        <div className="nadm-form">
          <CommerceAdminForm s={s} />
        </div>
      </ResizableFloatingSidebar>
    </section>
  );
}
