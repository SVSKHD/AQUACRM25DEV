import { useRef, useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import { LiquidButton, LiquidTextarea } from "../../components/ui/liquid";
import type { InvoiceMessage } from "../../components/tabs/useInvoicesScreen";
import {
  invoiceCustomerMessage,
  invoiceWhatsAppUrl,
} from "../../utils/invoiceMessage";
import NuiDialog from "../NuiDialog";

/**
 * The customer's invoice message, ready to copy or open in WhatsApp. Opened
 * from an invoice's "Message" action, and by itself when WhatsApp fails.
 * Edits are for this copy only; nothing is saved or sent from here.
 */
export default function InvoiceMessageDialog({
  message: { invoice, failure },
  onClose,
}: {
  message: InvoiceMessage;
  onClose: () => void;
}) {
  const [text, setText] = useState(() => invoiceCustomerMessage(invoice));
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");
  const textRef = useRef<HTMLDivElement>(null);
  const chatUrl = invoiceWhatsAppUrl(invoice.customer_phone, text);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("copied");
    } catch {
      // No clipboard access: select the text so it can be copied by hand.
      const area = textRef.current?.querySelector("textarea");
      area?.focus();
      area?.select();
      setCopied("failed");
    }
  };

  return (
    <NuiDialog
      open
      onClose={onClose}
      title="Message for customer"
      subtitle={[
        invoice.invoice_no,
        invoice.customer_name,
        invoice.customer_phone || "No phone number",
      ]
        .filter(Boolean)
        .join(" · ")}
      footer={
        <>
          <LiquidButton type="button" variant="ghost" onClick={onClose}>
            Close
          </LiquidButton>
          <LiquidButton
            type="button"
            variant="soft"
            disabled={!chatUrl || !text.trim()}
            onClick={() =>
              chatUrl && window.open(chatUrl, "_blank", "noopener,noreferrer")
            }
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" /> Open in
            WhatsApp
          </LiquidButton>
          <LiquidButton
            type="button"
            variant="primary"
            className="ni-msg-copy"
            disabled={!text.trim()}
            onClick={() => void copy()}
          >
            {copied === "copied" ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            {copied === "copied" ? "Copied" : "Copy message"}
          </LiquidButton>
        </>
      }
    >
      {failure && (
        <p className="ni-alert" role="alert">
          {failure}
        </p>
      )}
      <div ref={textRef}>
        <LiquidTextarea
          label="Message"
          rows={13}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setCopied("idle");
          }}
        />
      </div>
      <p className="ni-msg-note" role="status">
        {copied === "failed"
          ? "Couldn't copy automatically. The message is selected: press Ctrl+C, or hold it and tap Copy."
          : copied === "copied"
            ? "Copied. Paste it in the customer's chat."
            : "You can edit the message before copying."}
      </p>
    </NuiDialog>
  );
}
