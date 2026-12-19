import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { useToast } from "../../Toast";
import {
  LiquidBadge,
  LiquidButton,
  LiquidCheckbox,
  LiquidInput,
  LiquidSelect,
} from "../../ui/liquid";
import { contentAutomationService } from "../../../services/contentAutomationService";
import {
  IMAGE_QUALITIES,
  IMAGE_STATUS_LABEL,
  OPENAI_IMAGE_MODELS,
  PURPOSE_LABEL,
  needsResolving,
  usd,
  type ImageGenerationSettings,
  type ImageQuality,
  type ImageStatus,
  type OpenAIImageModel,
} from "../../../utils/imageGeneration";

// Blog Automation → Settings → Image generation. Settings fields edit the
// shared form (saved with the page's Save); the status, budget and request
// list come from GET /content-automation/images. Budget figures are the
// server's own estimates, not the OpenAI balance. The API key is entered
// under Providers & keys (OpenAI) and never shown here.

type Props = {
  gen: ImageGenerationSettings;
  readOnly: boolean;
  err: (path: string) => string | undefined;
  change: (mutate: (gen: ImageGenerationSettings) => void) => void;
  numberValue: (value: string) => number;
};

function FieldNote({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-300">
      {message}
    </p>
  );
}

const hint = "mt-1 text-xs text-neutral-600 dark:text-white/60";

export default function ImageGenerationPanel({
  gen,
  readOnly,
  err,
  change,
  numberValue,
}: Props) {
  const { showToast } = useToast();
  const [status, setStatus] = useState<ImageStatus | null>(null);
  const [statusError, setStatusError] = useState("");
  const [loading, setLoading] = useState(false);
  const [estimate, setEstimate] = useState<number | null>(null);
  const [resolving, setResolving] = useState("");
  const [reconcile, setReconcile] = useState({ spent: "", note: "" });
  const [reconciling, setReconciling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await contentAutomationService.getImages();
    setLoading(false);
    if (result.error || !result.data) {
      setStatusError(
        result.status === 404
          ? "Image generation isn't available on the server yet."
          : result.error || "Couldn't load the image status.",
      );
      return;
    }
    setStatusError("");
    setStatus(result.data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const quality = gen.openai.quality;
  useEffect(() => {
    let stale = false;
    void contentAutomationService.estimateImage(quality).then((result) => {
      if (!stale) setEstimate(result.data ? result.data.usd : null);
    });
    return () => {
      stale = true;
    };
  }, [quality]);

  const resolve = async (key: string) => {
    setResolving(key);
    const result = await contentAutomationService.resolveImage(key);
    setResolving("");
    if (result.error) {
      showToast(result.error, "error");
      return;
    }
    showToast(
      "Resolved. The job can be retried from the Slot board.",
      "success",
    );
    void load();
  };

  const saveReconcile = async () => {
    const spent = Number(reconcile.spent);
    if (!reconcile.spent.trim() || !Number.isFinite(spent) || spent < 0) {
      showToast("Enter the amount OpenAI shows as used, e.g. 3.42", "error");
      return;
    }
    setReconciling(true);
    const result = await contentAutomationService.reconcileImages(
      spent,
      reconcile.note.trim(),
    );
    setReconciling(false);
    if (result.error) {
      showToast(result.error, "error");
      return;
    }
    setReconcile({ spent: "", note: "" });
    showToast("Spent amount updated from OpenAI's usage page.", "success");
    void load();
  };

  const b = status?.budget;
  const usedPercent =
    b && b.capUsd > 0
      ? Math.min(100, ((b.spentUsd + b.reservedUsd) / b.capUsd) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Status */}
      <div className="rounded-2xl border border-slate-200 p-3 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {status?.ready ? (
              <LiquidBadge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-200">
                <CheckCircle2
                  className="mr-1 inline h-3.5 w-3.5"
                  aria-hidden="true"
                />
                Ready
              </LiquidBadge>
            ) : (
              <LiquidBadge className="bg-amber-500/15 text-amber-800 dark:text-amber-100">
                Pending configuration
              </LiquidBadge>
            )}
            <span className="text-sm text-neutral-700 dark:text-white/70">
              {status
                ? `${status.modelLabel || status.model} · key ${status.keySet ? "set" : "not set"}`
                : "Loading status…"}
            </span>
          </div>
          <LiquidButton
            type="button"
            variant="ghost"
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Refresh
          </LiquidButton>
        </div>
        {statusError && <FieldNote message={statusError} />}
        {status && status.problems.length > 0 && (
          <ul className="mt-2 list-disc pl-5 text-sm text-amber-800 dark:text-amber-100">
            {status.problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        )}
        <p className={hint}>
          While images are off or not set up, everything else still runs: blog
          banners use Claude's SVG, Instagram posts reuse the blog illustration,
          festival greetings wait until images are on. Every post waits for
          approval in Social Posts; nothing is posted automatically.
        </p>
      </div>

      {/* Settings */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <LiquidSelect
            label="Image provider"
            value={gen.provider}
            disabled={readOnly}
            onChange={(event) =>
              change((g) => {
                g.provider = event.target
                  .value as ImageGenerationSettings["provider"];
              })
            }
          >
            <option value="openai">OpenAI GPT Image 2.6</option>
            <option value="gemini">Gemini (legacy)</option>
          </LiquidSelect>
          <p className={hint}>
            No automatic switch between providers and no fallback model.
          </p>
        </div>
        <div className="min-w-0 self-end">
          {gen.provider === "openai" ? (
            <LiquidCheckbox
              checked={gen.openai.enabled}
              disabled={readOnly}
              onChange={(event) =>
                change((g) => {
                  g.openai.enabled = event.target.checked;
                })
              }
              label={
                <span>
                  <strong>OpenAI images on</strong>
                  <span className="block text-xs text-neutral-600 dark:text-white/60">
                    Turn on only after the key's Test is OK and the smoke-test
                    picture looks right (npm run images:smoke).
                  </span>
                </span>
              }
            />
          ) : (
            <LiquidCheckbox
              checked={gen.geminiImagesEnabled}
              disabled={readOnly}
              onChange={(event) =>
                change((g) => {
                  g.geminiImagesEnabled = event.target.checked;
                })
              }
              label={<strong>Gemini images on</strong>}
            />
          )}
        </div>

        {gen.provider === "openai" && (
          <>
            <div className="min-w-0">
              <LiquidSelect
                label="Model"
                value={gen.openai.model}
                disabled={readOnly}
                onChange={(event) =>
                  change((g) => {
                    g.openai.model = event.target.value as OpenAIImageModel;
                  })
                }
              >
                {OPENAI_IMAGE_MODELS.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.label}
                  </option>
                ))}
              </LiquidSelect>
            </div>
            <div className="min-w-0 self-end">
              <LiquidCheckbox
                checked={gen.openai.premiumEnabled}
                disabled={readOnly}
                onChange={(event) =>
                  change((g) => {
                    g.openai.premiumEnabled = event.target.checked;
                  })
                }
                label={
                  <span>
                    <strong>Allow the premium model when asked for</strong>
                    <span className="block text-xs text-neutral-600 dark:text-white/60">
                      Sunburst is never used automatically.
                    </span>
                  </span>
                }
              />
            </div>
            <div className="min-w-0">
              <LiquidSelect
                label="Quality"
                value={gen.openai.quality}
                disabled={readOnly}
                onChange={(event) =>
                  change((g) => {
                    g.openai.quality = event.target.value as ImageQuality;
                  })
                }
              >
                {IMAGE_QUALITIES.map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </LiquidSelect>
              <p className={hint}>
                {estimate === null
                  ? "Cost estimate unavailable."
                  : `About ${usd(estimate, 3)} per 1024×1024 picture at most (estimate; the real cost from OpenAI's usage is recorded after each picture).`}
              </p>
            </div>
            <div className="min-w-0">
              <LiquidSelect
                label="Complexity"
                value={gen.openai.complexity}
                disabled={readOnly}
                onChange={(event) =>
                  change((g) => {
                    g.openai.complexity = event.target.value as ImageQuality;
                  })
                }
              >
                {IMAGE_QUALITIES.map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </LiquidSelect>
              <p className={hint}>No extra fee; higher can be slower.</p>
            </div>
            <div className="min-w-0">
              <LiquidSelect
                label="Output format"
                value={gen.openai.outputFormat}
                disabled={readOnly}
                onChange={(event) =>
                  change((g) => {
                    g.openai.outputFormat = event.target
                      .value as ImageGenerationSettings["openai"]["outputFormat"];
                  })
                }
              >
                <option value="webp">WebP</option>
                <option value="jpeg">JPEG</option>
                <option value="png">PNG</option>
              </LiquidSelect>
            </div>
            <div className="min-w-0">
              <LiquidInput
                label="Max file size (KB)"
                type="number"
                value={String(gen.openai.maxSizeKb)}
                disabled={readOnly}
                onChange={(event) =>
                  change((g) => {
                    g.openai.maxSizeKb = numberValue(event.target.value);
                  })
                }
              />
              <FieldNote message={err("imageGeneration.openai.maxSizeKb")} />
            </div>
            <div className="min-w-0 space-y-2 sm:col-span-2">
              <p className="text-sm font-semibold text-neutral-800 dark:text-white/80">
                Use for
              </p>
              {(
                [
                  ["blogBanners", "Blog banner artwork"],
                  ["instagram", "Instagram post photos"],
                  ["festivals", "Festival greeting photos"],
                ] as const
              ).map(([field, label]) => (
                <LiquidCheckbox
                  key={field}
                  checked={gen.openai.useFor[field]}
                  disabled={readOnly}
                  onChange={(event) =>
                    change((g) => {
                      g.openai.useFor[field] = event.target.checked;
                    })
                  }
                  label={label}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Budget */}
      <div className="rounded-2xl border border-slate-200 p-3 dark:border-white/10">
        <p className="text-sm font-semibold text-neutral-900 dark:text-white">
          Budget
        </p>
        <p className={hint}>
          Aquakart's own estimate of image spending, not your OpenAI balance
          (other apps can use the same credit). Paid requests stop at the cap.
        </p>
        {b && (
          <div className="mt-3">
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
              <div
                className={`h-full ${b.low ? "bg-amber-500" : "bg-sky-500"}`}
                style={{ width: `${usedPercent}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-neutral-800 dark:text-white/80">
              {usd(b.spentUsd)} spent
              {b.reservedUsd > 0
                ? ` + ${usd(b.reservedUsd)} in progress`
                : ""}{" "}
              · {usd(b.remainingUsd)} left of the {usd(b.capUsd)} cap ·{" "}
              {b.usedToday} of {b.dailyLimit} requests today
            </p>
            {b.low && (
              <p className="mt-1 flex items-center gap-1 text-sm font-semibold text-amber-700 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                Less than {usd(b.warnBelowUsd)} left before the cap.
              </p>
            )}
          </div>
        )}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
          {(
            [
              ["totalUsd", "Credit set aside ($)"],
              ["capUsd", "Spending cap ($)"],
              ["warnBelowUsd", "Warn below ($)"],
              ["dailyLimit", "Requests per day"],
            ] as const
          ).map(([field, label]) => (
            <div key={field} className="min-w-0">
              <LiquidInput
                label={label}
                type="number"
                value={String(gen.budget[field])}
                disabled={readOnly}
                onChange={(event) =>
                  change((g) => {
                    g.budget[field] = numberValue(event.target.value);
                  })
                }
              />
              <FieldNote message={err(`imageGeneration.budget.${field}`)} />
            </div>
          ))}
        </div>
        {"weeklyUsd" in gen.budget && (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
            {(
              [
                ["weeklyUsd", "Weekly limit ($, optional)"],
                ["monthlyUsd", "Monthly limit ($, optional)"],
              ] as const
            ).map(([field, label]) => (
              <div key={field} className="min-w-0">
                <LiquidInput
                  label={label}
                  type="number"
                  min={0}
                  placeholder="No limit"
                  value={
                    gen.budget[field] === null ||
                    gen.budget[field] === undefined
                      ? ""
                      : String(gen.budget[field])
                  }
                  disabled={readOnly}
                  onChange={(event) =>
                    change((g) => {
                      const value = event.target.value.trim();
                      g.budget[field] = value === "" ? null : Number(value);
                    })
                  }
                />
                <FieldNote message={err(`imageGeneration.budget.${field}`)} />
              </div>
            ))}
            <p className="text-xs text-neutral-600 sm:col-span-2 sm:self-end dark:text-white/60">
              Weeks start on Monday, India time. A picture that would go over a
              limit is refused before anything is sent to OpenAI; posts that
              already have their pictures still publish.
            </p>
          </div>
        )}
        {!readOnly && (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
            <LiquidInput
              label="Used per OpenAI ($)"
              type="number"
              value={reconcile.spent}
              onChange={(event) =>
                setReconcile((r) => ({ ...r, spent: event.target.value }))
              }
            />
            <LiquidInput
              label="Note"
              value={reconcile.note}
              placeholder="e.g. platform.openai.com usage, 10 Dec"
              onChange={(event) =>
                setReconcile((r) => ({ ...r, note: event.target.value }))
              }
            />
            <LiquidButton
              type="button"
              variant="ghost"
              disabled={reconciling}
              onClick={() => void saveReconcile()}
            >
              Reconcile
            </LiquidButton>
          </div>
        )}
      </div>

      {/* Requests */}
      <div>
        <p className="text-sm font-semibold text-neutral-900 dark:text-white">
          Latest picture requests
        </p>
        {status && status.usage.length === 0 && (
          <p className={hint}>No pictures requested yet.</p>
        )}
        <ul className="mt-2 space-y-2">
          {status?.usage.map((request) => (
            <li
              key={request.key}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 p-3 text-sm dark:border-white/10"
            >
              {request.imageUrl ? (
                <a href={request.imageUrl} target="_blank" rel="noreferrer">
                  <img
                    src={request.imageUrl}
                    alt=""
                    className="h-12 w-12 rounded-lg object-cover"
                  />
                </a>
              ) : (
                <div className="h-12 w-12 rounded-lg bg-slate-100 dark:bg-white/5" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-neutral-900 dark:text-white">
                  {PURPOSE_LABEL[request.purpose || ""] ||
                    request.purpose ||
                    "Picture"}
                  {request.jobKey ? ` · ${request.jobKey}` : ""}
                </p>
                <p className="text-xs text-neutral-600 dark:text-white/60">
                  {IMAGE_STATUS_LABEL[request.status]} ·{" "}
                  {request.costUsd > 0
                    ? `${usd(request.costUsd, 4)} (${request.costSource === "usage" ? "from OpenAI usage" : "estimate"})`
                    : "not charged"}
                  {request.createdAt
                    ? ` · ${new Date(request.createdAt).toLocaleString()}`
                    : ""}
                </p>
                {request.error && (
                  <p className="text-xs text-rose-600 dark:text-rose-300">
                    {request.error.code}: {request.error.message}
                  </p>
                )}
              </div>
              {needsResolving(request) && !readOnly && (
                <LiquidButton
                  type="button"
                  variant="ghost"
                  disabled={resolving === request.key}
                  onClick={() => void resolve(request.key)}
                >
                  Mark resolved
                </LiquidButton>
              )}
            </li>
          ))}
        </ul>
        {status?.usage.some(needsResolving) && (
          <p className={hint}>
            "Unknown" means OpenAI may have made and billed the picture after a
            timeout. Check platform.openai.com → Usage, then Mark resolved; the
            job can then be retried.
          </p>
        )}
      </div>
    </div>
  );
}
