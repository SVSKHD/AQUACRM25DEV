import {
  categoriesService,
  customersService,
  dealsService,
  invoicesService,
  leadsService,
  productsService,
  stockService,
} from "./apiService";
import { extractArrayPayload } from "../utils/apiPayload";
import type { Invoice } from "../components/modular/invoices/invoice.types";
import { mapInvoiceFromApi } from "../components/modular/invoices/mapInvoice";

/*
 * Data behind Home → Overview (classic DashboardOverview and the new UI's
 * HomeOverview). Invoice figures reuse the Invoices tab's mapper, so totals
 * and statuses match that tab. Never throws: failed sources are listed.
 */

// API payloads come in several list shapes; extractArrayPayload knows the envelopes.
/* eslint-disable @typescript-eslint/no-explicit-any */
const listOf = (payload: any): any[] => extractArrayPayload(payload);

/** Prefers a server-side total (paginated lists) over the page length. */
const countOf = (payload: any) =>
  Number(
    payload?.data?.pagination?.total ??
      payload?.pagination?.total ??
      payload?.data?.total ??
      payload?.total,
  ) || listOf(payload).length;
/* eslint-enable @typescript-eslint/no-explicit-any */

export interface Counts {
  leads: number;
  customers: number;
  deals: number;
  products: number;
  categories: number;
  stock: number;
}

export interface DashboardData {
  invoices: Invoice[];
  counts: Partial<Counts>;
  failed: string[];
}

const SOURCES = [
  ["leads", "Leads", () => leadsService.getAll()],
  ["customers", "Customers", () => customersService.getAll()],
  ["deals", "Deals", () => dealsService.getAll()],
  ["invoices", "Invoices", () => invoicesService.getAll()],
  ["products", "Products", () => productsService.getAll()],
  ["categories", "Categories", () => categoriesService.getAll()],
  ["stock", "Stock", () => stockService.getAllStock()],
] as const;

export const loadDashboard = async (): Promise<DashboardData> => {
  const results = await Promise.allSettled(SOURCES.map(([, , load]) => load()));
  const counts: Partial<Counts> = {};
  const failed: string[] = [];
  let invoices: Invoice[] = [];
  results.forEach((result, index) => {
    const [key, label] = SOURCES[index];
    // Services resolve with { error } on HTTP failures rather than throwing.
    const value =
      result.status === "fulfilled"
        ? (result.value as { data?: unknown; error?: unknown })
        : null;
    if (!value || value.error) {
      failed.push(label);
      return;
    }
    if (key === "invoices")
      invoices = listOf(value.data).map(mapInvoiceFromApi);
    else counts[key] = countOf(value.data);
  });
  return { invoices, counts, failed };
};
