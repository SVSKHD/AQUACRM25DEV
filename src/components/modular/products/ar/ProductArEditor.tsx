import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { useToast } from "../../../Toast";
import FormSection from "../../../ui/FormSection";
import {
  LiquidButton,
  LiquidCheckbox,
  LiquidDropdown,
  LiquidFileButton,
  LiquidInput,
  LiquidTextarea,
  SidebarRequestBanner,
} from "../../../ui/liquid";
import {
  productArService,
  type ArAssetKind,
  type ArConfigPatch,
  type ArDetail,
  type ArFrontAxis,
  type ArPlacement,
  type ArSourceType,
} from "../../../../services/productArService";
import {
  AR_STATUS,
  canRequestModel,
  fileSize,
  isDoubtfulSize,
  PLACEMENTS,
  sizeText,
  SOURCES,
} from "../../../../utils/productAr";

const ModelPreview = lazy(() => import("./ModelPreview"));

type Form = {
  length: string;
  width: string;
  height: string;
  frontAxis: string;
  placement: string;
  sourceType: string;
  sourceReference: string;
  checked: boolean;
};

const formOf = (item: ArDetail): Form => ({
  length: String(item.dimensionsMm?.length ?? ""),
  width: String(item.dimensionsMm?.width ?? ""),
  height: String(item.dimensionsMm?.height ?? ""),
  frontAxis: item.frontAxis || "",
  placement: item.placement || "",
  sourceType: item.dimensionSource?.type || "",
  sourceReference: item.dimensionSource?.reference || "",
  checked: item.dimensionsVerified,
});

const FILES: {
  kind: ArAssetKind;
  name: string;
  use: string;
  accept: string;
}[] = [
  { kind: "glb", name: "GLB", use: "Android and 3D view", accept: ".glb" },
  { kind: "usdz", name: "USDZ", use: "iPhone and iPad", accept: ".usdz" },
  {
    kind: "poster",
    name: "Poster",
    use: "Optional picture shown while the model loads",
    accept: "image/jpeg,image/png,image/webp",
  },
];

const when = (value?: string | null) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

/**
 * AR settings of one product: size, placement, model files, preview, review
 * and the public switch. Each action saves on its own, so nothing here depends
 * on the product form around it. Not a <form>: it is also shown next to one.
 */
export default function ProductArEditor({
  productId,
  service = productArService,
  onChanged,
}: {
  productId: string;
  service?: typeof productArService;
  onChanged?: (item: ArDetail) => void;
}) {
  const fieldId = useId();
  const [item, setItem] = useState<ArDetail | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [note, setNote] = useState("");
  // Name of the running action, "" when idle.
  const [busy, setBusy] = useState("load");
  const { showToast } = useToast();
  // Errors stay in the panel; success is a toast, so nothing moves.
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);
  const mounted = useRef(true);

  const load = useCallback(async () => {
    setBusy("load");
    setError("");
    const result = await service.detail(productId);
    if (!mounted.current) return;
    setBusy("");
    if (result.data) {
      setItem(result.data);
      setForm(formOf(result.data));
    } else setError(result.error || "Could not load the AR settings.");
  }, [productId, service]);

  // The button that failed can be far below the message.
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [error]);

  useEffect(() => {
    mounted.current = true;
    void load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  const run = async (
    name: string,
    action: () => ReturnType<typeof service.save>,
    done: string,
    keepForm = true,
  ) => {
    if (busy) return;
    setBusy(name);
    setError("");
    const result = await action();
    if (!mounted.current) return;
    setBusy("");
    if (!result.data) {
      setError(result.error || "Not saved.");
      return;
    }
    setItem(result.data);
    if (!keepForm) setForm(formOf(result.data));
    const problems = name.startsWith("upload-")
      ? result.data.validationErrors.length
      : 0;
    if (problems)
      showToast(
        "File stored, but the model doesn't match the verified size. See the list below the files.",
        "error",
      );
    else showToast(done, "success");
    onChanged?.(result.data);
  };

  if (!item || !form)
    return (
      <div className="min-h-[16rem]">
        <SidebarRequestBanner
          state={error ? "error" : "idle"}
          message={error}
          title="AR settings not loaded"
        />
        {busy ? (
          <p role="status" className="text-sm text-white/70">
            Loading AR settings
          </p>
        ) : (
          <LiquidButton type="button" onClick={() => void load()}>
            Try again
          </LiquidButton>
        )}
      </div>
    );

  const patchForm = (patch: Partial<Form>) =>
    setForm((current) => current && { ...current, ...patch });
  // A changed size is not verified any more; staff tick it again.
  const patchSize = (patch: Partial<Form>) =>
    patchForm({ ...patch, checked: false });

  const saveSetup = () => {
    const patch: ArConfigPatch = {};
    const sizes = [form.length, form.width, form.height];
    if (sizes.some(Boolean)) {
      if (!sizes.every((value) => Number(value) > 0)) {
        setError("Enter length, width and height in millimetres.");
        return;
      }
      patch.dimensionsMm = {
        length: Number(form.length),
        width: Number(form.width),
        height: Number(form.height),
      };
    }
    if (form.frontAxis) patch.frontAxis = form.frontAxis as ArFrontAxis;
    if (form.placement) patch.placement = form.placement as ArPlacement;
    if (form.sourceType)
      patch.dimensionSource = {
        type: form.sourceType as ArSourceType,
        reference: form.sourceReference,
      };
    if (form.checked || item.dimensionsVerified)
      patch.verifyDimensions = form.checked;
    void run(
      "setup",
      () => service.save(productId, item.revision, patch),
      "Size and placement saved.",
      false,
    );
  };

  const upload = (kind: ArAssetKind, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPreview(false);
    void run(
      `upload-${kind}`,
      () => service.upload(productId, item.revision, { [kind]: file }),
      "File uploaded and checked. It needs approval before customers see it.",
    );
  };

  const requestModel = async () => {
    if (busy) return;
    setBusy("generate");
    setError("");
    const result = await service.requestGeneration([productId]);
    if (!mounted.current) return;
    const first = result.data?.[0];
    if (!first?.accepted) {
      setBusy("");
      setError(
        result.error || first?.reason || "The request was not accepted.",
      );
      return;
    }
    const fresh = await service.detail(productId);
    if (!mounted.current) return;
    setBusy("");
    if (fresh.data) {
      setItem(fresh.data);
      onChanged?.(fresh.data);
    }
    showToast("Model requested.", "success");
  };

  const catalogue = item.catalogueDimensions;
  const catalogueDoubtful = isDoubtfulSize(catalogue);
  const status = AR_STATUS[item.status];
  const approved = item.review?.decision === "approved";
  const canApprove =
    Boolean(item.glb && item.usdz) && !item.blockers.length && !approved;

  return (
    <div className="space-y-5">
      <div ref={errorRef}>
        <SidebarRequestBanner
          state={error ? "error" : "idle"}
          message={error}
          title="Not saved"
          onDismiss={() => setError("")}
        />
      </div>

      <FormSection
        title="AR on the website"
        description="Customers see the 3D and AR buttons only while this is on."
        actions={
          <span className={`ni-chip ${status.tone}`}>{status.label}</span>
        }
      >
        {item.blockers.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-sm text-white/80">
            {item.blockers.map((blocker) => (
              <li key={blocker}>{blocker}</li>
            ))}
          </ul>
        )}
        <LiquidButton
          type="button"
          variant={item.enabled ? "danger" : "primary"}
          disabled={
            Boolean(busy) ||
            (!item.enabled && (!approved || item.blockers.length > 0))
          }
          requestState={busy === "enable" ? "loading" : "idle"}
          loadingLabel="Saving…"
          onClick={() =>
            void run(
              "enable",
              () =>
                service.save(productId, item.revision, {
                  enabled: !item.enabled,
                }),
              item.enabled
                ? "AR is off. The buttons are gone from the product page."
                : "AR is on for this product.",
            )
          }
        >
          {item.enabled ? "Turn AR off" : "Turn AR on"}
        </LiquidButton>
      </FormSection>

      <FormSection
        title="Size and placement"
        description="Changing any of these switches AR off until the model is approved again."
      >
        <p className="text-sm text-white/80">
          In the product description:{" "}
          {catalogue?.dimensionsMm
            ? `${sizeText(catalogue.dimensionsMm)} (L × W × H)`
            : catalogue?.sourceText || "no size found"}
        </p>
        {catalogueDoubtful && (
          <p className="text-sm text-amber-800 dark:text-amber-200">
            This size needs checking: the unit or the order looks wrong. Confirm
            it with the manufacturer or measure the product.
          </p>
        )}
        {catalogue?.dimensionsMm && !catalogueDoubtful && (
          <LiquidButton
            type="button"
            disabled={Boolean(busy)}
            onClick={() =>
              patchSize({
                length: String(catalogue.dimensionsMm?.length),
                width: String(catalogue.dimensionsMm?.width),
                height: String(catalogue.dimensionsMm?.height),
                sourceType: "catalogue",
              })
            }
          >
            Use the size from the description
          </LiquidButton>
        )}
        <div className="grid min-w-0 gap-4 sm:grid-cols-3">
          {(["length", "width", "height"] as const).map((axis) => (
            <LiquidInput
              key={axis}
              label={`${axis[0].toUpperCase()}${axis.slice(1)} (mm)`}
              type="number"
              inputMode="numeric"
              min={20}
              max={5000}
              value={form[axis]}
              onChange={(event) => patchSize({ [axis]: event.target.value })}
            />
          ))}
        </div>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <LiquidDropdown
            label="Side facing the customer"
            value={form.frontAxis}
            options={[
              { value: "length", label: "Length is left to right" },
              { value: "width", label: "Width is left to right" },
            ]}
            placeholder="Choose"
            onChange={(frontAxis) => patchSize({ frontAxis })}
            wrapperClassName="min-w-0"
          />
          <LiquidDropdown
            label="Placed on"
            value={form.placement}
            options={PLACEMENTS}
            placeholder="Choose"
            onChange={(placement) => patchForm({ placement })}
            wrapperClassName="min-w-0"
          />
          <LiquidDropdown
            label="Size comes from"
            value={form.sourceType}
            options={SOURCES}
            placeholder="Choose"
            onChange={(sourceType) => patchForm({ sourceType })}
            wrapperClassName="min-w-0"
          />
          <LiquidInput
            label="Reference"
            type="text"
            maxLength={500}
            value={form.sourceReference}
            onChange={(event) =>
              patchForm({ sourceReference: event.target.value })
            }
            placeholder="Link, document or who measured it"
          />
        </div>
        <LiquidCheckbox
          label="I checked these sizes against the source"
          checked={form.checked}
          onChange={(event) => patchForm({ checked: event.target.checked })}
        />
        {item.verifiedAt && (
          <p className="text-xs text-white/55">
            Verified by {item.verifiedBy} on {when(item.verifiedAt)}
          </p>
        )}
        <div>
          <LiquidButton
            type="button"
            variant="primary"
            disabled={Boolean(busy)}
            requestState={busy === "setup" ? "loading" : "idle"}
            loadingLabel="Saving…"
            onClick={saveSetup}
          >
            Save size and placement
          </LiquidButton>
        </div>
      </FormSection>

      <FormSection
        title="Model files"
        description="Each file is checked for size, format and dimensions before it is stored. GLB up to 5 MB, USDZ up to 8 MB."
      >
        <ul className="space-y-3">
          {FILES.map(({ kind, name, use, accept }) => {
            const asset = item[kind];
            return (
              <li
                key={kind}
                className="flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{name}</p>
                  <p className="text-xs text-white/55">
                    {asset
                      ? `${fileSize(asset.bytes)}${asset.uploadedAt ? `, ${when(asset.uploadedAt)}` : ""}`
                      : use}
                  </p>
                </div>
                <div className="flex gap-2">
                  <LiquidFileButton
                    id={`${fieldId}-${kind}`}
                    variant="soft"
                    accept={accept}
                    disabled={Boolean(busy)}
                    aria-label={`${asset ? "Replace" : "Upload"} ${name}`}
                    onChange={(event) => upload(kind, event)}
                  >
                    {busy === `upload-${kind}`
                      ? "Uploading…"
                      : asset
                        ? "Replace"
                        : "Upload"}
                  </LiquidFileButton>
                  {asset && (
                    <LiquidButton
                      type="button"
                      variant="danger"
                      aria-label={`Remove ${name}`}
                      disabled={Boolean(busy)}
                      onClick={() =>
                        void run(
                          `remove-${kind}`,
                          () =>
                            service.removeAsset(productId, item.revision, kind),
                          `${name} removed.`,
                        )
                      }
                    >
                      Remove
                    </LiquidButton>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {item.validationErrors.length > 0 && (
          <ul
            className="list-disc space-y-1 pl-5 text-sm text-rose-800 dark:text-rose-100"
            aria-label="Problems in the model"
          >
            {item.validationErrors.map((problem) => (
              <li key={`${problem.code}-${problem.message}`}>
                {problem.message}
              </li>
            ))}
          </ul>
        )}
        {item.glb &&
          (preview ? (
            <Suspense
              fallback={
                <p
                  role="status"
                  className="min-h-[348px] text-sm text-white/70"
                >
                  Loading the preview
                </p>
              }
            >
              <ModelPreview
                key={item.glb.secure_url}
                url={item.glb.secure_url}
                title={item.title}
              />
            </Suspense>
          ) : (
            <LiquidButton type="button" onClick={() => setPreview(true)}>
              Show 3D preview
            </LiquidButton>
          ))}
        {(item.generation.message ||
          (item.generation.missingReferences?.length ?? 0) > 0) && (
          <div className="text-sm text-white/80">
            {item.generation.message && <p>{item.generation.message}</p>}
            {(item.generation.missingReferences?.length ?? 0) > 0 && (
              <>
                <p className="mt-2 font-semibold">Photos still needed</p>
                <ul className="list-disc space-y-1 pl-5">
                  {item.generation.missingReferences?.map((reference) => (
                    <li key={reference}>{reference}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
        <LiquidButton
          type="button"
          disabled={Boolean(busy) || !canRequestModel(item)}
          requestState={busy === "generate" ? "loading" : "idle"}
          loadingLabel="Requesting…"
          onClick={() => void requestModel()}
        >
          {item.glb || item.usdz ? "Request a new model" : "Request a model"}
        </LiquidButton>
      </FormSection>

      <FormSection
        title="Review"
        description="Check the shape, colours, labels and size in the preview first. Approving does not switch AR on."
      >
        {item.review && (
          <p className="text-sm text-white/80">
            {approved ? "Approved" : "Rejected"} by {item.review.by} on{" "}
            {when(item.review.at)}
            {item.review.note ? `: ${item.review.note}` : ""}
          </p>
        )}
        <LiquidTextarea
          label="Note"
          rows={2}
          maxLength={500}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="What you checked, or what must change"
        />
        <div className="flex flex-wrap gap-3">
          <LiquidButton
            type="button"
            variant="primary"
            disabled={Boolean(busy) || !canApprove}
            requestState={busy === "approve" ? "loading" : "idle"}
            onClick={() =>
              void run(
                "approve",
                () =>
                  service.review(productId, item.revision, "approved", note),
                "Model approved. Turn AR on when you are ready.",
              )
            }
          >
            Approve model
          </LiquidButton>
          <LiquidButton
            type="button"
            variant="danger"
            disabled={Boolean(busy) || !(item.glb || item.usdz) || !note.trim()}
            requestState={busy === "reject" ? "loading" : "idle"}
            onClick={() =>
              void run(
                "reject",
                () =>
                  service.review(productId, item.revision, "rejected", note),
                "Model rejected. AR stays off.",
              )
            }
          >
            Reject
          </LiquidButton>
        </div>
      </FormSection>

      {item.history.length > 0 && (
        <FormSection title="History">
          <ol className="space-y-2 text-sm">
            {item.history.map((entry, index) => (
              <li key={`${entry.at}-${index}`}>
                <span>{entry.detail || entry.action}</span>
                <span className="block text-xs text-white/55">
                  {entry.by}, {when(entry.at)}
                </span>
              </li>
            ))}
          </ol>
        </FormSection>
      )}
    </div>
  );
}
