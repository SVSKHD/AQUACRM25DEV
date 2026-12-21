import { useEffect, useMemo, useState } from "react";
import { whatsappCrmService } from "../../services/apiService";
import { useToast } from "../Toast";
import { usePersistentFormDraft } from "../../hooks/usePersistentFormDraft";
import { extractArrayPayload } from "../../utils/apiPayload";
import type { WhatsAppTemplate } from "../../services/notify";
import {
  EMPTY_SELECTION,
  fillVariables,
  renderTemplate,
  selectionError,
  type TemplateSelection,
} from "../modular/notifications/templateUtils";

export type ConversationStatus = "open" | "closed" | "archived";

export type ConversationLead = {
  _id?: string;
  id?: string;
  contact_name?: string;
  phone?: string;
  email?: string;
  status?: string;
  score?: number;
  score_band?: string;
  qualification?: {
    locality?: string;
    pincode?: string;
    product_interest?: string;
    water_source?: string;
    hardness_ppm?: number;
    recommended_product_name?: string;
  };
  next_follow_up?: string | null;
};

export type Conversation = {
  _id: string;
  id?: string;
  phone_normalized: string;
  wa_id?: string;
  contact_name?: string;
  lead_id?: ConversationLead | string | null;
  customer_id?: string;
  customer_type?: string;
  status: ConversationStatus;
  unread_count?: number;
  last_message_at?: string | null;
  last_message_direction?: "inbound" | "outbound" | "";
  last_message_preview?: string;
  last_inbound_at?: string | null;
  last_outbound_at?: string | null;
  tags?: string[];
};

export type Message = {
  _id: string;
  direction: "inbound" | "outbound";
  provider?: string;
  provider_status?: string;
  phone_normalized?: string;
  message_type?: string;
  text?: string;
  template_id?: string;
  occurred_at?: string;
  status_history?: Array<{ status?: string; at?: string }>;
  quotation_id?: {
    _id?: string;
    quotationNo?: string;
    status?: string;
    totalAmount?: number;
  } | null;
};

export const unwrapList = <T>(data: unknown): T[] =>
  extractArrayPayload<T>(data);

/** Responses are either the payload itself or wrapped as `{ data }`. */
export const unwrapData = (data: unknown, preferInner: "nullish" | "falsy") => {
  const inner = (data as { data?: unknown } | null | undefined)?.data;
  return preferInner === "nullish" ? (inner ?? data) : inner || data;
};

export const withId = (item: Conversation): Conversation => ({
  ...item,
  _id: item._id || (item.id as string),
});

export const formatDateTime = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      });
};

export const leadFromConversation = (conversation?: Conversation | null) =>
  conversation &&
  conversation.lead_id &&
  typeof conversation.lead_id === "object"
    ? conversation.lead_id
    : null;

export type TemplateDraft = {
  selection?: TemplateSelection;
  previewText?: string;
  /** Legacy draft fields (raw template ID + comma separated variables). */
  templateId?: string;
  variablesText?: string;
};

export const selectionFromDraft = (draft: TemplateDraft): TemplateSelection => {
  if (draft.selection && typeof draft.selection.messageId === "string") {
    return {
      messageId: draft.selection.messageId,
      variables: Array.isArray(draft.selection.variables)
        ? draft.selection.variables.map(String)
        : [],
    };
  }
  return {
    messageId: draft.templateId?.trim() || "",
    variables: (draft.variablesText || "")
      .split(/\n|,/)
      .map((item) => item.trim())
      .filter(Boolean),
  };
};

export const statusClass = (status?: string) => {
  if (status === "read" || status === "delivered")
    return "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300";
  if (status === "failed")
    return "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300";
  return "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-white/70";
};

/**
 * Conversations, messages, template sending and status changes for the
 * WhatsApp inbox, shared by the classic WhatsAppTab and the new UI's
 * WhatsAppScreen.
 */
export function useWhatsAppScreen() {
  const { showToast } = useToast();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ConversationStatus>(
    "open",
  );
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [selection, setSelection] =
    useState<TemplateSelection>(EMPTY_SELECTION);
  const [template, setTemplate] = useState<WhatsAppTemplate | undefined>();
  const [previewText, setPreviewText] = useState("");
  const [sending, setSending] = useState(false);
  const templateDraft = usePersistentFormDraft<TemplateDraft>({
    key: `whatsapp-template:${selected?._id || "none"}`,
    value: { selection, previewText },
    onRestore: (draft) => {
      setSelection(selectionFromDraft(draft || {}));
      setPreviewText(draft?.previewText || "");
    },
    enabled: Boolean(selected),
  });

  const resetTemplateForm = () => {
    setSelection(EMPTY_SELECTION);
    setPreviewText("");
  };

  const fetchConversations = async () => {
    setLoadingList(true);
    const response = await whatsappCrmService.getConversations({
      page: 1,
      limit: 100,
      status: statusFilter === "all" ? undefined : statusFilter,
      unread: unreadOnly || undefined,
      search: search || undefined,
    });
    setLoadingList(false);

    if (response.error) {
      showToast(response.error, "error");
      return;
    }

    const list = unwrapList<Conversation>(unwrapData(response.data, "nullish"));
    setConversations(list.map(withId));
  };

  const fetchMessages = async (conversation: Conversation) => {
    setLoadingMessages(true);
    const [messageResponse, detailResponse] = await Promise.all([
      whatsappCrmService.getMessages(conversation._id, {
        page: 1,
        limit: 200,
      }),
      whatsappCrmService.getConversation(conversation._id),
    ]);
    setLoadingMessages(false);

    if (messageResponse.error) {
      showToast(messageResponse.error, "error");
      return;
    }

    setMessages(
      unwrapList<Message>(unwrapData(messageResponse.data, "nullish")),
    );

    if (!detailResponse.error) {
      const detail = unwrapData(detailResponse.data, "falsy") as
        | Conversation
        | undefined;
      if (detail) {
        setSelected(withId(detail));
      }
    }

    if ((conversation.unread_count || 0) > 0) {
      await whatsappCrmService.updateConversation(conversation._id, {
        mark_read: true,
      });
      fetchConversations();
    }
  };

  useEffect(() => {
    fetchConversations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, unreadOnly]);

  const selectConversation = (conversation: Conversation) => {
    setSelected(conversation);
    setMessages([]);
    fetchMessages(conversation);
  };

  const selectedLead = leadFromConversation(selected);

  const recipientName =
    selected?.contact_name || selectedLead?.contact_name || "";

  const sendTemplate = async () => {
    if (!selected) return;
    const validation = selectionError(selection, template);
    if (validation) {
      showToast(validation, "error");
      return;
    }

    const variables = fillVariables(selection.variables, {
      name: recipientName,
      phone: selected.phone_normalized,
    });
    setSending(true);
    const response = await whatsappCrmService.sendTemplate(selected._id, {
      messageId: selection.messageId.trim(),
      variables,
      // Fall back to the rendered template so the history shows real text.
      previewText: previewText.trim() || renderTemplate(template, variables),
    });
    setSending(false);

    if (response.error) {
      showToast(response.error, "error");
      return;
    }

    await templateDraft.clearDraft();
    resetTemplateForm();
    showToast("WhatsApp template sent", "success");
    await Promise.all([fetchMessages(selected), fetchConversations()]);
  };

  const updateStatus = async (status: ConversationStatus) => {
    if (!selected) return;
    const response = await whatsappCrmService.updateConversation(selected._id, {
      status,
    });
    if (response.error) {
      showToast(response.error, "error");
      return;
    }
    showToast(`Conversation ${status}`, "success");
    const updated = unwrapData(response.data, "falsy") as
      | Conversation
      | undefined;
    if (updated) setSelected(withId(updated));
    fetchConversations();
  };

  const visibleConversations = useMemo(() => {
    if (!search.trim()) return conversations;
    const value = search.toLowerCase();
    return conversations.filter((conversation) =>
      [
        conversation.contact_name,
        conversation.phone_normalized,
        conversation.last_message_preview,
        leadFromConversation(conversation)?.qualification?.locality,
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(value)),
    );
  }, [conversations, search]);

  return {
    conversations,
    setConversations,
    selected,
    setSelected,
    messages,
    setMessages,
    loadingList,
    setLoadingList,
    loadingMessages,
    setLoadingMessages,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    unreadOnly,
    setUnreadOnly,
    selection,
    setSelection,
    template,
    setTemplate,
    previewText,
    setPreviewText,
    sending,
    setSending,
    templateDraft,
    resetTemplateForm,
    fetchConversations,
    fetchMessages,
    selectConversation,
    selectedLead,
    recipientName,
    sendTemplate,
    updateStatus,
    visibleConversations,
  };
}

export type WhatsAppScreenState = ReturnType<typeof useWhatsAppScreen>;
