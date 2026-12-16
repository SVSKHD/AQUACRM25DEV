import { AlertTriangle, Phone, Send } from "lucide-react";
import {
  LiquidButton,
  LiquidCheckbox,
  LiquidInput,
} from "../../components/ui/liquid";
import WhatsAppTemplateForm from "../../components/modular/notifications/WhatsAppTemplateForm";
import type {
  BroadcastsScreenState,
  RecipientType,
} from "../../components/tabs/useBroadcastsScreen";
import NuiDialog, { NuiDialogSection } from "../NuiDialog";

const RECIPIENTS: { type: RecipientType; label: string }[] = [
  { type: "selected", label: "Selected customers" },
  { type: "high_value", label: "High value" },
  { type: "all", label: "All customers" },
];

const rupees = (value: number) => `₹${value.toLocaleString()}`;

/**
 * The single-message and compose dialogs in the new UI's dialog. Same state,
 * template forms and send handlers as the classic BroadcastDialogs
 * (useBroadcastsScreen); only the layout differs.
 */
export default function BroadcastsDialogs({ s }: { s: BroadcastsScreenState }) {
  const {
    customers,
    showModal,
    sending,
    bulkFailures,
    showMessageDialog,
    selectedCustomerForMessage,
    singleSelection,
    setSingleSelection,
    setSingleTemplate,
    sendingSingle,
    formData,
    setFormData,
    setBulkTemplate,
    getRecipientEmails,
    handleSend,
    toggleCustomerSelection,
    closeForm,
    clearNotificationDraft,
    getHighValueCustomers,
    closeMessageDialog,
    handleSendSingleMessage,
  } = s;
  const single = selectedCustomerForMessage;
  const recipientCount = getRecipientEmails().length;

  return (
    <>
      <NuiDialog
        open={Boolean(showMessageDialog && single)}
        onClose={closeMessageDialog}
        size="sm"
        title="Send WhatsApp message"
        subtitle="Uses an approved WhatsApp template."
        footer={
          <>
            <LiquidButton
              type="button"
              variant="soft"
              onClick={closeMessageDialog}
            >
              Cancel
            </LiquidButton>
            <LiquidButton
              type="button"
              variant="primary"
              onClick={handleSendSingleMessage}
              disabled={sendingSingle || !singleSelection.messageId.trim()}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {sendingSingle ? "Sending…" : "Send WhatsApp"}
            </LiquidButton>
          </>
        }
      >
        {single && (
          <>
            <div className="nui-dlg-person">
              <span className="nui-dlg-avatar" aria-hidden="true">
                {single.customer_name
                  ? single.customer_name.charAt(0).toUpperCase()
                  : "?"}
              </span>
              <span className="nui-dlg-person-text">
                <span className="nui-dlg-strong">
                  {single.customer_name || "Unknown"}
                </span>
                <span className="nui-dlg-muted">
                  <Phone aria-hidden="true" /> {single.customer_phone}
                </span>
              </span>
              <span className="nui-dlg-person-aside">
                <span className="nui-dlg-muted">Total spent</span>
                <span className="nui-dlg-strong">
                  {rupees(single.total_spent)}
                </span>
              </span>
            </div>
            <WhatsAppTemplateForm
              value={singleSelection}
              onChange={setSingleSelection}
              previewName={single.customer_name}
              onTemplateChange={setSingleTemplate}
            />
          </>
        )}
      </NuiDialog>

      <NuiDialog
        open={showModal}
        onClose={closeForm}
        size="lg"
        title="New broadcast"
        subtitle="Draft auto-saves locally. Closing keeps your work."
        footer={
          <>
            <LiquidButton
              type="button"
              variant="ghost"
              onClick={() => void clearNotificationDraft()}
            >
              Clear draft
            </LiquidButton>
            <LiquidButton type="button" variant="soft" onClick={closeForm}>
              Close
            </LiquidButton>
            <LiquidButton
              type="button"
              variant="primary"
              onClick={handleSend}
              disabled={sending}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {sending ? "Sending…" : `Send to ${recipientCount} customers`}
            </LiquidButton>
          </>
        }
      >
        <NuiDialogSection title="Message">
          <div className="nui-dlg-stack">
            <LiquidInput
              type="text"
              label="Title (for history)"
              value={formData.title}
              onChange={(event) =>
                setFormData({ ...formData, title: event.target.value })
              }
              placeholder="e.g., Special Offer, Important Update"
            />
            <WhatsAppTemplateForm
              value={formData.selection}
              onChange={(selection) =>
                setFormData((current) => ({ ...current, selection }))
              }
              onTemplateChange={setBulkTemplate}
            />
          </div>
        </NuiDialogSection>

        <NuiDialogSection
          title="Recipients"
          aside={
            <span className="nui-dlg-muted">{recipientCount} selected</span>
          }
        >
          <div
            className="nui-segmented nui-dlg-seg"
            role="group"
            aria-label="Recipients"
          >
            {RECIPIENTS.map(({ type, label }) => (
              <button
                key={type}
                type="button"
                aria-pressed={formData.recipient_type === type}
                onClick={() =>
                  setFormData({ ...formData, recipient_type: type })
                }
              >
                {label}
              </button>
            ))}
          </div>

          {formData.recipient_type === "high_value" && (
            <div className="nui-dlg-stack">
              <LiquidInput
                type="number"
                label="Minimum purchase amount"
                value={formData.min_purchase_amount}
                onChange={(event) =>
                  setFormData({
                    ...formData,
                    min_purchase_amount: parseInt(event.target.value) || 0,
                  })
                }
              />
              <p className="nui-dlg-note">
                {getHighValueCustomers().length} customers will receive this
                message
              </p>
            </div>
          )}

          {formData.recipient_type === "selected" && (
            <ul className="nui-dlg-picklist">
              {customers.map((customer, index) => (
                <li
                  key={`${customer.customer_email}|${customer.customer_phone}|${index}`}
                >
                  <LiquidCheckbox
                    checked={formData.recipient_emails.includes(
                      customer.customer_email,
                    )}
                    onChange={() =>
                      toggleCustomerSelection(customer.customer_email)
                    }
                    wrapperClassName="nui-dlg-pick"
                    label={
                      <span className="nui-dlg-pick-text">
                        <span className="nui-dlg-pick-main">
                          <span className="nui-dlg-strong">
                            {customer.customer_name}
                          </span>
                          <span className="nui-dlg-muted">
                            {[customer.customer_email, customer.customer_phone]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                        <span className="nui-dlg-num">
                          {rupees(customer.total_spent)}
                        </span>
                      </span>
                    }
                  />
                </li>
              ))}
            </ul>
          )}

          {formData.recipient_type === "all" && (
            <p className="nui-dlg-note">
              This message will be sent to all {customers.length} customers.
            </p>
          )}
        </NuiDialogSection>

        {bulkFailures.length > 0 && (
          <div role="alert" className="nui-dlg-alert">
            <p>
              <AlertTriangle aria-hidden="true" />
              {bulkFailures.length} message
              {bulkFailures.length === 1 ? "" : "s"} failed
            </p>
            <ul>
              {bulkFailures.map((failure) => (
                <li key={failure.phone}>
                  <strong>
                    {failure.name} ({failure.phone})
                  </strong>
                  : {failure.error}
                </li>
              ))}
            </ul>
          </div>
        )}
      </NuiDialog>
    </>
  );
}
