import { Lock } from "lucide-react";
import TabInnerContent from "../Layout/tabInnerlayout";
import { type PreInvoicesScreen } from "./usePreInvoicesScreen";
import PreInvoiceFormDialog from "../modular/preinvoices/PreInvoiceFormDialog";
import PreInvoiceDetailDialog from "../modular/preinvoices/PreInvoiceDetailDialog";
import { type PreInvoiceAccess } from "../../hooks/usePreInvoiceAccess";

export function PreInvoicesNoAccess() {
  return (
    <TabInnerContent title="Pre-invoices">
      <div className="glass-card mx-auto flex max-w-lg flex-col items-center gap-3 p-8 text-center">
        <Lock className="h-8 w-8 text-slate-400" aria-hidden="true" />
        <p className="text-sm text-slate-600 dark:text-white/60">
          You need the <code className="font-mono">preinvoices.read</code>{" "}
          permission to view pre-invoices.
        </p>
      </div>
    </TabInnerContent>
  );
}

/** Detail and form drawers of Pre-invoices (classic tab and new UI). */
export function PreInvoiceDialogs({
  s,
  access,
  onOpenQuotation,
}: {
  s: PreInvoicesScreen;
  access: PreInvoiceAccess;
  onOpenQuotation: (quotationId: string) => void;
}) {
  const { detailId, detailKey, setDetailId, setForm, form, load, handleSaved } =
    s;
  return (
    <>
      {detailId && (
        <PreInvoiceDetailDialog
          key={`${detailId}-${detailKey}`}
          preInvoiceId={detailId}
          access={access}
          onClose={() => setDetailId(null)}
          onEdit={(doc, link) => {
            setDetailId(null);
            setForm({ preInvoice: doc, link });
          }}
          onChanged={() => void load()}
          onOpenQuotation={(quotationId) => {
            setDetailId(null);
            onOpenQuotation(quotationId);
          }}
        />
      )}

      {access.canManage && form && (
        <PreInvoiceFormDialog
          preInvoice={form.preInvoice}
          activeLink={form.link}
          onClose={() => setForm(null)}
          onSaved={handleSaved}
        />
      )}
    </>
  );
}
