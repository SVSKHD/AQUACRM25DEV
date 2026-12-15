import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ImagePlus, Star, Wand2 } from "lucide-react";
import SidebarDialog from "../../ui/SidebarDialog";
import { LiquidButton, SidebarRequestBanner } from "../../ui/liquid";
import { useToast } from "../../Toast";
import { productAiService } from "../../../services/productAiService";
import {
  formatUsd,
  newImageRequestId,
  normalizeImageResult,
  normalizeImageStatus,
  productAiErrorText,
  type ProductImageMode,
  type ProductImageResult,
  type ProductImageStatus,
} from "../../../utils/productAi";
import { startUploadTask } from "../../../utils/uploadTasks";
import type { CatalogPhoto } from "../../../utils/productList";
import type { ProductForm } from "./productForm";

/*
 * "Create with GPT Image" next to the product photos:
 *  - Clean up first photo: the real photo becomes a clean studio shot on
 *    white (same product, same labels).
 *  - Generate from text: a plain, unbranded picture from the name, with a
 *    warning that it may not match the real product.
 * Each picture is one paid call (shared image budget). The progress shows in
 * the bottom pop-up; the result is added to the photos only when chosen, and
 * reaches the product only when it is saved.
 */

const MODE_COPY: Record<
  ProductImageMode,
  { title: string; action: string; explain: string }
> = {
  cleanup: {
    title: "Clean up the first photo with GPT Image?",
    action: "Clean up photo",
    explain:
      "GPT Image keeps the same product (shape, colours, labels) and puts it on a clean white background with studio light and a soft shadow, centred and square.",
  },
  generate: {
    title: "Generate a product picture from text?",
    action: "Generate picture",
    explain:
      "GPT Image draws a clean studio picture of this kind of product from its name and description, without logos or brand text.",
  },
};

export default function ProductImageCreator({
  form,
  categoryLabel,
  onAddPhoto,
}: {
  form: ProductForm;
  categoryLabel?: string;
  onAddPhoto: (photo: CatalogPhoto, asMain: boolean) => void;
}) {
  const { showToast } = useToast();
  const [mode, setMode] = useState<ProductImageMode | null>(null);
  const [status, setStatus] = useState<ProductImageStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProductImageResult | null>(null);
  // Kept after a failed send so "Try again" can't pay twice for one press.
  const requestIdRef = useRef<string | null>(null);

  const sourcePhoto = form.photos[0]?.secure_url || "";
  const hasName = form.title.trim().length >= 3;

  useEffect(() => {
    if (!mode) return;
    let cancelled = false;
    setStatus(null);
    setStatusError(null);
    setError(null);
    setResult(null);
    requestIdRef.current = null;
    void productAiService.imageStatus().then((response) => {
      if (cancelled) return;
      if (response.error) setStatusError(productAiErrorText(response));
      else setStatus(normalizeImageStatus(response.data));
    });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const close = () => {
    if (!busy) setMode(null);
  };

  const create = async () => {
    if (!mode) return;
    requestIdRef.current ||= newImageRequestId();
    setBusy(true);
    setError(null);
    const task = startUploadTask(
      mode === "cleanup" ? "Cleaning up the photo" : "Making a product picture",
      mode === "cleanup"
        ? "Sending the photo to GPT Image… (usually under a minute)"
        : "GPT Image is drawing the picture… (usually under a minute)",
    );
    const response = await productAiService.createImage({
      mode,
      requestId: requestIdRef.current,
      title: form.title,
      brand: form.brand,
      category: categoryLabel,
      description: form.description,
      ...(mode === "cleanup" && { photo: sourcePhoto }),
    });
    setBusy(false);
    if (response.error) {
      const message = productAiErrorText(response);
      setError(message);
      task.fail(message);
      // A refused request (not a lost connection) gets a fresh id next time.
      if (response.code !== "NETWORK_ERROR" && response.code !== "TIMEOUT")
        requestIdRef.current = null;
      return;
    }
    const picture = normalizeImageResult(response.data);
    if (!picture) {
      const message = "GPT Image returned no picture. Try again.";
      setError(message);
      task.fail(message);
      requestIdRef.current = null;
      return;
    }
    requestIdRef.current = null;
    setResult(picture);
    task.done(
      picture.reused
        ? "Picture ready (already made, not charged again)."
        : `Picture ready · ${formatUsd(picture.costUsd)}`,
    );
  };

  const add = (asMain: boolean) => {
    if (!result) return;
    onAddPhoto({ id: result.publicId, secure_url: result.url }, asMain);
    showToast(
      asMain
        ? "Added as the main photo. Save the product to keep it."
        : "Added to the photos. Save the product to keep it.",
      "success",
    );
    setMode(null);
  };

  const copy = mode ? MODE_COPY[mode] : null;
  const price = mode && status ? status.estimateUsd[mode] : null;
  const blocked =
    !status?.ready ||
    (status.dailyLimit > 0 && status.usedToday >= status.dailyLimit) ||
    (price !== null && price > status.remainingUsd);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-white">Create with GPT Image</p>
          <p className="mt-0.5 text-[11px] leading-5 text-white/50">
            Clean up your first photo into a neat white-background shot, or
            generate one from the name. Paid per picture; you choose before it
            is added.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <LiquidButton
            type="button"
            variant="primary"
            disabled={!sourcePhoto || !hasName}
            title={
              sourcePhoto
                ? "Turn the first photo into a clean studio shot"
                : "Add a photo first"
            }
            onClick={() => setMode("cleanup")}
          >
            <Wand2 />
            Clean up first photo
          </LiquidButton>
          <LiquidButton
            type="button"
            variant="soft"
            disabled={!hasName}
            title={
              hasName
                ? "Draw a picture from the name"
                : "Type the product name first"
            }
            onClick={() => setMode("generate")}
          >
            <ImagePlus />
            Generate from text
          </LiquidButton>
        </div>
      </div>

      <SidebarDialog
        open={mode !== null}
        onClose={close}
        busy={busy}
        size="md"
        widthStorageKey="aquacrm:product-gpt-image-width"
        title={result ? "Your new product picture" : copy?.title || ""}
        description={
          result ? "Choose where to add it, or discard it." : copy?.explain
        }
        footer={
          result ? (
            <>
              <LiquidButton
                type="button"
                variant="soft"
                onClick={() => setMode(null)}
              >
                Discard
              </LiquidButton>
              <LiquidButton
                type="button"
                variant="soft"
                onClick={() => add(false)}
              >
                <ImagePlus />
                Add as extra photo
              </LiquidButton>
              <LiquidButton
                type="button"
                variant="primary"
                onClick={() => add(true)}
              >
                <Star />
                Add as main photo
              </LiquidButton>
            </>
          ) : (
            <>
              <LiquidButton
                type="button"
                variant="soft"
                disabled={busy}
                onClick={close}
              >
                Cancel
              </LiquidButton>
              <LiquidButton
                type="button"
                variant="primary"
                autoFocus
                disabled={busy || blocked}
                onClick={() => void create()}
              >
                <Wand2 />
                {busy
                  ? "GPT Image is working…"
                  : error && requestIdRef.current
                    ? "Try again"
                    : `${copy?.action || "Create"}${price !== null ? ` · ${formatUsd(price)}` : ""}`}
              </LiquidButton>
            </>
          )
        }
      >
        <SidebarRequestBanner
          state={error ? "error" : statusError ? "error" : "idle"}
          message={error || statusError}
          title={error ? "No picture made" : "GPT Image status unavailable"}
          onDismiss={() => {
            setError(null);
            setStatusError(null);
          }}
        />

        {result ? (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-white">
              <img
                src={result.url}
                alt={`GPT Image picture of ${form.title}`}
                className="mx-auto aspect-square w-full max-w-md object-contain"
              />
            </div>
            <p className="text-[11px] text-white/45">
              {result.model} ·{" "}
              {result.reused
                ? "already made earlier, not charged again"
                : `cost ${formatUsd(result.costUsd)}`}
              {result.mode === "generate" &&
                " · check it looks like the real product before you publish"}
            </p>
          </div>
        ) : (
          <div className="space-y-4 text-sm">
            {mode === "cleanup" && sourcePhoto && (
              <div>
                <p className="mb-1 text-xs font-bold text-white/60">
                  From this photo
                </p>
                <img
                  src={sourcePhoto}
                  alt="First product photo"
                  className="h-40 w-40 rounded-xl border border-white/10 object-cover"
                />
              </div>
            )}

            {mode === "generate" && (
              <p className="flex items-start gap-2 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-xs leading-5 text-amber-100">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />A generated
                picture may not match the real product (shape, colour, parts)
                and has no brand marks. Use it only until you have a real photo,
                and check it before you publish.
              </p>
            )}

            {!status && !statusError && (
              <p className="text-xs text-white/50">Checking GPT Image…</p>
            )}

            {status && (
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-white/70">
                {status.ready ? (
                  <>
                    <p>
                      {status.model} · about{" "}
                      <strong className="text-white">{formatUsd(price)}</strong>{" "}
                      for this picture
                    </p>
                    <p
                      className={`mt-1 ${status.low ? "text-amber-200" : "text-white/50"}`}
                    >
                      Budget left {formatUsd(status.remainingUsd)} · pictures
                      today {status.usedToday}/{status.dailyLimit}
                    </p>
                    {blocked && (
                      <p className="mt-1 text-rose-200">
                        Not enough budget or today's limit is reached.
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <p className="font-bold text-amber-100">
                      GPT Image isn't ready
                    </p>
                    <ul className="mt-1 list-disc pl-5 text-white/60">
                      {status.problems.map((problem) => (
                        <li key={problem}>{problem}</li>
                      ))}
                    </ul>
                    <p className="mt-1 text-white/50">
                      Set it up in Blog Automation → Settings → Image
                      generation.
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </SidebarDialog>
    </>
  );
}
