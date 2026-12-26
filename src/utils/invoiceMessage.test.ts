import { describe, expect, it } from "vitest";
import { invoiceCustomerMessage, invoiceWhatsAppUrl } from "./invoiceMessage";

const id = "64b000000000000000000001";
const invoice = {
  id,
  invoice_no: "AQ-1",
  customer_name: " Ravi ",
  customer_phone: 9876543210,
  products: [{ productName: "Water Softener", productQuantity: 1 }],
};

describe("invoiceCustomerMessage", () => {
  it("has the name, product and invoice link", () => {
    expect(invoiceCustomerMessage(invoice)).toBe(
      `Hi Ravi,

Thank you for choosing Aquakart. Your invoice is ready.

Invoice no: AQ-1
Product: Water Softener

View your invoice here:
https://aquakart.co.in/invoice/${id}

Team Aquakart`,
    );
  });

  it("lists several products with quantities", () => {
    expect(
      invoiceCustomerMessage({
        ...invoice,
        products: [
          { productName: "Softener", productQuantity: 2 },
          { productName: " ", productQuantity: 1 },
          { productName: "Salt", productQuantity: 1 },
        ],
      }),
    ).toContain("Products:\n- Softener x 2\n- Salt\n\n");
  });

  it("copes with a missing name and products, and links a PO to its page", () => {
    const text = invoiceCustomerMessage({
      ...invoice,
      customer_name: "",
      products: [],
      po: true,
    });
    expect(text.startsWith("Hi,\n")).toBe(true);
    expect(text).not.toContain("Product");
    expect(text).toContain(`https://aquakart.co.in/po/${id}`);
  });

  it("is empty for an invoice that isn't saved", () => {
    expect(invoiceCustomerMessage({ ...invoice, id: "draft" })).toBe("");
  });
});

describe("invoiceWhatsAppUrl", () => {
  it("opens the chat for Indian and foreign numbers", () => {
    expect(invoiceWhatsAppUrl(9876543210, "Hi & bye\n1")).toBe(
      "https://wa.me/919876543210?text=Hi%20%26%20bye%0A1",
    );
    expect(invoiceWhatsAppUrl("+447911123456", "Hi")).toBe(
      "https://wa.me/447911123456?text=Hi",
    );
  });

  it("is null without a usable number", () => {
    expect(invoiceWhatsAppUrl(0, "Hi")).toBeNull();
    expect(invoiceWhatsAppUrl("12345", "Hi")).toBeNull();
  });
});
