/*
 * Cached Intl formatters. Building an Intl.NumberFormat (or calling
 * toLocaleString, which builds one each time) costs far more than
 * formatting with an existing one, and list screens format a number per
 * row, so every screen switch paid for hundreds of them.
 */
const numberFormats = new Map<string, Intl.NumberFormat>();

/** Same arguments and result as `new Intl.NumberFormat(…)`, built once. */
export function numberFormat(
  locale: string,
  options?: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  const key = `${locale}|${options ? JSON.stringify(options) : ""}`;
  let format = numberFormats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(locale, options);
    numberFormats.set(key, format);
  }
  return format;
}

/** `value.toLocaleString("en-IN")`, without building a formatter each call. */
export const inr = (value: number) => numberFormat("en-IN").format(value);
