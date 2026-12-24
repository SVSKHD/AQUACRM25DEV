import { useEffect, useRef } from "react";
import {
  Archive,
  ArrowLeft,
  CheckCheck,
  ChevronDown,
  CircleDot,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
} from "lucide-react";
import WhatsAppTemplateForm from "../../components/modular/notifications/WhatsAppTemplateForm";
import {
  formatDateTime,
  leadFromConversation,
  useWhatsAppScreen,
  type Conversation,
  type ConversationStatus,
} from "../../components/tabs/useWhatsAppScreen";
import "../billing/invoicesScreen.css";
import "./whatsappScreen.css";

import { inr } from "../../utils/intlCache";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const STATUS_LABEL: Record<ConversationStatus, string> = {
  open: "Open",
  closed: "Closed",
  archived: "Archived",
};

const deliveryTone = (status?: string) =>
  status === "read" || status === "delivered"
    ? "is-good"
    : status === "failed"
      ? "is-bad"
      : "";

/** "today" / "yesterday" / a short date, with the exact time on hover. */
const shortWhen = (value?: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const day = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(new Date()) - day(date)) / 86400000);
  if (diff === 0)
    return date.toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
    });
  if (diff === 1) return "yesterday";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const contactName = (conversation: Conversation) =>
  conversation.contact_name ||
  leadFromConversation(conversation)?.contact_name ||
  conversation.phone_normalized;

/**
 * Customers → WhatsApp in the new UI. Conversations, messages, template
 * sending and status changes come from useWhatsAppScreen (shared with the
 * classic WhatsAppTab).
 */
export default function WhatsAppScreen() {
  const {
    conversations,
    selected,
    setSelected,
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

  const searchRef = useRef<HTMLInputElement>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);

  // "/" focuses search (not while typing, with modifiers or in a dialog).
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
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Keep the newest message in view once a thread has loaded.
  useEffect(() => {
    if (!loadingMessages && messages.length)
      threadEndRef.current?.scrollIntoView({ block: "end" });
  }, [loadingMessages, messages]);

  const unreadTotal = conversations.reduce(
    (sum, conversation) => sum + Number(conversation.unread_count || 0),
    0,
  );

  return (
    <section className="ni" aria-labelledby="nw-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nw-title" className="ni-title">
            WhatsApp inbox
          </h1>
          <p className="ni-lede">
            Persistent customer conversations linked to CRM leads and
            quotations.
          </p>
        </div>
      </header>

      <div className={`nw-inbox${selected ? " has-thread" : ""}`}>
        <aside className="nw-list" aria-label="Conversations">
          <div className="nw-list-tools">
            <label className="ni-search">
              <Search aria-hidden="true" />
              <input
                ref={searchRef}
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void fetchConversations();
                }}
                placeholder="Search name, phone, locality…"
                aria-label="Search conversations"
                aria-keyshortcuts="/"
              />
              {!search && <kbd aria-hidden="true">/</kbd>}
            </label>
            <div className="nw-list-filters">
              <label
                className={`ni-filter${statusFilter !== "open" ? " is-active" : ""}`}
              >
                <span className="ni-filter-label">Status:</span>
                <select
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(
                      event.target.value as "all" | ConversationStatus,
                    )
                  }
                >
                  <option value="all">All</option>
                  <option value="open">Open</option>
                  <option value="closed">Closed</option>
                  <option value="archived">Archived</option>
                </select>
                <ChevronDown aria-hidden="true" />
              </label>
              <button
                type="button"
                className={`ni-filter nw-toggle${unreadOnly ? " is-active" : ""}`}
                aria-pressed={unreadOnly}
                onClick={() => setUnreadOnly((current) => !current)}
              >
                <CircleDot aria-hidden="true" /> Unread only
              </button>
              <button
                type="button"
                className="ni-icon-btn"
                onClick={() => void fetchConversations()}
                disabled={loadingList}
                aria-label="Refresh conversations"
                title="Refresh conversations"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={loadingList ? "ni-spin" : undefined}
                />
              </button>
            </div>
            <p className="nw-list-count" aria-live="polite">
              {inr(visibleConversations.length)} conversations
              {unreadTotal > 0 && (
                <span className="ni-chip is-info">{unreadTotal} unread</span>
              )}
            </p>
          </div>

          <ul className="nw-items">
            {loadingList ? (
              <li className="nw-note">Loading conversations…</li>
            ) : visibleConversations.length === 0 ? (
              <li className="nw-note">No conversations found.</li>
            ) : (
              visibleConversations.map((conversation) => {
                const lead = leadFromConversation(conversation);
                const unread = conversation.unread_count || 0;
                const active = selected?._id === conversation._id;
                return (
                  <li key={conversation._id}>
                    <button
                      type="button"
                      className={`nw-item${active ? " is-active" : ""}`}
                      aria-current={active ? "true" : undefined}
                      onClick={() => selectConversation(conversation)}
                    >
                      <span className="nw-item-top">
                        <strong>{contactName(conversation)}</strong>
                        <span
                          className="nw-when"
                          title={formatDateTime(conversation.last_message_at)}
                        >
                          {shortWhen(conversation.last_message_at)}
                        </span>
                        {unread > 0 && (
                          <span
                            className="nw-unread"
                            aria-label={`${unread} unread`}
                          >
                            {unread}
                          </span>
                        )}
                      </span>
                      <span className="nw-preview">
                        {conversation.last_message_direction === "outbound"
                          ? "You: "
                          : ""}
                        {conversation.last_message_preview || "No messages"}
                      </span>
                      <span className="nw-lead">
                        {lead?.score !== undefined
                          ? `Lead ${lead.score} · ${lead.score_band || "cold"}`
                          : lead?.status || "No lead"}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </aside>

        <div className="nw-thread">
          {!selected ? (
            <div className="nw-empty">
              <MessageCircle aria-hidden="true" />
              <h2>Select a conversation</h2>
              <p>
                Incoming WhatsApp messages will appear here and stay linked to
                the same CRM lead.
              </p>
            </div>
          ) : (
            <>
              <header className="nw-thread-head">
                <button
                  type="button"
                  className="ni-icon-btn nw-back"
                  aria-label="Back to conversations"
                  onClick={() => setSelected(null)}
                >
                  <ArrowLeft aria-hidden="true" />
                </button>
                <div className="nw-who">
                  <h2>{contactName(selected)}</h2>
                  <p>
                    +91 {selected.phone_normalized}
                    {selectedLead?.qualification?.locality
                      ? ` · ${selectedLead.qualification.locality}`
                      : ""}
                  </p>
                </div>
                <div
                  className="nw-status"
                  role="group"
                  aria-label="Conversation status"
                >
                  <span className="ni-chip">
                    {STATUS_LABEL[selected.status] || selected.status}
                  </span>
                  <button
                    type="button"
                    className="ni-row-action"
                    onClick={() => void updateStatus("open")}
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    className="ni-row-action"
                    onClick={() => void updateStatus("closed")}
                  >
                    <CheckCheck aria-hidden="true" /> Close
                  </button>
                  <button
                    type="button"
                    className="ni-row-action"
                    onClick={() => void updateStatus("archived")}
                  >
                    <Archive aria-hidden="true" /> Archive
                  </button>
                </div>
              </header>

              {selectedLead && (
                <p className="nw-linked">
                  <span>
                    Linked lead: {selectedLead.contact_name || "Lead"} ·{" "}
                    {selectedLead.status || "lead"}
                  </span>
                  <span className="ni-chip">
                    {selectedLead.score ?? 0} ·{" "}
                    {selectedLead.score_band || "cold"}
                  </span>
                  {selectedLead.qualification?.product_interest && (
                    <span className="ni-chip">
                      {selectedLead.qualification.product_interest}
                    </span>
                  )}
                </p>
              )}

              <div className="nw-messages" aria-label="Messages" role="log">
                {loadingMessages ? (
                  <p className="nw-note">Loading messages…</p>
                ) : messages.length === 0 ? (
                  <p className="nw-note">No stored messages yet.</p>
                ) : (
                  messages.map((message) => {
                    const outbound = message.direction === "outbound";
                    return (
                      <div
                        key={message._id}
                        className={`nw-bubble${outbound ? " is-out" : ""}`}
                      >
                        <p className="nw-text">
                          {message.text ||
                            (message.template_id
                              ? `Template ${message.template_id}`
                              : message.message_type || "WhatsApp message")}
                        </p>
                        {message.quotation_id?.quotationNo && (
                          <p className="nw-meta">
                            Quote {message.quotation_id.quotationNo}
                          </p>
                        )}
                        <p className="nw-meta">
                          <span>{formatDateTime(message.occurred_at)}</span>
                          {outbound && (
                            <span
                              className={`ni-chip ${deliveryTone(message.provider_status)}`}
                            >
                              {message.provider_status || "sent"}
                            </span>
                          )}
                        </p>
                      </div>
                    );
                  })
                )}
                <div ref={threadEndRef} />
              </div>

              <div
                className="nw-compose"
                role="group"
                aria-label="Send a WhatsApp template"
              >
                <WhatsAppTemplateForm
                  value={selection}
                  onChange={setSelection}
                  previewName={recipientName}
                  onTemplateChange={setTemplate}
                />
                <label className="nw-field">
                  <span>CRM preview text</span>
                  <textarea
                    rows={2}
                    value={previewText}
                    placeholder="Optional — defaults to the rendered template text"
                    onChange={(event) => setPreviewText(event.target.value)}
                  />
                </label>
                <div className="nw-compose-foot">
                  <p className="ni-muted">
                    Use {"{name}"} in a variable for the contact's name.
                  </p>
                  <button
                    type="button"
                    className="ni-row-action is-danger"
                    onClick={() => {
                      void templateDraft.clearDraft();
                      resetTemplateForm();
                    }}
                  >
                    Clear draft
                  </button>
                  <button
                    type="button"
                    className="nui-pill-btn is-primary"
                    onClick={() => void sendTemplate()}
                    disabled={sending || !selection.messageId.trim()}
                  >
                    <Send aria-hidden="true" />
                    {sending ? "Sending…" : "Send template"}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
