import { ClipboardCheck } from "lucide-react";
import {
  LiquidButton,
  LiquidCheckbox,
  LiquidInput,
  LiquidPanel,
  LiquidSelect,
} from "../../ui/liquid";
import SidebarDialog from "../../ui/SidebarDialog";
import {
  GST_STATES,
  GST_UQC,
  GST3B_MANUAL_ROWS,
  money,
} from "../../../utils/gstReport";
import {
  amountKeys,
  amountLabels,
  currency,
  type GSTFiling,
} from "./useGSTFiling";

/** The invoice review and GSTR-3B amount drawers (classic and new UI). */
export function GSTDialogs({ g }: { g: GSTFiling }) {
  const {
    editing,
    setEditing,
    draft,
    setDraft,
    saveReview,
    manualKey,
    setManualKey,
    manualDraft,
    setManualDraft,
    setManual,
    setReconciled,
  } = g;
  return (
    <>
      <SidebarDialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Review GST: ${editing?.number || "invoice"}`}
        size="lg"
        widthStorageKey="aquacrm:gst-review-width"
        footer={
          <>
            <LiquidButton onClick={() => setEditing(null)}>Cancel</LiquidButton>
            <LiquidButton variant="primary" onClick={saveReview}>
              <ClipboardCheck className="h-4 w-4" />
              Save report review
            </LiquidButton>
          </>
        }
      >
        {editing && (
          <div className="space-y-4">
            <p className="text-sm text-slate-500">
              Customer: {editing.customer || "Missing"} - Saved total:{" "}
              {currency(editing.total)}. Correct source amounts or document
              numbers in Invoices if they do not reconcile.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <LiquidSelect
                label="Actual place of supply"
                value={draft.pos || ""}
                onChange={(event) =>
                  setDraft((previous) => ({
                    ...previous,
                    pos: event.target.value,
                  }))
                }
              >
                <option value="">Select state / territory</option>
                {Object.entries(GST_STATES).map(([code, label]) => (
                  <option key={code} value={code}>
                    {code} - {label}
                  </option>
                ))}
              </LiquidSelect>
              <LiquidInput
                label="Recipient GSTIN (registered customer)"
                disabled={draft.consumer}
                value={draft.gstin || ""}
                maxLength={15}
                onChange={(event) =>
                  setDraft((previous) => ({
                    ...previous,
                    gstin: event.target.value.toUpperCase(),
                  }))
                }
              />
            </div>
            <LiquidCheckbox
              wrapperClassName="text-sm"
              checked={Boolean(draft.consumer)}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  consumer: event.target.checked,
                }))
              }
              label="Recipient is unregistered (B2C)"
            />
            <LiquidCheckbox
              wrapperClassName="text-sm"
              checked={Boolean(draft.regular)}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  regular: event.target.checked,
                }))
              }
              label="Confirmed regular domestic sale with no reverse charge, export/SEZ or credit/debit-note treatment"
            />
            {editing.lines.map((line) => (
              <LiquidPanel key={line.index} className="p-4">
                <h4 className="font-semibold">
                  {line.index + 1}. {line.name || "Missing product name"}
                </h4>
                <p className="mt-1 text-xs text-slate-500">
                  Quantity {line.quantity} - Saved amount{" "}
                  {currency(line.amount)}
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(["hsn", "uqc", "rate", "cess"] as const).map((field) =>
                    field === "uqc" ? (
                      <LiquidSelect
                        key={field}
                        label="GST UQC"
                        value={draft.lines?.[line.index]?.uqc || ""}
                        onChange={(event) =>
                          setDraft((previous) => ({
                            ...previous,
                            lines: {
                              ...previous.lines,
                              [line.index]: {
                                ...previous.lines?.[line.index],
                                uqc: event.target.value,
                              },
                            },
                          }))
                        }
                      >
                        <option value="">Select UQC</option>
                        {GST_UQC.map((uqc) => (
                          <option key={uqc} value={uqc}>
                            {uqc}
                          </option>
                        ))}
                      </LiquidSelect>
                    ) : (
                      <LiquidInput
                        key={field}
                        label={
                          field === "hsn"
                            ? "HSN / SAC"
                            : field === "rate"
                              ? "GST rate (%)"
                              : "Cess amount included in this line"
                        }
                        type={field === "hsn" ? "text" : "number"}
                        min="0"
                        step="0.01"
                        value={draft.lines?.[line.index]?.[field] || ""}
                        onChange={(event) =>
                          setDraft((previous) => ({
                            ...previous,
                            lines: {
                              ...previous.lines,
                              [line.index]: {
                                ...previous.lines?.[line.index],
                                [field]: event.target.value,
                              },
                            },
                          }))
                        }
                      />
                    ),
                  )}
                </div>
              </LiquidPanel>
            ))}
            <LiquidCheckbox
              wrapperClassName="text-sm"
              checked={Boolean(draft.exclude)}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  exclude: event.target.checked,
                }))
              }
              label="Exclude this document from the working sales totals"
            />
            <p className="text-xs text-slate-500">
              Saving confirms your review; validation issues still keep the
              invoice out of totals.
            </p>
          </div>
        )}
      </SidebarDialog>
      <SidebarDialog
        open={Boolean(manualKey)}
        onClose={() => setManualKey(null)}
        title={
          GST3B_MANUAL_ROWS.find(([key]) => key === manualKey)?.[1] ||
          "GSTR-3B amounts"
        }
        size="md"
        widthStorageKey="aquacrm:gst-3b-width"
        footer={
          <>
            <LiquidButton onClick={() => setManualKey(null)}>
              Cancel
            </LiquidButton>
            <LiquidButton
              variant="primary"
              disabled={amountKeys.some(
                (key) => !Number.isFinite(manualDraft[key]),
              )}
              onClick={() => {
                if (manualKey) {
                  const rounded = { ...manualDraft };
                  for (const key of amountKeys)
                    rounded[key] = money(rounded[key]);
                  setManual((previous) => ({
                    ...previous,
                    [manualKey]: rounded,
                  }));
                  setReconciled(false);
                  setManualKey(null);
                }
              }}
            >
              Save reconciliation amounts
            </LiquidButton>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {amountKeys
            .filter(
              (key) =>
                key !== "taxable" ||
                (!manualKey?.startsWith("itc") &&
                  !manualKey?.startsWith("reversal") &&
                  !["reclaimed", "ineligible"].includes(manualKey || "")),
            )
            .map((key) => (
              <LiquidInput
                key={key}
                label={amountLabels[key]}
                type="number"
                step="0.01"
                value={manualDraft[key]}
                onChange={(event) =>
                  setManualDraft((previous) => ({
                    ...previous,
                    [key]: Number(event.target.value),
                  }))
                }
              />
            ))}
        </div>
        <p className="mt-4 text-xs text-slate-500">
          Enter ledger-reconciled amounts for this period. No purchases or ITC
          are inferred from product cost prices.
        </p>
      </SidebarDialog>
    </>
  );
}
