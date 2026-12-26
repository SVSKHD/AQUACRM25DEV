import {
  getCountries,
  getCountryCallingCode,
  isSupportedCountry,
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js/min";

/**
 * Customer phone on an invoice, from any country.
 *
 * Form value:
 * - India: ten digits as a number (0 when empty), country "".
 * - Elsewhere: "+<country code><number>", country = ISO code ("US").
 * - A "+..." value with country "" is a number still being typed or pasted.
 *
 * Indian numbers keep the shape the whole CRM already uses. The "+" is what
 * tells them apart from foreign numbers that also have ten digits
 * (Singapore +65 8123 4567).
 */
export type PhoneValue = {
  customer_phone: number | string;
  customer_phone_country: string;
};

export const INDIA = "IN";

const EMPTY: PhoneValue = { customer_phone: 0, customer_phone_country: "" };

// Names people type in the search box, besides the official one.
const COMMON_NAMES: Record<string, string> = {
  US: "United States of America (USA)",
  GB: "United Kingdom (UK)",
  AE: "United Arab Emirates (UAE)",
};
const FIRST = ["IN", "US", "GB"];

const digitsOf = (value: unknown) => String(value ?? "").replace(/\D/g, "");

const toCountry = (country?: string): CountryCode | null =>
  country && isSupportedCountry(country) ? country : null;

export const dialCode = (country: string) => {
  const code = toCountry(country || INDIA);
  return code ? `+${getCountryCallingCode(code)}` : "";
};

let options: { value: string; label: string }[] | null = null;

/** Every country with its dialling code; India, USA and UK first. */
export const countryOptions = () => {
  if (options) return options;
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames(["en"], { type: "region" });
  } catch {
    // Very old browser: show the ISO codes.
  }
  const rank = (code: string) => {
    const index = FIRST.indexOf(code);
    return index < 0 ? FIRST.length : index;
  };
  options = getCountries()
    .map((code) => ({
      value: code as string,
      label: `${COMMON_NAMES[code] || names?.of(code) || code} ${dialCode(code)}`,
    }))
    .sort(
      (a, b) =>
        rank(a.value) - rank(b.value) || a.label.localeCompare(b.label, "en"),
    );
  return options;
};

const indian = (digits: string): PhoneValue => {
  let next = digits;
  if (next.length > 10) next = next.replace(/^(91|0)/, "");
  return {
    customer_phone: Number(next.slice(0, 10)) || 0,
    customer_phone_country: "",
  };
};

/**
 * Country of a parsed number. Codes shared by several countries fall back to
 * the main one; +44 is always the UK, whose mobile ranges also match Guernsey,
 * Jersey and the Isle of Man.
 */
const countryOf = (country: string | undefined, callingCode: string) =>
  (callingCode === "44" ? "GB" : country) ||
  [...FIRST, ...getCountries()].find(
    (code) => getCountryCallingCode(code as CountryCode) === callingCode,
  ) ||
  "";

/** What is typed or pasted in the number box, for the chosen country. */
export const typePhone = (raw: string, country: string): PhoneValue => {
  const text = raw.trim().replace(/^00(?=[1-9])/, "+");
  if (text.startsWith("+")) {
    const full = `+${digitsOf(text)}`;
    const parsed = parsePhoneNumberFromString(full);
    const found =
      parsed?.isPossible() &&
      countryOf(parsed.country, parsed.countryCallingCode);
    if (!parsed || !found)
      return { customer_phone: full.slice(0, 16), customer_phone_country: "" };
    return found === INDIA
      ? indian(parsed.nationalNumber)
      : { customer_phone: parsed.number, customer_phone_country: found };
  }

  const digits = digitsOf(text);
  const code = toCountry(country);
  if (!code || code === INDIA) return indian(digits);
  if (!digits) return { customer_phone: "", customer_phone_country: code };
  // Drops a local leading 0 ("07911 123456" in the UK) once the number is
  // long enough to tell.
  const parsed = parsePhoneNumberFromString(digits, code);
  const national =
    parsed?.isPossible() &&
    parsed.countryCallingCode === dialCode(code).slice(1)
      ? parsed.nationalNumber
      : digits;
  return {
    customer_phone: `${dialCode(code)}${national}`.slice(0, 16),
    customer_phone_country: code,
  };
};

/** Digits shown in the number box (without the chosen country's code). */
export const shownPhone = ({
  customer_phone: phone,
  customer_phone_country: country,
}: PhoneValue) => {
  const text = phone ? String(phone) : "";
  const prefix = country ? dialCode(country) : "";
  return prefix && text.startsWith(prefix) ? text.slice(prefix.length) : text;
};

/** Same digits under another country's code. */
export const changeCountry = (value: PhoneValue, country: string): PhoneValue =>
  typePhone(
    value.customer_phone_country ||
      !String(value.customer_phone).startsWith("+")
      ? shownPhone(value)
      : "",
    country,
  );

/** A saved phone ("9876543210" or "+14155552671") as a form value. */
export const toPhoneValue = (
  phone: number | string | null | undefined,
  country?: string | null,
): PhoneValue => {
  const text = String(phone ?? "").trim();
  if (!text || text === "0") return EMPTY;
  if (!text.startsWith("+"))
    return { customer_phone: Number(text) || 0, customer_phone_country: "" };
  const value = typePhone(text, "");
  const saved = toCountry(country || "");
  // US and Canada share +1: keep the country that was picked.
  return saved &&
    value.customer_phone_country &&
    text.startsWith(dialCode(saved))
    ? { ...value, customer_phone_country: saved }
    : value;
};

export const isForeignPhone = (phone: unknown) =>
  String(phone ?? "").startsWith("+");

/** Right length for its country. */
export const isPhoneComplete = ({
  customer_phone: phone,
  customer_phone_country: country,
}: PhoneValue) => {
  if (!isForeignPhone(phone))
    return !country && String(phone || "").length === 10;
  return Boolean(
    country && parsePhoneNumberFromString(String(phone))?.isPossible(),
  );
};

/** First number of another country written with + or 00 in a text, or "". */
export const findForeignPhone = (text: string) => {
  for (const match of text.matchAll(/(?:\+|\b00)[1-9][\d ().-]{6,20}\d/g)) {
    const parsed = parsePhoneNumberFromString(
      `+${digitsOf(match[0]).replace(/^00/, "")}`,
    );
    if (parsed?.isPossible() && parsed.countryCallingCode !== "91")
      return parsed.number as string;
  }
  return "";
};
