import { useCallback, useEffect, useState } from "react";
import { useToast } from "../Toast";
import { type PreInvoiceAccess } from "../../hooks/usePreInvoiceAccess";
import {
  preInvoicesService,
  type Pagination,
  type PreInvoiceWithLink,
} from "../../services/preInvoicesService";
import { paymentLinksService } from "../../services/paymentLinksService";
import {
  preInvoiceRowLinkAction,
  PRE_INVOICE_STATUSES,
  type PreInvoice,
} from "../../utils/preInvoice";
import {
  paymentLinkErrorMessage,
  type PaymentLinkState,
} from "../../utils/paymentLink";

// Pre-invoices: payable documents (AQPI|…) the customer pays online through a
// payment link; the backend creates the final invoice after payment.

export const PAGE_SIZE = 20;

export const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  ...PRE_INVOICE_STATUSES.map((status) => ({ value: status, label: status })),
];

/** undefined → still loading; null → no link. */
export type LinkMap = Record<string, PaymentLinkState | null | undefined>;

export type FormState = {
  preInvoice: PreInvoice | null;
  link: PaymentLinkState | null;
} | null;

/**
 * State, loading, paging, link look-ups and row actions of the Pre-invoices
 * screen, shared by the classic PreInvoicesTab and the new UI.
 */
export function usePreInvoicesScreen({
  access,
  openId,
  onOpenHandled,
}: {
  access: PreInvoiceAccess;
  openId?: string | null;
  onOpenHandled?: () => void;
}) {
  const { showToast } = useToast();
  const [items, setItems] = useState<PreInvoice[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [links, setLinks] = useState<LinkMap>({});
  const [form, setForm] = useState<FormState>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detailKey, setDetailKey] = useState(0);
  // Rows with a WhatsApp send in flight (stops double clicks).
  const [sending, setSending] = useState<ReadonlySet<string>>(new Set());

  const canLinks = access.canManageLinks === true;

  const load = useCallback(async () => {
    setLoading(true);
    const response = await preInvoicesService.list({
      page,
      limit: PAGE_SIZE,
      status: status === "all" ? undefined : status,
      search: search.trim() || undefined,
    });
    setLoading(false);
    if (response.error || !response.data) {
      setLoadError(response.error || "Couldn't load pre-invoices.");
      return;
    }
    setLoadError(null);
    setItems(response.data.items);
    setPagination(response.data.pagination);
  }, [page, status, search]);

  useEffect(() => {
    void load();
  }, [load]);

  // Link state isn't in the list response: fetch it for this page only.
  useEffect(() => {
    if (!canLinks || !items.length) return;
    let active = true;
    setLinks(Object.fromEntries(items.map((item) => [item._id, undefined])));
    void Promise.all(
      items.map(async (item) => {
        const response = await paymentLinksService.get("pre_invoice", item._id);
        return [
          item._id,
          response.error ? null : (response.data ?? null),
        ] as const;
      }),
    ).then((entries) => {
      if (active) setLinks(Object.fromEntries(entries));
    });
    return () => {
      active = false;
    };
  }, [items, canLinks]);

  useEffect(() => {
    if (!openId) return;
    setDetailId(openId);
    onOpenHandled?.();
  }, [openId, onOpenHandled]);

  const handleSaved = (result: PreInvoiceWithLink, created: boolean) => {
    setForm(null);
    showToast(
      `${result.preInvoice.preInvoiceNo} ${created ? "created" : "saved"}`,
      "success",
    );
    setDetailId(result.preInvoice._id);
    setDetailKey((key) => key + 1);
    void load();
  };

  const sendLink = async (row: PreInvoice) => {
    const action = preInvoiceRowLinkAction(row, links[row._id]);
    if (!action || sending.has(row._id)) return;
    setSending((current) => new Set(current).add(row._id));
    const done = () =>
      setSending((current) => {
        const next = new Set(current);
        next.delete(row._id);
        return next;
      });
    if (action === "send") {
      const response = await paymentLinksService.send("pre_invoice", row._id);
      done();
      if (response.error) {
        showToast(paymentLinkErrorMessage(response), "error");
        return;
      }
      showToast(
        `Payment link for ${row.preInvoiceNo} sent to ${row.customerDetails.name} on WhatsApp`,
        "success",
      );
      if (response.data?.link)
        setLinks((current) => ({ ...current, [row._id]: response.data!.link }));
      return;
    }
    const response = await paymentLinksService.create("pre_invoice", row._id);
    done();
    if (response.error || !response.data) {
      showToast(paymentLinkErrorMessage(response), "error");
      return;
    }
    setLinks((current) => ({ ...current, [row._id]: response.data!.link }));
    if (response.data.customerNotification === "queued")
      showToast(
        `Payment link for ${row.preInvoiceNo} created and sent to ${row.customerDetails.name} on WhatsApp`,
        "success",
      );
    else
      showToast(
        `Payment link for ${row.preInvoiceNo} created, but it wasn't sent on WhatsApp${
          response.data.customerNotification === "not_configured"
            ? " (template not set up on the server)"
            : ""
        }. Open it to share the link.`,
        "info",
      );
  };

  const applySearch = () => {
    setPage(1);
    setSearch(searchInput);
  };

  const openDetail = (id: string) => {
    setDetailId(id);
    setDetailKey((key) => key + 1);
  };

  return {
    showToast,
    items,
    setItems,
    pagination,
    setPagination,
    page,
    setPage,
    status,
    setStatus,
    searchInput,
    setSearchInput,
    search,
    setSearch,
    loading,
    setLoading,
    loadError,
    setLoadError,
    links,
    setLinks,
    form,
    setForm,
    detailId,
    setDetailId,
    detailKey,
    setDetailKey,
    sending,
    setSending,
    canLinks,
    load,
    handleSaved,
    sendLink,
    applySearch,
    openDetail,
  };
}

export type PreInvoicesScreen = ReturnType<typeof usePreInvoicesScreen>;
