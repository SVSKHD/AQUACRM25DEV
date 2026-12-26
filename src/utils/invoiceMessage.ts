import {
  getCustomerInvoiceUrl,
  resolvePersistedInvoiceId,
} from "./invoiceViews";

type MessageInvoice = {
  id: string;
  invoice_no: string;
  customer_name: string;
  customer_phone: number | string;
  po?: boolean;
  products: { productName: string; productQuantity: number }[];
};

/** Customer link of a saved invoice, the same one the server sends. */
const customerLink = (invoice: MessageInvoice) => {
  const id = resolvePersistedInvoiceId(invoice);
  if (!id) return "";
  const url = getCustomerInvoiceUrl(id);
  return invoice.po ? url.replace("/invoice/", "/po/") : url;
};

/**
 * Text staff can copy and send themselves when WhatsApp delivery fails:
 * customer name, products and the invoice link. "" for an unsaved invoice.
 */
export const invoiceCustomerMessage = (invoice: MessageInvoice) => {
  const link = customerLink(invoice);
  if (!link) return "";
  const name = invoice.customer_name?.trim();
  const items = invoice.products
    .filter((product) => product.productName?.trim())
    .map(
      ({ productName, productQuantity }) =>
        `${productName.trim()}${productQuantity > 1 ? ` x ${productQuantity}` : ""}`,
    );
  const products =
    items.length > 1
      ? `Products:\n${items.map((item) => `- ${item}`).join("\n")}`
      : items.length
        ? `Product: ${items[0]}`
        : "";
  const details = [
    invoice.invoice_no && `Invoice no: ${invoice.invoice_no}`,
    products,
  ]
    .filter(Boolean)
    .join("\n");

  return [
    name ? `Hi ${name},` : "Hi,",
    "Thank you for choosing Aquakart. Your invoice is ready.",
    details,
    `View your invoice here:\n${link}`,
    "Team Aquakart",
  ]
    .filter(Boolean)
    .join("\n\n");
};

/**
 * wa.me chat with the message filled in. Null when the phone is neither an
 * Indian mobile nor a "+<country code>" number.
 */
export const invoiceWhatsAppUrl = (phone: number | string, message: string) => {
  const text = String(phone ?? "").trim();
  const digits = text.replace(/\D/g, "");
  const full = text.startsWith("+")
    ? digits
    : /^[6-9]\d{9}$/.test(digits)
      ? `91${digits}`
      : "";
  return full.length >= 8
    ? `https://wa.me/${full}?text=${encodeURIComponent(message)}`
    : null;
};
