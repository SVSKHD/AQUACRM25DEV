import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { LiquidButton } from "../ui/liquid";
import type { CommerceAdminState } from "./useCommerceAdminScreen";

/** The create/edit form for roles, staff, coupons, referral campaigns and page SEO. Shared by the classic tab and the new UI screens. */
export function CommerceAdminForm({ s }: { s: CommerceAdminState }) {
  const {
    view,
    editing,
    secondary,
    permissions,
    nativeFormRef,
    setFormOpen,
    clearCommerceDraft,
    submitRole,
    submitStaff,
    submitCoupon,
    submitCampaign,
    submitSeo,
  } = s;
  const forms: Partial<Record<typeof view, ReactNode>> = {
    roles: (
      <form ref={nativeFormRef} className="commerce-form" onSubmit={submitRole}>
        <label>
          Name
          <input name="name" required defaultValue={editing?.name} />
        </label>
        <label>
          Description
          <textarea name="description" defaultValue={editing?.description} />
        </label>
        <fieldset>
          <legend>Permissions</legend>
          <div className="permission-grid">
            {permissions.map((permission) => (
              <label key={permission}>
                <input
                  type="checkbox"
                  name="permissions"
                  value={permission}
                  defaultChecked={editing?.permissions?.includes(permission)}
                />
                {permission}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="commerce-form-actions">
          <LiquidButton
            type="button"
            variant="soft"
            onClick={() => setFormOpen(false)}
          >
            Close
          </LiquidButton>
          <LiquidButton
            type="button"
            variant="danger"
            onClick={() => void clearCommerceDraft()}
          >
            Clear draft
          </LiquidButton>
          <LiquidButton variant="primary" type="submit">
            <Check />
            Save role
          </LiquidButton>
        </div>
      </form>
    ),
    staff: (
      <form
        ref={nativeFormRef}
        className="commerce-form commerce-form-columns"
        onSubmit={submitStaff}
      >
        <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-300">
          Draft auto-saves locally. Closing keeps your work.
        </p>
        <label>
          First name
          <input name="firstName" required defaultValue={editing?.firstName} />
        </label>
        <label>
          Last name
          <input name="lastName" defaultValue={editing?.lastName} />
        </label>
        {!editing && (
          <label>
            Email
            <input name="email" type="email" required />
          </label>
        )}
        <label>
          {editing ? "New password (optional)" : "Temporary password"}
          <input
            name="password"
            type="password"
            required={!editing}
            minLength={8}
          />
        </label>
        <label>
          Phone
          <input
            name="phone"
            inputMode="numeric"
            defaultValue={editing?.phone}
          />
        </label>
        <label>
          Role
          <select
            name="roleId"
            required
            defaultValue={editing?.roleRef?._id || ""}
          >
            <option value="">Select role</option>
            {secondary
              .filter((role) => role.isActive !== false)
              .map((role) => (
                <option key={role._id} value={role._id}>
                  {role.name}
                </option>
              ))}
          </select>
        </label>
        <div className="commerce-form-actions">
          <LiquidButton
            type="button"
            variant="soft"
            onClick={() => setFormOpen(false)}
          >
            Close
          </LiquidButton>
          <LiquidButton
            type="button"
            variant="danger"
            onClick={() => void clearCommerceDraft()}
          >
            Clear draft
          </LiquidButton>
          <LiquidButton variant="primary" type="submit">
            Save staff
          </LiquidButton>
        </div>
      </form>
    ),
    coupons: (
      <form
        ref={nativeFormRef}
        className="commerce-form commerce-form-columns"
        onSubmit={submitCoupon}
      >
        <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-300">
          Draft auto-saves locally. Closing keeps your work.
        </p>
        <label>
          Code
          <input name="code" required defaultValue={editing?.code} />
        </label>
        <label>
          Description
          <input name="description" defaultValue={editing?.description} />
        </label>
        <label>
          Discount type
          <select
            name="discountType"
            defaultValue={editing?.discountType || "percentage"}
          >
            <option value="percentage">Percentage</option>
            <option value="fixed">Fixed amount</option>
          </select>
        </label>
        <label>
          Discount value
          <input
            name="discountValue"
            type="number"
            min="0"
            required
            defaultValue={editing?.discountValue}
          />
        </label>
        <label>
          Minimum order
          <input
            name="minimumOrder"
            type="number"
            min="0"
            defaultValue={editing?.minimumOrder || 0}
          />
        </label>
        <label>
          Maximum discount
          <input
            name="maxDiscount"
            type="number"
            min="0"
            defaultValue={editing?.maxDiscount}
          />
        </label>
        <label>
          Starts at
          <input
            name="startsAt"
            type="datetime-local"
            defaultValue={editing?.startsAt?.slice?.(0, 16)}
          />
        </label>
        <label>
          Ends at
          <input
            name="endsAt"
            type="datetime-local"
            required
            defaultValue={editing?.endsAt?.slice?.(0, 16)}
          />
        </label>
        <label>
          Global limit
          <input
            name="usageLimit"
            type="number"
            min="1"
            defaultValue={editing?.usageLimit}
          />
        </label>
        <label>
          Per-user limit
          <input
            name="perUserLimit"
            type="number"
            min="1"
            defaultValue={editing?.perUserLimit || 1}
          />
        </label>
        <label>
          Status
          <select name="status" defaultValue={editing?.status || "active"}>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
          </select>
        </label>
        <div className="commerce-checks">
          <label>
            <input
              type="checkbox"
              name="firstOrderOnly"
              defaultChecked={editing?.firstOrderOnly}
            />
            First order only
          </label>
          <label>
            <input
              type="checkbox"
              name="stackable"
              defaultChecked={editing?.stackable}
            />
            Stackable
          </label>
        </div>
        <div className="commerce-form-actions">
          <LiquidButton
            type="button"
            variant="soft"
            onClick={() => setFormOpen(false)}
          >
            Close
          </LiquidButton>
          <LiquidButton
            type="button"
            variant="danger"
            onClick={() => void clearCommerceDraft()}
          >
            Clear draft
          </LiquidButton>
          <LiquidButton variant="primary" type="submit">
            Save coupon
          </LiquidButton>
        </div>
      </form>
    ),
    referrals: (
      <form
        ref={nativeFormRef}
        className="commerce-form commerce-form-columns"
        onSubmit={submitCampaign}
      >
        <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-300">
          Draft auto-saves locally. Closing keeps your work.
        </p>
        <label>
          Name
          <input name="name" required defaultValue={editing?.name} />
        </label>
        <label>
          Referrer reward
          <input
            name="referrerReward"
            type="number"
            min="0"
            required
            defaultValue={editing?.referrerReward}
          />
        </label>
        <label>
          Referred reward
          <input
            name="referredReward"
            type="number"
            min="0"
            required
            defaultValue={editing?.referredReward}
          />
        </label>
        <label>
          Minimum paid order
          <input
            name="minimumPaidOrder"
            type="number"
            min="0"
            required
            defaultValue={editing?.minimumPaidOrder}
          />
        </label>
        <label>
          Reward delay (days)
          <input
            name="rewardDelayDays"
            type="number"
            min="0"
            defaultValue={editing?.rewardDelayDays || 0}
          />
        </label>
        <label>
          Status
          <select name="status" defaultValue={editing?.status || "active"}>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="ended">Ended</option>
          </select>
        </label>
        <div className="commerce-form-actions">
          <LiquidButton
            type="button"
            variant="soft"
            onClick={() => setFormOpen(false)}
          >
            Close
          </LiquidButton>
          <LiquidButton
            type="button"
            variant="danger"
            onClick={() => void clearCommerceDraft()}
          >
            Clear draft
          </LiquidButton>
          <LiquidButton variant="primary" type="submit">
            Save campaign
          </LiquidButton>
        </div>
      </form>
    ),
    seo: (
      <form
        ref={nativeFormRef}
        className="commerce-form commerce-form-columns seo-form"
        onSubmit={submitSeo}
      >
        <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-300">
          Draft auto-saves locally. Closing keeps your work.
        </p>
        <label>
          Page key
          <input
            name="pageKey"
            required
            pattern="[a-z0-9._-]+"
            defaultValue={editing?.pageKey}
          />
        </label>
        <label>
          Route
          <input
            name="route"
            required
            placeholder="/shop"
            defaultValue={editing?.route}
          />
        </label>
        <label className="seo-wide">
          SEO title <small>{String(editing?.title || "").length}/120</small>
          <input
            name="title"
            required
            maxLength={120}
            defaultValue={editing?.title}
          />
        </label>
        <label className="seo-wide">
          Meta description{" "}
          <small>{String(editing?.description || "").length}/500</small>
          <textarea
            name="description"
            maxLength={500}
            rows={3}
            defaultValue={editing?.description}
          />
        </label>
        <label className="seo-wide">
          Keywords, comma separated
          <textarea
            name="keywords"
            rows={2}
            defaultValue={editing?.keywords?.join(", ")}
          />
        </label>
        <label className="seo-wide">
          Canonical URL
          <input
            name="canonicalUrl"
            type="url"
            placeholder="https://aquakart.co.in/shop"
            defaultValue={editing?.canonicalUrl}
          />
        </label>
        <label>
          Robots
          <input
            name="robots"
            defaultValue={editing?.robots || "index,follow"}
          />
        </label>
        <label>
          Open Graph image
          <input name="ogImage" type="url" defaultValue={editing?.ogImage} />
        </label>
        <label>
          Open Graph title
          <input
            name="ogTitle"
            maxLength={120}
            defaultValue={editing?.ogTitle}
          />
        </label>
        <label>
          Open Graph description
          <textarea
            name="ogDescription"
            maxLength={500}
            defaultValue={editing?.ogDescription}
          />
        </label>
        <label>
          Twitter title
          <input
            name="twitterTitle"
            maxLength={120}
            defaultValue={editing?.twitterTitle}
          />
        </label>
        <label>
          Twitter image
          <input
            name="twitterImage"
            type="url"
            defaultValue={editing?.twitterImage}
          />
        </label>
        <label className="seo-wide">
          Twitter description
          <textarea
            name="twitterDescription"
            maxLength={500}
            defaultValue={editing?.twitterDescription}
          />
        </label>
        <label className="seo-wide">
          JSON-LD schema
          <textarea
            name="schemaJson"
            rows={10}
            spellCheck={false}
            defaultValue={
              editing?.schemaJson
                ? JSON.stringify(editing.schemaJson, null, 2)
                : ""
            }
          />
        </label>
        <label className="seo-active">
          <input
            type="checkbox"
            name="active"
            defaultChecked={editing?.active !== false}
          />{" "}
          Publish this SEO configuration
        </label>
        <div className="commerce-form-actions">
          <LiquidButton
            type="button"
            variant="soft"
            onClick={() => setFormOpen(false)}
          >
            Close
          </LiquidButton>
          <LiquidButton
            type="button"
            variant="danger"
            onClick={() => void clearCommerceDraft()}
          >
            Clear draft
          </LiquidButton>
          <LiquidButton variant="primary" type="submit">
            <Check /> Save SEO
          </LiquidButton>
        </div>
      </form>
    ),
  };
  return <>{forms[view] ?? null}</>;
}
