/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "../Toast";
import { commerceAdminService as service } from "../../services/commerceAdminService";
import { usePersistentNativeFormDraft } from "../../hooks/usePersistentNativeFormDraft";

export type CommerceAdminView =
  | "roles"
  | "staff"
  | "coupons"
  | "referrals"
  | "payments"
  | "audit"
  | "seo";
export type RecordItem = Record<string, any> & { _id?: string };

export const unwrap = (response: any): RecordItem[] =>
  response?.data?.data || [];
export const money = (value: unknown) =>
  `₹${Number(value || 0).toLocaleString("en-IN")}`;
export const date = (value: unknown) =>
  value ? new Date(String(value)).toLocaleDateString("en-IN") : "—";
export const withoutEmpty = (value: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(value).filter(
      ([, item]) => item !== "" && item !== undefined,
    ),
  );

export function useCommerceAdminScreen(view: CommerceAdminView) {
  const { showToast } = useToast();
  const [rows, setRows] = useState<RecordItem[]>([]);
  const [secondary, setSecondary] = useState<RecordItem[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [editing, setEditing] = useState<RecordItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [search, setSearch] = useState("");
  const nativeFormRef = useRef<HTMLFormElement>(null);
  const nativeDraft = usePersistentNativeFormDraft({
    key: `commerce-admin:${view}:${editing?._id || "create"}`,
    formRef: nativeFormRef,
    enabled: formOpen,
  });

  const load = useCallback(async () => {
    setLoading(true);
    const calls: Record<CommerceAdminView, () => Promise<any[]>> = {
      roles: async () => Promise.all([service.roles(), service.permissions()]),
      staff: async () => Promise.all([service.staff(), service.roles()]),
      coupons: async () => [await service.coupons(page)],
      referrals: async () =>
        Promise.all([
          service.campaigns(),
          service.referrals(),
          service.rewards(),
        ]),
      payments: async () =>
        Promise.all([service.payments(page), service.gateways()]),
      audit: async () => [await service.auditLogs()],
      seo: async () => [await service.seo(page, search)],
    };
    try {
      const result = await calls[view]();
      const failure = result.find((item: any) => item?.error);
      if (failure) throw new Error(failure.error);
      setRows(unwrap(result[0]));
      setSecondary(unwrap(result[1]));
      if (view === "roles")
        setPermissions((result[1]?.data?.data || []) as string[]);
      if (view === "referrals")
        setPermissions(unwrap(result[2]).map((item) => JSON.stringify(item)));
      setTotalPages(result[0]?.data?.pagination?.totalPages || 1);
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : "Unable to load administration data",
        "error",
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, showToast, view]);

  useEffect(() => {
    setPage(1);
    setEditing(null);
    setFormOpen(false);
  }, [view]);
  useEffect(() => {
    void load();
  }, [load]);

  const done = async (request: Promise<any>, message: string) => {
    const response = await request;
    if (response.error) {
      const details = Array.isArray(response.errors)
        ? response.errors
            .map((item: any) =>
              [item?.field, item?.message].filter(Boolean).join(": "),
            )
            .filter(Boolean)
        : [];
      showToast(
        [response.error, ...details]
          .filter((item, index, items) => item && items.indexOf(item) === index)
          .join(" • "),
        "error",
      );
      return false;
    }
    showToast(message, "success");
    setEditing(null);
    setFormOpen(false);
    await load();
    return true;
  };

  const finishFormSave = async (request: Promise<any>, message: string) => {
    const saved = await done(request, message);
    if (saved) await nativeDraft.clearDraft();
  };

  const clearCommerceDraft = async () => {
    await nativeDraft.clearDraftAndReset();
    showToast("Form draft cleared", "success");
  };

  const submitRole = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = {
      name: data.get("name"),
      description: data.get("description"),
      permissions: data.getAll("permissions"),
    };
    void finishFormSave(
      editing?._id
        ? service.updateRole(editing._id, body)
        : service.createRole(body),
      editing ? "Role updated" : "Role created",
    );
  };

  const submitStaff = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (!data.password) delete data.password;
    void finishFormSave(
      editing?._id
        ? service.updateStaff(editing._id, withoutEmpty(data))
        : service.createStaff(withoutEmpty(data)),
      editing ? "Staff updated" : "Staff created",
    );
  };

  const submitCoupon = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const raw = Object.fromEntries(new FormData(event.currentTarget));
    const body = withoutEmpty({
      ...raw,
      discountValue: Number(raw.discountValue),
      minimumOrder: Number(raw.minimumOrder || 0),
      maxDiscount: raw.maxDiscount ? Number(raw.maxDiscount) : undefined,
      usageLimit: raw.usageLimit ? Number(raw.usageLimit) : undefined,
      perUserLimit: Number(raw.perUserLimit || 1),
      firstOrderOnly: raw.firstOrderOnly === "on",
      stackable: raw.stackable === "on",
    });
    void finishFormSave(
      editing?._id
        ? service.updateCoupon(editing._id, body)
        : service.createCoupon(body),
      editing ? "Coupon updated" : "Coupon created",
    );
  };

  const submitCampaign = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const raw = Object.fromEntries(new FormData(event.currentTarget));
    const body = {
      ...raw,
      referrerReward: Number(raw.referrerReward),
      referredReward: Number(raw.referredReward),
      minimumPaidOrder: Number(raw.minimumPaidOrder),
      rewardDelayDays: Number(raw.rewardDelayDays),
    };
    void finishFormSave(
      editing?._id
        ? service.updateCampaign(editing._id, body)
        : service.createCampaign(body),
      editing ? "Campaign updated" : "Campaign created",
    );
  };

  const submitSeo = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const raw = Object.fromEntries(new FormData(event.currentTarget));
    let schemaJson = null;
    if (String(raw.schemaJson || "").trim()) {
      try {
        schemaJson = JSON.parse(String(raw.schemaJson));
      } catch {
        showToast("Schema JSON must contain valid JSON", "error");
        return;
      }
    }
    const body = {
      pageKey: String(raw.pageKey || "")
        .trim()
        .toLowerCase(),
      route: raw.route,
      title: raw.title,
      description: raw.description,
      keywords: String(raw.keywords || "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      canonicalUrl: raw.canonicalUrl,
      robots: raw.robots,
      ogTitle: raw.ogTitle,
      ogDescription: raw.ogDescription,
      ogImage: raw.ogImage,
      twitterTitle: raw.twitterTitle,
      twitterDescription: raw.twitterDescription,
      twitterImage: raw.twitterImage,
      schemaJson,
      active: raw.active === "on",
    };
    void finishFormSave(
      editing?._id
        ? service.updateSeo(editing._id, body)
        : service.createSeo(body),
      editing ? "SEO configuration updated" : "SEO configuration created",
    );
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (record: RecordItem) => {
    setEditing(record);
    setFormOpen(true);
  };

  return {
    view,
    service,
    showToast,
    rows,
    setRows,
    secondary,
    setSecondary,
    permissions,
    setPermissions,
    loading,
    setLoading,
    page,
    setPage,
    totalPages,
    setTotalPages,
    editing,
    setEditing,
    formOpen,
    setFormOpen,
    search,
    setSearch,
    nativeFormRef,
    nativeDraft,
    load,
    done,
    finishFormSave,
    clearCommerceDraft,
    submitRole,
    submitStaff,
    submitCoupon,
    submitCampaign,
    submitSeo,
    openCreate,
    openEdit,
  };
}

export type CommerceAdminState = ReturnType<typeof useCommerceAdminScreen>;

/** Title of the create/edit form for the current view (same texts as classic). */
export function commerceFormTitle(s: CommerceAdminState): string {
  const { view, editing } = s;
  if (view === "roles") return editing ? "Edit role" : "New role";
  if (view === "staff") return editing ? "Edit staff" : "New staff";
  if (view === "coupons")
    return editing ? `Edit ${editing.code}` : "New coupon";
  if (view === "referrals") return editing ? "Edit campaign" : "New campaign";
  if (view === "seo")
    return editing ? `Edit ${editing.pageKey}` : "New page SEO";
  return "";
}
