import { Pencil, Plus, RefreshCw, Shield, Trash2 } from "lucide-react";
import TabInnerContent from "../Layout/tabInnerlayout";
import {
  date,
  money,
  commerceFormTitle,
  useCommerceAdminScreen,
  type CommerceAdminView,
} from "./useCommerceAdminScreen";
import { CommerceAdminForm } from "./CommerceAdminForms";

export type { CommerceAdminView } from "./useCommerceAdminScreen";

function Status({ value }: { value: unknown }) {
  const label = String(value || "unknown");
  return (
    <span className={`commerce-status commerce-status-${label.toLowerCase()}`}>
      {label}
    </span>
  );
}

function Empty({ loading }: { loading: boolean }) {
  return (
    <div className="commerce-empty">
      {loading ? "Loading records…" : "No records found."}
    </div>
  );
}

function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="commerce-panel">
      <div className="commerce-panel-head">
        <h3>{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function CommerceAdminTab({
  view,
}: {
  view: CommerceAdminView;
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
    setEditing,
    formOpen,
    setFormOpen,
    search,
    setSearch,
    load,
    done,
  } = s;
  const formPanel = formOpen && (
    <Panel title={commerceFormTitle(s)}>
      <CommerceAdminForm s={s} />
    </Panel>
  );
  const pager = totalPages > 1 && (
    <div className="commerce-pager">
      <button disabled={page === 1} onClick={() => setPage(page - 1)}>
        Previous
      </button>
      <span>
        Page {page} of {totalPages}
      </span>
      <button disabled={page === totalPages} onClick={() => setPage(page + 1)}>
        Next
      </button>
    </div>
  );
  const add = (label: string) => (
    <button
      className="commerce-primary"
      onClick={() => {
        setEditing(null);
        setFormOpen(true);
      }}
    >
      <Plus />
      {label}
    </button>
  );

  const roleView = (
    <>
      <Panel title="Roles" action={add("Create role")}>
        {!rows.length ? (
          <Empty loading={loading} />
        ) : (
          <div className="commerce-grid">
            {rows.map((role) => (
              <article className="commerce-card" key={role._id}>
                <div>
                  <h4>{role.name}</h4>
                  <p>{role.description || "No description"}</p>
                </div>
                <Status
                  value={role.isActive === false ? "archived" : "active"}
                />
                <small>{role.permissions?.length || 0} permissions</small>
                <div className="commerce-actions">
                  <button
                    disabled={role.isSystem}
                    onClick={() => {
                      setEditing(role);
                      setFormOpen(true);
                    }}
                  >
                    <Pencil />
                    Edit
                  </button>
                  <button
                    disabled={role.isSystem}
                    onClick={() =>
                      role._id &&
                      void done(service.archiveRole(role._id), "Role archived")
                    }
                  >
                    <Trash2 />
                    Archive
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </Panel>
      {formPanel}
    </>
  );

  const staffView = (
    <>
      <Panel title="Staff" action={add("Create staff")}>
        {!rows.length ? (
          <Empty loading={loading} />
        ) : (
          <div className="commerce-table-wrap">
            <table className="commerce-table">
              <thead>
                <tr>
                  <th>Staff</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((staff) => (
                  <tr key={staff._id}>
                    <td>
                      <strong>
                        {[staff.firstName, staff.lastName]
                          .filter(Boolean)
                          .join(" ") || "Unnamed"}
                      </strong>
                      <small>{staff.email}</small>
                    </td>
                    <td>{staff.roleRef?.name || "Legacy admin"}</td>
                    <td>
                      <Status value={staff.status} />
                    </td>
                    <td>
                      <div className="commerce-actions">
                        <button
                          onClick={() => {
                            setEditing(staff);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil />
                          Edit
                        </button>
                        <button
                          onClick={() =>
                            staff._id &&
                            void done(
                              service.setStaffStatus(
                                staff._id,
                                staff.status === "active"
                                  ? "disabled"
                                  : "active",
                              ),
                              "Staff status updated",
                            )
                          }
                        >
                          {staff.status === "active" ? "Disable" : "Enable"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {formPanel}
    </>
  );

  const couponView = (
    <>
      <Panel title="Coupons" action={add("Create coupon")}>
        {!rows.length ? (
          <Empty loading={loading} />
        ) : (
          <div className="commerce-table-wrap">
            <table className="commerce-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Discount</th>
                  <th>Window</th>
                  <th>Usage</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((coupon) => (
                  <tr key={coupon._id}>
                    <td>
                      <strong>{coupon.code}</strong>
                      <small>{coupon.description}</small>
                    </td>
                    <td>
                      {coupon.discountType === "percentage"
                        ? `${coupon.discountValue}%`
                        : money(coupon.discountValue)}
                      <small>Min {money(coupon.minimumOrder)}</small>
                    </td>
                    <td>
                      {date(coupon.startsAt)} – {date(coupon.endsAt)}
                    </td>
                    <td>
                      {coupon.usageCount || 0} / {coupon.usageLimit || "∞"}
                    </td>
                    <td>
                      <Status value={coupon.status} />
                    </td>
                    <td>
                      <div className="commerce-actions">
                        <button
                          onClick={() => {
                            setEditing(coupon);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil />
                          Edit
                        </button>
                        <button
                          disabled={coupon.status === "archived"}
                          onClick={() =>
                            coupon._id &&
                            void done(
                              service.archiveCoupon(coupon._id),
                              "Coupon archived",
                            )
                          }
                        >
                          <Trash2 />
                          Archive
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pager}
      </Panel>
      {formPanel}
    </>
  );

  const referralView = (
    <>
      <Panel title="Referral campaigns" action={add("Create campaign")}>
        {!rows.length ? (
          <Empty loading={loading} />
        ) : (
          <div className="commerce-grid">
            {rows.map((campaign) => (
              <article className="commerce-card" key={campaign._id}>
                <div>
                  <h4>{campaign.name}</h4>
                  <p>
                    Referrer {money(campaign.referrerReward)} · Friend{" "}
                    {money(campaign.referredReward)}
                  </p>
                </div>
                <Status value={campaign.status} />
                <small>
                  Minimum paid order {money(campaign.minimumPaidOrder)} ·{" "}
                  {campaign.rewardDelayDays || 0} day delay
                </small>
                <button
                  onClick={() => {
                    setEditing(campaign);
                    setFormOpen(true);
                  }}
                >
                  <Pencil />
                  Edit
                </button>
              </article>
            ))}
          </div>
        )}
      </Panel>
      {formPanel}
      <Panel title={`Referrals (${secondary.length})`}>
        <div className="commerce-list">
          {secondary.slice(0, 5).map((item) => (
            <div key={item._id}>
              <strong>{item.code}</strong>
              <Status value={item.status} />
              <small>{date(item.createdAt)}</small>
            </div>
          ))}
        </div>
      </Panel>
      <Panel title="Reward approvals">
        <div className="commerce-list">
          {permissions.slice(0, 5).map((raw) => {
            const reward = JSON.parse(raw);
            return (
              <div key={reward._id}>
                <strong>{money(reward.amount)}</strong>
                <Status value={reward.status} />
                <span className="commerce-actions">
                  {reward.status === "pending" && (
                    <>
                      <button
                        onClick={() =>
                          void done(
                            service.setRewardStatus(reward._id, "approved"),
                            "Reward approved",
                          )
                        }
                      >
                        Approve
                      </button>
                      <button
                        onClick={() =>
                          void done(
                            service.setRewardStatus(
                              reward._id,
                              "rejected",
                              "Rejected by administrator",
                            ),
                            "Reward rejected",
                          )
                        }
                      >
                        Reject
                      </button>
                    </>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </Panel>
    </>
  );

  const paymentView = (
    <>
      <Panel
        title="Payment attempts"
        action={
          <button onClick={() => void load()}>
            <RefreshCw />
            Refresh
          </button>
        }
      >
        {!rows.length ? (
          <Empty loading={loading} />
        ) : (
          <div className="commerce-table-wrap">
            <table className="commerce-table">
              <thead>
                <tr>
                  <th>Transaction</th>
                  <th>Gateway</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((payment) => (
                  <tr key={payment._id}>
                    <td>
                      <strong>{payment.merchantTransactionId}</strong>
                      <small>{payment.orderId}</small>
                    </td>
                    <td>{payment.gateway}</td>
                    <td>{money(payment.amount)}</td>
                    <td>
                      <Status value={payment.status} />
                    </td>
                    <td>{date(payment.createdAt)}</td>
                    <td>
                      <button
                        onClick={() =>
                          payment._id &&
                          void done(
                            service.reconcilePayment(payment._id),
                            "Payment reconciled",
                          )
                        }
                      >
                        <RefreshCw />
                        Reconcile
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pager}
      </Panel>
      <Panel title="Payment gateways">
        <div className="commerce-grid">
          {secondary.map((gateway) => (
            <article className="commerce-card" key={gateway.key}>
              <div>
                <h4>{gateway.displayName || gateway.key}</h4>
                <p>{gateway.methods?.join(", ") || "No public methods"}</p>
              </div>
              <Status value={gateway.enabled ? "enabled" : "disabled"} />
              <small>
                Priority {gateway.priority || 100} ·{" "}
                {gateway.config?.mode || "production"}
              </small>
              <button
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
                {gateway.enabled ? "Disable" : "Enable"}
              </button>
            </article>
          ))}
        </div>
      </Panel>
    </>
  );

  const auditView = (
    <Panel title="Audit log" action={<Shield />}>
      {!rows.length ? (
        <Empty loading={loading} />
      ) : (
        <div className="commerce-table-wrap">
          <table className="commerce-table">
            <thead>
              <tr>
                <th>Action</th>
                <th>Resource</th>
                <th>Actor</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((log) => (
                <tr key={log._id}>
                  <td>
                    <strong>{log.action}</strong>
                  </td>
                  <td>
                    {log.resourceType}
                    <small>{log.resourceId}</small>
                  </td>
                  <td>{log.actorEmail || log.userId || "System"}</td>
                  <td>{date(log.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );

  const seoView = (
    <>
      <Panel title="Page SEO" action={add("Create page SEO")}>
        <div className="seo-toolbar">
          <label>
            <span className="sr-only">Search SEO pages</span>
            <input
              value={search}
              onChange={(event) => {
                setPage(1);
                setSearch(event.target.value);
              }}
              placeholder="Search page key, route or title"
            />
          </label>
          <button onClick={() => void load()}>
            <RefreshCw /> Refresh
          </button>
        </div>
        {!rows.length ? (
          <Empty loading={loading} />
        ) : (
          <div className="commerce-table-wrap">
            <table className="commerce-table seo-table">
              <thead>
                <tr>
                  <th>Page</th>
                  <th>Search preview</th>
                  <th>Social</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((seo) => (
                  <tr key={seo._id}>
                    <td>
                      <strong>{seo.pageKey}</strong>
                      <small>{seo.route}</small>
                    </td>
                    <td>
                      <div className="seo-serp-preview">
                        <strong>{seo.title}</strong>
                        <small>{seo.canonicalUrl || seo.route}</small>
                        <p>{seo.description || "No description provided"}</p>
                      </div>
                    </td>
                    <td>
                      {seo.ogImage || seo.twitterImage
                        ? "Configured"
                        : "Default"}
                    </td>
                    <td>
                      <Status value={seo.active ? "active" : "disabled"} />
                    </td>
                    <td>
                      <div className="commerce-actions">
                        <button
                          onClick={() => {
                            setEditing(seo);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil /> Edit
                        </button>
                        <button
                          onClick={() =>
                            seo._id &&
                            void done(
                              service.updateSeo(seo._id, {
                                active: !seo.active,
                              }),
                              `SEO ${seo.active ? "disabled" : "enabled"}`,
                            )
                          }
                        >
                          {seo.active ? "Disable" : "Enable"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pager}
      </Panel>
      {formPanel}
    </>
  );

  const views = {
    roles: roleView,
    staff: staffView,
    coupons: couponView,
    referrals: referralView,
    payments: paymentView,
    audit: auditView,
    seo: seoView,
  };
  return (
    <TabInnerContent
      title="Commerce Admin"
      description="Manage access, promotions, referrals and secure payment operations"
    >
      <div className="commerce-admin">{views[view]}</div>
    </TabInnerContent>
  );
}
