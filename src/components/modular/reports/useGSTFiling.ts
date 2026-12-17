import { useCallback, useEffect, useMemo, useState } from "react";
import { invoicesService } from "../../../services/apiService";
import { useToast } from "../../Toast";
import {
  asRecord,
  buildGSTReport,
  gstPeriod,
  gst3BRows,
  invoiceList,
  zeroGST,
  type GSTInvoice,
  type GSTInvoiceOverride,
  type GSTSettings,
  type GST3BManual,
  type GSTAmounts,
  type RawRecord,
} from "../../../utils/gstReport";
import { downloadGSTWorkingPaper } from "../../../utils/gstReportExport";

export const currency = (value: number) =>
  Number.isFinite(value)
    ? value.toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2,
      })
    : "Not available";
export const months = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3];
export const amountKeys = ["taxable", "igst", "cgst", "sgst", "cess"] as const;
export const amountLabels = {
  taxable: "Taxable value",
  igst: "IGST",
  cgst: "CGST",
  sgst: "SGST / UTGST",
  cess: "Cess",
};
const currentParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
}).formatToParts(new Date());
export const currentYear = Number(
  currentParts.find((p) => p.type === "year")?.value,
);
export const currentMonth = Number(
  currentParts.find((p) => p.type === "month")?.value,
);
export const currentFY = currentYear - (currentMonth < 4 ? 1 : 0);

export type GSTView = "all" | "pending" | "reviewed" | "excluded";

/**
 * GST filing state, invoice loading, the review / GSTR-3B drafts and the
 * working-paper export, shared by the classic GSTFilingReport and the
 * new-UI GstScreen. Moved unchanged from GSTFilingReport.
 */
export function useGSTFiling() {
  const { showToast } = useToast();
  const [raw, setRaw] = useState<RawRecord[]>([]),
    [loading, setLoading] = useState(false),
    [loaded, setLoaded] = useState(false),
    [error, setError] = useState("");
  const [fy, setFY] = useState(currentFY),
    [frequency, setFrequency] = useState<"monthly" | "quarterly">("monthly"),
    [period, setPeriod] = useState(currentMonth);
  const [settings, setSettings] = useState<GSTSettings>({
    gstin: "",
    rate: "",
    hsnDigits: 6,
    priceBasis: "line",
    confirmed: false,
  });
  const [overrides, setOverrides] = useState<
    Record<string, GSTInvoiceOverride>
  >({});
  const [manualPeriods, setManualPeriods] = useState<
      Record<string, GST3BManual>
    >({}),
    [reconciled, setReconciled] = useState(false),
    [exporting, setExporting] = useState(false);
  const [editing, setEditing] = useState<GSTInvoice | null>(null),
    [draft, setDraft] = useState<GSTInvoiceOverride>({});
  const [manualKey, setManualKey] = useState<string | null>(null),
    [manualDraft, setManualDraft] = useState<GSTAmounts>(zeroGST());
  const [view, setView] = useState<GSTView>("all");
  const range = useMemo(
    () => gstPeriod(fy, frequency, period),
    [fy, frequency, period],
  );
  const report = useMemo(
    () => buildGSTReport(raw, settings, overrides, range.start, range.end),
    [raw, settings, overrides, range],
  );
  const manualScope = `${settings.gstin}|${range.start}|${range.end}`;
  const manual = useMemo(
    () => manualPeriods[manualScope] || {},
    [manualPeriods, manualScope],
  );
  const setManual = (update: (previous: GST3BManual) => GST3BManual) =>
    setManualPeriods((previous) => ({
      ...previous,
      [manualScope]: update(previous[manualScope] || {}),
    }));
  const threeB = useMemo(() => gst3BRows(report, manual), [report, manual]);
  const periodLabel =
    frequency === "monthly" ? range.start.slice(0, 7) : `${fy}-Q${period + 1}`;
  const load = useCallback(async () => {
    setLoading(true);
    setLoaded(false);
    setError("");
    try {
      const result = await invoicesService.getAll();
      if (result.error) throw new Error(result.error);
      const list = invoiceList(result.data),
        body = asRecord(result.data),
        meta = asRecord(body.pagination ?? body.meta);
      const count = Number(
        meta.total ?? meta.totalCount ?? body.totalInvoices ?? body.totalCount,
      );
      if (Number.isFinite(count) && count > list.length)
        throw new Error(
          `Only ${list.length} of ${count} invoices were returned. A complete invoice dataset is required.`,
        );
      setRaw(list);
      setOverrides({});
      setReconciled(false);
      setLoaded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load invoices");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const changeSettings = (patch: Partial<GSTSettings>) => {
    setSettings((previous) => ({ ...previous, ...patch, confirmed: false }));
    setReconciled(false);
  };
  const review = (invoice: GSTInvoice) => {
    setEditing(invoice);
    setDraft({
      ...overrides[invoice.key],
      pos: invoice.pos,
      gstin: invoice.recipient,
      consumer: !invoice.registered,
      lines: Object.fromEntries(
        invoice.lines.map((line) => [
          line.index,
          { hsn: line.hsn, uqc: line.uqc, rate: line.rate, cess: line.cess },
        ]),
      ),
    });
  };
  const saveReview = () => {
    if (!editing) return;
    setOverrides((previous) => ({
      ...previous,
      [editing.key]: { ...draft, reviewed: true },
    }));
    setEditing(null);
    setReconciled(false);
  };
  const shown = report.invoices.filter(
    (invoice) =>
      view === "all" ||
      (view === "excluded" && invoice.excluded) ||
      (view === "pending" && !invoice.excluded && invoice.issues.length > 0) ||
      (view === "reviewed" && !invoice.excluded && !invoice.issues.length),
  );
  const exportReport = async () => {
    setExporting(true);
    try {
      await downloadGSTWorkingPaper(
        report,
        settings,
        manual,
        periodLabel,
        reconciled,
      );
      showToast("GST working paper downloaded", "success");
    } catch {
      showToast("Could not export GST working paper", "error");
    } finally {
      setExporting(false);
    }
  };
  return {
    raw,
    loading,
    loaded,
    error,
    fy,
    setFY,
    frequency,
    setFrequency,
    period,
    setPeriod,
    settings,
    setSettings,
    manual,
    setManual,
    reconciled,
    setReconciled,
    exporting,
    editing,
    setEditing,
    draft,
    setDraft,
    manualKey,
    setManualKey,
    manualDraft,
    setManualDraft,
    view,
    setView,
    range,
    report,
    threeB,
    periodLabel,
    load,
    changeSettings,
    review,
    saveReview,
    shown,
    exportReport,
  };
}

export type GSTFiling = ReturnType<typeof useGSTFiling>;
