import {
  Archive,
  CheckCheck,
  CircleDot,
  MessageCircleMore,
  RefreshCw,
  Search,
  Send,
  UserRound,
} from "lucide-react";
import TabInnerContent from "../Layout/tabInnerlayout";
import {
  LiquidBadge,
  LiquidButton,
  LiquidDropdown,
  LiquidInput,
  LiquidPanel,
  LiquidTextarea,
} from "../ui/liquid";
import WhatsAppTemplateForm from "../modular/notifications/WhatsAppTemplateForm";
import {
  formatDateTime,
  leadFromConversation,
  statusClass,
  useWhatsAppScreen,
  type ConversationStatus,
} from "./useWhatsAppScreen";

export default function WhatsAppTab() {
  const {
    conversations,
    selected,
    messages,
    loadingList,
    loadingMessages,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    unreadOnly,
    setUnreadOnly,
    selection,
    setSelection,
    setTemplate,
    previewText,
    setPreviewText,
    sending,
    templateDraft,
    resetTemplateForm,
    fetchConversations,
    selectConversation,
    selectedLead,
    recipientName,
    sendTemplate,
    updateStatus,
    visibleConversations,
  } = useWhatsAppScreen();

  return (
    <div className="space-y-6">
      <TabInnerContent
        title="WhatsApp Inbox"
        description="Persistent customer conversations linked to CRM leads and quotations"
      >
        <div className="grid min-h-[70vh] gap-4 p-4 lg:grid-cols-[360px_1fr] sm:p-5">
          <LiquidPanel className="flex min-h-0 flex-col overflow-hidden">
            <div className="border-b border-slate-200 p-4 dark:border-white/10">
              <div className="flex items-center gap-2">
                <MessageCircleMore className="h-5 w-5 text-emerald-500" />
                <h3 className="font-black text-neutral-950 dark:text-white">
                  Conversations
                </h3>
                <LiquidBadge className="ml-auto">
                  {conversations.reduce(
                    (sum, conversation) =>
                      sum + Number(conversation.unread_count || 0),
                    0,
                  )}{" "}
                  unread
                </LiquidBadge>
              </div>
              <div className="mt-4 space-y-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <LiquidInput
                    aria-label="Search conversations"
                    className="pl-9"
                    placeholder="Search name, phone, locality..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") fetchConversations();
                    }}
                  />
                </div>
                <div className="grid grid-cols-[1fr_auto_auto] gap-2">
                  <LiquidDropdown
                    value={statusFilter}
                    options={[
                      { value: "all", label: "All" },
                      { value: "open", label: "Open" },
                      { value: "closed", label: "Closed" },
                      { value: "archived", label: "Archived" },
                    ]}
                    onChange={(value) =>
                      setStatusFilter(value as "all" | ConversationStatus)
                    }
                  />
                  <LiquidButton
                    type="button"
                    variant={unreadOnly ? "primary" : "soft"}
                    onClick={() => setUnreadOnly((current) => !current)}
                    title="Unread only"
                  >
                    <CircleDot className="h-4 w-4" />
                  </LiquidButton>
                  <LiquidButton
                    type="button"
                    variant="soft"
                    onClick={fetchConversations}
                  >
                    <RefreshCw className="h-4 w-4" />
                  </LiquidButton>
                </div>
              </div>
            </div>

            <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto">
              {loadingList ? (
                <p className="p-6 text-center text-sm text-slate-500">
                  Loading conversations…
                </p>
              ) : (
                visibleConversations.map((conversation) => {
                  const lead = leadFromConversation(conversation);
                  const active = selected?._id === conversation._id;
                  return (
                    <LiquidButton
                      key={conversation._id}
                      type="button"
                      variant="ghost"
                      onClick={() => selectConversation(conversation)}
                      aria-current={active ? "true" : undefined}
                      className={`!block !min-h-0 w-full !rounded-none !border-0 !border-b !border-slate-100 !p-4 text-left !font-normal transition dark:!border-white/5 ${
                        active
                          ? "!bg-emerald-50 dark:!bg-emerald-500/10"
                          : "hover:!bg-slate-50 dark:hover:!bg-white/5"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                          <UserRound className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate font-bold text-neutral-950 dark:text-white">
                              {conversation.contact_name ||
                                lead?.contact_name ||
                                conversation.phone_normalized}
                            </p>
                            {(conversation.unread_count || 0) > 0 && (
                              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[10px] font-black text-white">
                                {conversation.unread_count}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 truncate text-xs text-slate-500">
                            {conversation.last_message_preview || "No messages"}
                          </p>
                          <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                            <span>
                              {lead?.score !== undefined
                                ? `${lead.score} · ${lead.score_band || "cold"}`
                                : lead?.status || "No lead"}
                            </span>
                            <span>
                              {formatDateTime(conversation.last_message_at)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </LiquidButton>
                  );
                })
              )}

              {!loadingList && visibleConversations.length === 0 && (
                <p className="p-8 text-center text-sm text-slate-500">
                  No conversations found.
                </p>
              )}
            </div>
          </LiquidPanel>

          <LiquidPanel className="flex min-h-[620px] flex-col overflow-hidden">
            {!selected ? (
              <div className="flex flex-1 items-center justify-center p-8 text-center">
                <div>
                  <MessageCircleMore className="mx-auto h-12 w-12 text-slate-300" />
                  <h3 className="mt-4 text-lg font-black text-neutral-950 dark:text-white">
                    Select a conversation
                  </h3>
                  <p className="mt-2 text-sm text-slate-500">
                    Incoming WhatsApp messages will appear here and stay linked
                    to the same CRM lead.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="border-b border-slate-200 p-4 dark:border-white/10">
                  <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
                    <div>
                      <h3 className="text-lg font-black text-neutral-950 dark:text-white">
                        {selected.contact_name ||
                          selectedLead?.contact_name ||
                          selected.phone_normalized}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        +91 {selected.phone_normalized}
                        {selectedLead?.qualification?.locality
                          ? ` · ${selectedLead.qualification.locality}`
                          : ""}
                      </p>
                      {selectedLead && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          <LiquidBadge>
                            {selectedLead.status || "lead"}
                          </LiquidBadge>
                          <LiquidBadge>
                            {selectedLead.score ?? 0} ·{" "}
                            {selectedLead.score_band || "cold"}
                          </LiquidBadge>
                          {selectedLead.qualification?.product_interest && (
                            <LiquidBadge>
                              {selectedLead.qualification.product_interest}
                            </LiquidBadge>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <LiquidButton
                        type="button"
                        variant="soft"
                        onClick={() => updateStatus("open")}
                      >
                        Open
                      </LiquidButton>
                      <LiquidButton
                        type="button"
                        variant="soft"
                        onClick={() => updateStatus("closed")}
                      >
                        <CheckCheck className="h-4 w-4" /> Close
                      </LiquidButton>
                      <LiquidButton
                        type="button"
                        variant="ghost"
                        onClick={() => updateStatus("archived")}
                      >
                        <Archive className="h-4 w-4" /> Archive
                      </LiquidButton>
                    </div>
                  </div>
                </div>

                <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto bg-slate-50/60 p-4 dark:bg-slate-950/20">
                  {loadingMessages ? (
                    <p className="py-10 text-center text-sm text-slate-500">
                      Loading messages…
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {messages.map((message) => {
                        const outbound = message.direction === "outbound";
                        return (
                          <div
                            key={message._id}
                            className={`flex ${
                              outbound ? "justify-end" : "justify-start"
                            }`}
                          >
                            <div
                              className={`max-w-[86%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[72%] ${
                                outbound
                                  ? "bg-emerald-600 text-white"
                                  : "border border-slate-200 bg-white text-slate-800 dark:border-white/10 dark:bg-white/10 dark:text-white"
                              }`}
                            >
                              <p className="whitespace-pre-wrap text-sm">
                                {message.text ||
                                  (message.template_id
                                    ? `Template ${message.template_id}`
                                    : message.message_type ||
                                      "WhatsApp message")}
                              </p>
                              {message.quotation_id?.quotationNo && (
                                <p
                                  className={`mt-2 text-xs ${
                                    outbound
                                      ? "text-white/70"
                                      : "text-slate-500"
                                  }`}
                                >
                                  Quote {message.quotation_id.quotationNo}
                                </p>
                              )}
                              <div className="mt-2 flex items-center justify-end gap-2">
                                <span
                                  className={`text-[10px] ${
                                    outbound
                                      ? "text-white/65"
                                      : "text-slate-400"
                                  }`}
                                >
                                  {formatDateTime(message.occurred_at)}
                                </span>
                                {outbound && (
                                  <LiquidBadge
                                    className={statusClass(
                                      message.provider_status,
                                    )}
                                  >
                                    {message.provider_status || "sent"}
                                  </LiquidBadge>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {messages.length === 0 && (
                        <p className="py-10 text-center text-sm text-slate-500">
                          No stored messages yet.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-200 p-4 dark:border-white/10">
                  <WhatsAppTemplateForm
                    value={selection}
                    onChange={setSelection}
                    previewName={recipientName}
                    onTemplateChange={setTemplate}
                  />
                  <LiquidTextarea
                    wrapperClassName="mt-3"
                    label="CRM preview text"
                    rows={2}
                    value={previewText}
                    placeholder="Optional — defaults to the rendered template text"
                    onChange={(event) => setPreviewText(event.target.value)}
                  />
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <p className="text-xs text-slate-500">
                      Use {"{name}"} in a variable for the contact's name.
                    </p>
                    <div className="flex gap-2">
                      <LiquidButton
                        type="button"
                        variant="danger"
                        onClick={() => {
                          void templateDraft.clearDraft();
                          resetTemplateForm();
                        }}
                      >
                        Clear draft
                      </LiquidButton>
                      <LiquidButton
                        type="button"
                        variant="primary"
                        disabled={sending || !selection.messageId.trim()}
                        onClick={sendTemplate}
                      >
                        <Send className="h-4 w-4" />
                        {sending ? "Sending…" : "Send template"}
                      </LiquidButton>
                    </div>
                  </div>
                </div>
              </>
            )}
          </LiquidPanel>
        </div>
      </TabInnerContent>
    </div>
  );
}
