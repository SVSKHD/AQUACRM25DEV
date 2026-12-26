import { isForeignPhone, isPhoneComplete, toPhoneValue } from "./customerPhone";
import type {
  QuickDraft,
  QuickDraftItem,
  QuickDraftProduct,
} from "../services/invoiceAI";
import type {
  CatalogProduct,
  InvoiceLine,
} from "../components/modular/invoices/invoiceFormat";

/** A draft line as staff edit it in the review card. */
export interface QuickReviewLine {
  line: number;
  rawName: string;
  quantity: number;
  quantityAssumed: boolean;
  /** Unit price as typed; "" when none was sent. */
  price: string;
  serialNo: string;
  confidence: QuickDraftItem["confidence"];
  /** Chosen catalog productId; "" = custom item (not linked). */
  choice: string;
  options: QuickDraftProduct[];
}

export interface QuickCheck {
  line?: number;
  message: string;
}

const PRICE_DRIFT_WARNING = 0.25;
const MAX_QUANTITY = 1000;

export const toReviewLines = (draft: QuickDraft): QuickReviewLine[] =>
  draft.items.map((item) => ({
    line: item.line,
    rawName: item.rawName,
    quantity: item.quantity,
    quantityAssumed: item.quantityAssumed,
    price: item.unitPrice === null ? "" : String(item.unitPrice),
    serialNo: item.serialNo,
    confidence: item.confidence,
    choice: item.match?.productId || "",
    options: [...(item.match ? [item.match] : []), ...item.alternatives],
  }));

/** Positive unit price, or null when missing / not a number. */
export const linePrice = (line: QuickReviewLine): number | null => {
  const value = Number(line.price.replace(/[^\d.]/g, ""));
  return line.price.trim() && Number.isFinite(value) && value > 0
    ? Math.round(value * 100) / 100
    : null;
};

export const chosenProduct = (line: QuickReviewLine) =>
  line.options.find((option) => option.productId === line.choice) || null;

/** Line value (quantity × unit price); invoice lines store this, not the unit price. */
export const lineValue = (line: QuickReviewLine) => {
  const price = linePrice(line);
  return price === null ? null : Math.round(price * line.quantity * 100) / 100;
};

export const reviewTotal = (lines: QuickReviewLine[]) =>
  Math.round(
    lines.reduce((sum, line) => sum + (lineValue(line) || 0), 0) * 100,
  ) / 100;

/**
 * Problems that block Create & send. `customer` is what the form will hold
 * after applying (draft value, else what is already typed).
 */
export const blockingProblems = (
  lines: QuickReviewLine[],
  customer: { name: string; phone: string },
): QuickCheck[] => {
  const problems: QuickCheck[] = [];
  if (!customer.name.trim())
    problems.push({ message: "Customer name is missing." });
  if (
    !/^[6-9]\d{9}$/.test(customer.phone) &&
    !(
      isForeignPhone(customer.phone) &&
      isPhoneComplete(toPhoneValue(customer.phone))
    )
  )
    problems.push({
      message: isForeignPhone(customer.phone)
        ? "The mobile number isn't complete for its country."
        : "A 10-digit mobile number is needed to send it.",
    });
  if (!lines.length) problems.push({ message: "No products were found." });

  // Same product on two lines draws on the same stock.
  const needed = new Map<string, number>();
  for (const line of lines) {
    if (linePrice(line) === null)
      problems.push({
        line: line.line,
        message: `Price not sent for "${line.rawName}". Type the price.`,
      });
    if (
      !Number.isInteger(line.quantity) ||
      line.quantity < 1 ||
      line.quantity > MAX_QUANTITY
    )
      problems.push({
        line: line.line,
        message: `Quantity for "${line.rawName}" must be 1 to ${MAX_QUANTITY}.`,
      });
    if (line.choice)
      needed.set(line.choice, (needed.get(line.choice) || 0) + line.quantity);
  }
  for (const [productId, quantity] of needed) {
    const line = lines.find((entry) => entry.choice === productId)!;
    const product = chosenProduct(line)!;
    if (product.stock === null)
      problems.push({
        line: line.line,
        message: `${product.name} has no CRM stock record. Add stock, or choose "Custom item".`,
      });
    else if (product.stock < quantity)
      problems.push({
        line: line.line,
        message: `${product.name}: only ${product.stock} in stock, ${quantity} needed.`,
      });
  }
  return problems;
};

/** Worth a look, but don't block. */
export const lineWarnings = (line: QuickReviewLine): string[] => {
  const warnings: string[] = [];
  const product = chosenProduct(line);
  const price = linePrice(line);
  if (!product)
    warnings.push("Custom item: stock and service reminders won't track it.");
  else if (
    price !== null &&
    product.catalogPrice > 0 &&
    Math.abs(price - product.catalogPrice) / product.catalogPrice >
      PRICE_DRIFT_WARNING
  )
    warnings.push(
      `Your price is more than ${PRICE_DRIFT_WARNING * 100}% away from the catalog price.`,
    );
  return warnings;
};

type RawRecord = Record<string, unknown>;

const idOf = (value: unknown): string => {
  if (typeof value === "string" || typeof value === "number")
    return String(value);
  if (value && typeof value === "object") {
    const record = value as RawRecord;
    return idOf(record._id ?? record.id ?? record.$oid ?? "");
  }
  return "";
};

/** `/all-stock` reply → quantity per productId (same id rules as the Stock tab). */
export const stockQuantities = (payload: unknown): Map<string, number> => {
  const root = payload as RawRecord | null;
  const list = [root?.data, payload, root?.stocks].find(Array.isArray) as
    RawRecord[] | undefined;
  const map = new Map<string, number>();
  for (const item of list || []) {
    const product = item.product as RawRecord | undefined;
    const id = idOf(item.productId) || idOf(product?._id ?? product?.id);
    const quantity = Number(item.quantity ?? 0);
    if (id) map.set(id, Number.isFinite(quantity) ? quantity : 0);
  }
  return map;
};

/**
 * The whole catalog as line options, for staff to pick from by hand.
 * `stock` null = stock didn't load; every product then reads "no stock record".
 */
export const catalogOptions = (
  catalog: CatalogProduct[],
  stock: Map<string, number> | null,
): QuickDraftProduct[] =>
  catalog
    .filter((product) => product.name.trim())
    .map((product) => ({
      productId: String(product.id),
      name: product.name.trim(),
      brand: "",
      slug: product.slug || "",
      catalogPrice: product.price || 0,
      stock: stock?.get(String(product.id)) ?? null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

/**
 * Products whose name/brand contain every typed word (any order, any case).
 * Names starting with the text come first. Empty text = everything.
 */
export const searchProducts = (
  products: QuickDraftProduct[],
  text: string,
  limit = 60,
): QuickDraftProduct[] => {
  const query = text.trim().toLowerCase();
  if (!query) return products.slice(0, limit);
  const words = query.split(/\s+/);
  const hits = products.filter((product) => {
    const haystack = `${product.name} ${product.brand}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
  const starts = (product: QuickDraftProduct) =>
    product.name.toLowerCase().startsWith(query) ? 0 : 1;
  return hits.sort((a, b) => starts(a) - starts(b)).slice(0, limit);
};

/**
 * Patch for a line when staff pick a product (productId) or a custom item ("").
 * A hand pick counts as checked. The price is never touched: it always comes from staff.
 */
export const pickProduct = (
  line: QuickReviewLine,
  productId: string,
  all: QuickDraftProduct[],
): Partial<QuickReviewLine> => {
  if (!productId) return { choice: "" };
  const product =
    line.options.find((option) => option.productId === productId) ||
    all.find((option) => option.productId === productId);
  if (!product) return {};
  return {
    choice: product.productId,
    confidence: "high",
    rawName: line.rawName.trim() ? line.rawName : product.name,
    options: line.options.some((option) => option.productId === productId)
      ? line.options
      : [...line.options, product],
  };
};

export interface ItemText {
  name: string;
  quantity: number | null;
  price: number | null;
}

const MONEY =
  /^(?:₹|rs\.?|inr)?(\d{1,3}(?:,\d{2,3})+|\d+(?:\.\d{1,2})?)(k)?(?:\/-)?$/i;

const moneyValue = (token: string): number | null => {
  const match = token.match(MONEY);
  if (!match) return null;
  const value = Number(match[1].replace(/,/g, "")) * (match[2] ? 1000 : 1);
  return Number.isFinite(value) && value > 0 ? value : null;
};

/**
 * What staff type or paste on an item line → name, qty, price.
 * "pump 2 8500", "kent 25l ₹65,000", "softener x2 @ 14950", "filter 3 nos 450",
 * "salt 2pcs 1.5k". One trailing number is the price (no qty = 1), except a
 * bare number under 100 ("pump 2"), which is the qty; two are qty then price.
 * Units like "25l" stay in the name. Null without letters.
 */
export const splitItemText = (text: string): ItemText | null => {
  let rest = ` ${text.replace(/\s+/g, " ").trim()} `;
  let quantity: number | null = null;
  const qty = rest.match(
    /\s(?:(?:x|×|qty:?)\s?(\d{1,4})|(\d{1,4})\s?(?:x|×|nos?\.?|pcs?\.?|pieces?|units?|qty))(?=\s)/i,
  );
  if (qty) {
    quantity = Number(qty[1] || qty[2]);
    rest = rest.replace(qty[0], " ");
  }
  const tokens = rest
    // Alternation on purpose: Tailwind scans this file and reads a bracketed
    // character class of these symbols as an arbitrary CSS property.
    .replace(/\s(?:-|:|@|=)\s/g, " ")
    .replace(/(?:^|\s)(?:rs\.?|inr|₹)\s(?=\d)/gi, " ₹")
    .trim()
    .split(" ")
    .filter(Boolean);
  let price: number | null = null;
  const last = tokens.length ? moneyValue(tokens[tokens.length - 1]) : null;
  if (last !== null && tokens.length > 1) {
    price = last;
    tokens.pop();
    const before = tokens[tokens.length - 1];
    if (
      quantity === null &&
      tokens.length > 1 &&
      /^\d{1,4}$/.test(before) &&
      Number(before) >= 1 &&
      Number(before) <= 1000
    ) {
      quantity = Number(before);
      tokens.pop();
    } else if (
      quantity === null &&
      Number.isInteger(price) &&
      price < 100 &&
      /^\d+$/.test(text.trim().split(/\s+/).pop() || "")
    ) {
      // "pump 2": a lone small number is a quantity, not a ₹2 price.
      quantity = price;
      price = null;
    }
  }
  const name = tokens.join(" ").replace(/^[\s,;:@-]+|[\s,;:@-]+$/g, "");
  if (!/\p{L}/u.test(name)) return null;
  return { name, quantity, price };
};

/** True when the text carries a qty or price to take out of the name. */
export const hasItemNumbers = (text: string) => {
  const parsed = splitItemText(text);
  return Boolean(parsed && (parsed.quantity !== null || parsed.price !== null));
};

/**
 * A line after staff type/paste `text` on it. The name links to a catalog
 * product only when exactly one product matches it (marked "Best guess" to
 * check); otherwise it stays a custom item. A typed price/qty always wins.
 */
export const applyItemText = (
  line: QuickReviewLine,
  text: string,
  products: QuickDraftProduct[],
): QuickReviewLine => {
  const parsed = splitItemText(text);
  if (!parsed) return { ...line, choice: "", rawName: text.trim() };
  const next: QuickReviewLine = {
    ...line,
    rawName: parsed.name,
    choice: "",
    confidence: "none",
    ...(parsed.quantity !== null && {
      quantity: parsed.quantity,
      quantityAssumed: false,
    }),
    ...(parsed.price !== null && { price: String(parsed.price) }),
  };
  const hits = searchProducts(
    [
      ...line.options,
      ...products.filter(
        (product) =>
          !line.options.some(
            (option) => option.productId === product.productId,
          ),
      ),
    ],
    parsed.name,
    2,
  );
  if (hits.length !== 1) return next;
  return {
    ...next,
    ...pickProduct(next, hits[0].productId, products),
    confidence: "low",
  };
};

/** Pasted text → one entry per non-empty line (or ";" part). */
export const itemTextLines = (text: string) =>
  text
    .split(/\r?\n|;/)
    .map((part) => part.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);

/** Review lines → form lines. Prefers the CRM catalog entry for slug/link. */
export const toInvoiceLines = (
  lines: QuickReviewLine[],
  catalog: CatalogProduct[],
): InvoiceLine[] =>
  lines.map((line) => {
    const product = chosenProduct(line);
    const local = product
      ? catalog.find((entry) => String(entry.id) === product.productId)
      : undefined;
    return {
      productName: product ? local?.name || product.name : line.rawName,
      productQuantity: line.quantity,
      productPrice: lineValue(line) ?? 0,
      productSerialNo: line.serialNo,
      productId: product?.productId || "",
      productSlug: product ? local?.slug || product.slug : "",
      productLink: local?.link || "",
    };
  });
