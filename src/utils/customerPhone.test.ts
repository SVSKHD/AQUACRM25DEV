import { describe, expect, it } from "vitest";
import {
  changeCountry,
  countryOptions,
  findForeignPhone,
  isPhoneComplete,
  shownPhone,
  toPhoneValue,
  typePhone,
} from "./customerPhone";
import { buildInvoicePayload, initialInvoiceForm } from "./invoicePayload";
import { mapInvoiceFromApi } from "../components/modular/invoices/mapInvoice";
import { blockingProblems } from "./quickInvoice";

const value = (
  customer_phone: number | string,
  customer_phone_country = "",
) => ({
  customer_phone,
  customer_phone_country,
});

describe("customer phone from any country", () => {
  it("lists every country, India, USA and UK first", () => {
    const list = countryOptions();
    expect(list.length).toBeGreaterThan(200);
    expect(list.slice(0, 3).map((o) => o.label)).toEqual([
      "India +91",
      "United States of America (USA) +1",
      "United Kingdom (UK) +44",
    ]);
  });

  it("keeps Indian numbers exactly as before", () => {
    for (const text of ["9876543210", "+91 98765 43210", "09876543210"])
      expect(typePhone(text, "")).toEqual(value(9876543210));
    expect(isPhoneComplete(value(9876543210))).toBe(true);
    expect(isPhoneComplete(value(98765))).toBe(false);
    expect(isPhoneComplete(value(0))).toBe(false);
  });

  it("types a number for the chosen country", () => {
    expect(typePhone("(415) 555-2671", "US")).toEqual(
      value("+14155552671", "US"),
    );
    expect(typePhone("07911 123456", "GB")).toEqual(
      value("+447911123456", "GB"),
    );
    expect(shownPhone(value("+447911123456", "GB"))).toBe("7911123456");
    expect(isPhoneComplete(typePhone("415555", "US"))).toBe(false);
    expect(typePhone("", "US")).toEqual(value("", "US"));
  });

  it("picks the country from a typed or pasted + number", () => {
    expect(typePhone("+44 7911 123456", "")).toEqual(
      value("+447911123456", "GB"),
    );
    expect(typePhone("0014155552671", "")).toEqual(value("+14155552671", "US"));
    expect(typePhone("+44791", "")).toEqual(value("+44791"));
    expect(isPhoneComplete(value("+44791"))).toBe(false);
    // One key at a time ends at the same number.
    let typed = value(0);
    for (const key of "+6581234567")
      typed = typePhone(shownPhone(typed) + key, typed.customer_phone_country);
    expect(typed).toEqual(value("+6581234567", "SG"));
  });

  it("changes country and back without losing digits", () => {
    const us = changeCountry(value(4155552671), "US");
    expect(us).toEqual(value("+14155552671", "US"));
    expect(changeCountry(us, "CA")).toEqual(value("+14155552671", "CA"));
    expect(changeCountry(us, "IN")).toEqual(value(4155552671));
  });

  it("round-trips through the API", () => {
    const payload = buildInvoicePayload(
      { ...initialInvoiceForm, ...value("+14165550123", "CA") },
      0,
    );
    expect(payload.customerDetails).toMatchObject({
      phone: "+14165550123",
      phoneCountry: "CA",
    });
    const invoice = mapInvoiceFromApi({
      _id: "1",
      customerDetails: {
        phoneInternational: "+14165550123",
        phoneCountry: "CA",
      },
    });
    expect(
      toPhoneValue(invoice.customer_phone, invoice.customer_phone_country),
    ).toEqual(value("+14165550123", "CA"));
    const local = buildInvoicePayload(
      { ...initialInvoiceForm, ...value(9876543210) },
      0,
    );
    expect(local.customerDetails.phone).toBe(9876543210);
    expect(local.customerDetails.phoneCountry).toBeUndefined();
  });

  it("finds a foreign number in pasted text", () => {
    expect(findForeignPhone("Asha\n+44 7911 123456\nFlat 2")).toBe(
      "+447911123456",
    );
    expect(findForeignPhone("Ravi +91 98765 43210, 500084")).toBe("");
    expect(findForeignPhone("Softener 14950 + 2000 fitting")).toBe("");
  });

  it("lets Quick mode send to a complete foreign number only", () => {
    const phoneProblem = (phone: string) =>
      blockingProblems([], { name: "A", phone }).some((p) =>
        /mobile number/.test(p.message),
      );
    expect(phoneProblem("+14155552671")).toBe(false);
    expect(phoneProblem("9876543210")).toBe(false);
    expect(phoneProblem("+1415")).toBe(true);
  });
});
