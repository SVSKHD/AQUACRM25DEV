import { useEffect, useState, type ReactNode } from "react";
import { Check, Sparkles, X } from "lucide-react";
import SidebarDialog from "../../ui/SidebarDialog";
import {
  LiquidButton,
  LiquidCheckbox,
  LiquidInput,
  LiquidTextarea,
  SidebarRequestBanner,
} from "../../ui/liquid";
import { useToast } from "../../Toast";
import { productAiService } from "../../../services/productAiService";
import {
  normalizeProductFill,
  productAiErrorText,
  type ProductFill,
} from "../../../utils/productAi";
import { stripHtml } from "../../../utils/blogList";
import { sanitizeHtml } from "../../../utils/sanitizeHtml";
import type { ProductForm } from "./productForm";

/*
 * "Fill with Claude" in Add/Edit Product: asks first, Claude writes the
 * description, keywords and the product page's SEO, staff tick what to use.
 * The SEO card stays in the form (editable) and is saved after the product.
 */

type Pick = { description: boolean; keywords: boolean; seo: boolean };

export default function ProductClaudeFill({
  form,
  categoryLabel,
  subcategoryLabel,
  onChange,
}: {
  form: ProductForm;
  categoryLabel?: string;
  subcategoryLabel?: string;
  onChange: (patch: Partial<ProductForm>) => void;
}) {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProductFill | null>(null);
  const [pick, setPick] = useState<Pick>({
    description: true,
    keywords: true,
    seo: true,
  });

  useEffect(() => {
    if (!open) return;
    setBusy(false);
    setError(null);
    setResult(null);
    setPick({ description: true, keywords: true, seo: true });
  }, [open]);

  const hasName = form.title.trim().length >= 3;
  const hasDescription = stripHtml(String(form.description || "")).length > 0;

  const ask = async () => {
    setBusy(true);
    setError(null);
    const response = await productAiService.fill({
      title: form.title,
      brand: form.brand,
      category: categoryLabel,
      subcategory: subcategoryLabel,
      keywords: form.keywords,
      sku: form.sku,
      description: form.description,
      ...(note.trim() && { note: note.trim() }),
    });
    setBusy(false);
    if (response.error) {
      setError(productAiErrorText(response));
      return;
    }
    const filled = normalizeProductFill(response.data);
    if (!filled) {
      setError("Claude returned nothing usable. Try again.");
      return;
    }
    setResult(filled);
  };

  const apply = () => {
    if (!result) return;
    const patch: Partial<ProductForm> = {};
    if (pick.description) patch.description = result.description;
    if (pick.keywords) patch.keywords = result.keywords.join(", ");
    if (pick.seo) patch.claudeSeo = result.seo;
    onChange(patch);
    setOpen(false);
    showToast(
      pick.seo
        ? "Claude's text is in the form. The SEO is saved when you save the product."
        : "Claude's text is in the form. Review it, then save the product.",
      "success",
    );
  };

  const seo = form.claudeSeo;
  const updateSeo = (patch: Partial<NonNullable<ProductForm["claudeSeo"]>>) =>
    seo && onChange({ claudeSeo: { ...seo, ...patch } });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-400/20 bg-violet-400/10 px-4 py-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-violet-100">Fill with Claude</p>
          <p className="mt-0.5 text-[11px] leading-5 text-white/50">
            {hasName
              ? "Claude writes the description, keywords and the product page's SEO from what you've typed. It asks first; you pick what to use."
              : "Type the product name (and brand) first, then Claude can write the rest."}
          </p>
        </div>
        <LiquidButton
          type="button"
          variant="primary"
          disabled={!hasName}
          onClick={() => setOpen(true)}
        >
          <Sparkles />
          Fill with Claude
        </LiquidButton>
      </div>

      {seo && (
        <div className="space-y-3 rounded-2xl border border-sky-400/20 bg-sky-400/5 px-4 py-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-sky-100">
                Product page SEO from Claude
              </p>
              <p className="mt-0.5 text-[11px] text-white/50">
                Saved for the product's page when you save the product. Edit it
                here if needed.
              </p>
            </div>
            <LiquidButton
              type="button"
              variant="soft"
              onClick={() => onChange({ claudeSeo: null })}
              className="min-h-0 px-2.5 py-1 text-xs"
            >
              <X className="h-3.5 w-3.5" /> Don't save SEO
            </LiquidButton>
          </div>
          <LiquidInput
            label={`SEO title (${seo.title.length}/120)`}
            maxLength={120}
            value={seo.title}
            onChange={(event) => updateSeo({ title: event.target.value })}
          />
          <LiquidTextarea
            label={`Meta description (${seo.description.length}/500)`}
            rows={3}
            maxLength={500}
            value={seo.description}
            onChange={(event) => updateSeo({ description: event.target.value })}
          />
          <p className="text-[11px] leading-5 text-white/50">
            SEO keywords: {seo.keywords.join(", ") || "none"}
          </p>
        </div>
      )}

      <SidebarDialog
        open={open}
        onClose={() => setOpen(false)}
        busy={busy}
        size={result ? "lg" : "md"}
        widthStorageKey="aquacrm:product-claude-fill-width"
        title={
          result
            ? "Review Claude's product text"
            : "Fill this product with Claude?"
        }
        description={
          result
            ? "Tick what to put in the form. Nothing is saved until you save the product."
            : `Claude writes from: ${[form.title, form.brand, categoryLabel].filter(Boolean).join(" · ")}`
        }
        footer={
          result ? (
            <>
              <LiquidButton
                type="button"
                variant="soft"
                onClick={() => setOpen(false)}
              >
                Discard
              </LiquidButton>
              <LiquidButton
                type="button"
                variant="primary"
                disabled={!pick.description && !pick.keywords && !pick.seo}
                onClick={apply}
              >
                <Check />
                Use selected
              </LiquidButton>
            </>
          ) : (
            <>
              <LiquidButton
                type="button"
                variant="soft"
                disabled={busy}
                onClick={() => setOpen(false)}
              >
                Cancel
              </LiquidButton>
              <LiquidButton
                type="button"
                variant="primary"
                autoFocus
                disabled={busy}
                onClick={() => void ask()}
              >
                <Sparkles />
                {busy ? "Claude is writing…" : "Yes, fill with Claude"}
              </LiquidButton>
            </>
          )
        }
      >
        <SidebarRequestBanner
          state={error ? "error" : "idle"}
          message={error}
          title="Claude couldn't fill this product"
          onDismiss={() => setError(null)}
        />

        {!result ? (
          <div className="space-y-4 text-sm text-white/70">
            <ul className="list-disc space-y-1 pl-5 text-xs leading-5">
              <li>Description (intro, key features, why buy from AquaKart)</li>
              <li>Keywords for the product</li>
              <li>
                SEO for the product page (title, meta description, keywords)
              </li>
            </ul>
            <p className="text-xs leading-5 text-white/50">
              Price, stock, GTIN and category are never changed. Claude only
              uses what you've typed, so add key specs (capacity, model) to the
              name or description first for better text.
              {hasDescription &&
                " Your current description is used as notes and is replaced only if you tick it."}
            </p>
            <LiquidTextarea
              label="Note for Claude (optional)"
              rows={3}
              maxLength={300}
              value={note}
              disabled={busy}
              onChange={(event) => setNote(event.target.value)}
              placeholder="e.g. 20 L resin, for 2-3 BHK homes, borewell water"
            />
          </div>
        ) : (
          <div className="space-y-4">
            <ReviewBlock
              label="Description"
              checked={pick.description}
              onToggle={(description) =>
                setPick((p) => ({ ...p, description }))
              }
            >
              <div
                className="product-claude-preview max-h-72 overflow-y-auto text-xs leading-5 text-white/75"
                // Sanitised on the server too (simple tags, no attributes).
                dangerouslySetInnerHTML={{
                  __html: sanitizeHtml(result.description),
                }}
              />
            </ReviewBlock>
            <ReviewBlock
              label="Keywords"
              checked={pick.keywords}
              onToggle={(keywords) => setPick((p) => ({ ...p, keywords }))}
            >
              <p className="text-xs text-white/75">
                {result.keywords.join(", ")}
              </p>
            </ReviewBlock>
            <ReviewBlock
              label="SEO for the product page (saved with the product)"
              checked={pick.seo}
              onToggle={(value) => setPick((p) => ({ ...p, seo: value }))}
            >
              <p className="text-sm font-bold text-white">{result.seo.title}</p>
              <p className="mt-1 text-xs text-white/65">
                {result.seo.description}
              </p>
              <p className="mt-1 text-[11px] text-white/45">
                {result.seo.keywords.join(", ")}
              </p>
            </ReviewBlock>
          </div>
        )}
      </SidebarDialog>
    </>
  );
}

function ReviewBlock({
  label,
  checked,
  onToggle,
  children,
}: {
  label: string;
  checked: boolean;
  onToggle: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <div
      className={`rounded-2xl border px-4 py-3 ${checked ? "border-violet-400/30 bg-violet-400/5" : "border-white/10 bg-white/5 opacity-70"}`}
    >
      <LiquidCheckbox
        label={label}
        checked={checked}
        onChange={(event) => onToggle(event.target.checked)}
      />
      <div className="mt-2">{children}</div>
    </div>
  );
}
