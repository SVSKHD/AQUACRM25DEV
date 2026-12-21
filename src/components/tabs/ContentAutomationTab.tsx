import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowDown,
  ArrowUp,
  Info,
  KeyRound,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import TabInnerContent from "../Layout/tabInnerlayout";
import { useToast } from "../Toast";
import {
  LiquidBadge,
  LiquidButton,
  LiquidCheckbox,
  LiquidIconButton,
  LiquidInput,
  LiquidPanel,
  LiquidSelect,
  SidebarRequestBanner,
  type RequestState,
} from "../ui/liquid";
import { useSettingsAccess } from "../../hooks/useSettingsAccess";
import ContentViewSwitch from "../modular/content/ContentViewSwitch";
import ImageGenerationPanel from "../modular/content/ImageGenerationPanel";
import SocialSettingsPanel from "../modular/content/SocialSettingsPanel";
import TopicMixPanel from "../modular/content/TopicMixPanel";
import FestivalExtras from "../modular/content/FestivalExtras";
import { contentAutomationService } from "../../services/contentAutomationService";
import {
  MAX_FESTIVALS,
  MAX_SLOTS,
  visibleProviders,
  describeSecret,
  moveProvider,
  secretsFor,
  settingsChanged,
  validateContentSettings,
  type ContentAutomationView,
  type ContentSettings,
  type ImageProvider,
  type InstagramImageSource,
  type ProviderName,
  type ProviderTestResult,
  type SecretStatus,
} from "../../utils/contentAutomation";

// Content Automation → Settings: schedule, image options, logo and the
// provider credentials for the automated blog-draft pipeline. Drafts are
// reviewed and published by staff in Products → Blogs; nothing here
// publishes. Credentials are write-only: typed values are sent once and
// cleared, never kept in state after saving or stored in the browser.

export type ContentAutomationViewId =
  | "slots"
  | "calendar"
  | "studio"
  | "settings";

const TITLE = {
  classic: "Blog Automation settings",
  newui: "Automation settings",
} as const;

const IMAGE_PROVIDERS: ImageProvider[] = ["cloudflare", "gemini"];
const PROVIDER_LABEL: Record<ImageProvider, string> = {
  cloudflare: "Cloudflare Workers AI (Flux)",
  gemini: "Gemini",
};

/** "newui": the /app frame (left-aligned header, section index, plain cards). */
export type ContentSettingsLayout = "classic" | "newui";
const LayoutContext = createContext<ContentSettingsLayout>("classic");

const sectionId = (title: string) =>
  "nset-" +
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const layout = useContext(LayoutContext);
  if (layout === "newui") {
    const id = sectionId(title);
    return (
      <section id={id} className="nset-section" aria-labelledby={`${id}-h`}>
        <h2 id={`${id}-h`} className="nset-section-title">
          {title}
        </h2>
        {description && <p className="nset-section-text">{description}</p>}
        <div className="nset-section-body">{children}</div>
      </section>
    );
  }
  return (
    <LiquidPanel className="mb-5 p-4 sm:p-5">
      <h3 className="text-lg font-bold text-neutral-950 dark:text-white">
        {title}
      </h3>
      {description && (
        <p className="mt-1 text-sm text-neutral-600 dark:text-white/60">
          {description}
        </p>
      )}
      <div className="mt-4 min-w-0">{children}</div>
    </LiquidPanel>
  );
}

/** Classic: TabInnerContent. New UI: header, then a jump list of the sections. */
function Frame({
  layout,
  title,
  description,
  children,
}: {
  layout: ContentSettingsLayout;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState<{ id: string; title: string }[]>([]);
  useEffect(() => {
    if (layout !== "newui" || !bodyRef.current) return;
    const read = () =>
      Array.from(
        bodyRef.current?.querySelectorAll<HTMLElement>(".nset-section") || [],
      ).map((el) => ({
        id: el.id,
        title: el.querySelector(".nset-section-title")?.textContent || el.id,
      }));
    setIndex(read());
    const observer = new MutationObserver(() => {
      const next = read();
      setIndex((current) =>
        current.map((x) => x.id).join() === next.map((x) => x.id).join()
          ? current
          : next,
      );
    });
    observer.observe(bodyRef.current, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [layout]);
  if (layout !== "newui")
    return (
      <TabInnerContent title={title} description={description}>
        {children}
      </TabInnerContent>
    );
  return (
    <section className="ni nset" aria-labelledby="nset-title">
      <header className="ni-head">
        <div className="ni-head-text">
          <h1 id="nset-title" className="ni-title">
            {title}
          </h1>
          {description && <p className="ni-lede">{description}</p>}
        </div>
      </header>
      {index.length > 1 && (
        <nav className="nset-index" aria-label="Sections">
          {index.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(event) => {
                event.preventDefault();
                document
                  .getElementById(item.id)
                  ?.scrollIntoView({ block: "start" });
              }}
            >
              {item.title}
            </a>
          ))}
        </nav>
      )}
      <div ref={bodyRef} className="nset-body">
        <LayoutContext.Provider value="newui">
          {children}
        </LayoutContext.Provider>
      </div>
    </section>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-300">
      {message}
    </p>
  );
}

function LogoSwatch({ url, dark }: { url: string; dark: boolean }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  return (
    <div
      className={`flex h-24 min-w-0 items-center justify-center rounded-2xl border p-3 ${
        dark ? "border-slate-700 bg-slate-900" : "border-slate-200 bg-slate-50"
      }`}
    >
      {failed || !url ? (
        <span
          className={dark ? "text-xs text-white/70" : "text-xs text-slate-600"}
        >
          Could not load
        </span>
      ) : (
        <img
          src={url}
          alt={`Logo on a ${dark ? "dark" : "light"} background`}
          className="max-h-16 max-w-full object-contain"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

export default function ContentAutomationTab({
  view = "settings",
  onViewChange,
  layout = "classic",
}: {
  view?: ContentAutomationViewId;
  layout?: ContentSettingsLayout;
  /** Shows the Slot board | Settings switch at the top. */
  onViewChange?: (view: ContentAutomationViewId) => void;
}) {
  const { showToast } = useToast();
  const { canManage } = useSettingsAccess();
  const readOnly = canManage !== true;

  const [loadState, setLoadState] = useState<RequestState>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [server, setServer] = useState<ContentAutomationView | null>(null);
  const [form, setForm] = useState<ContentSettings | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveState, setSaveState] = useState<RequestState>("idle");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [secretInputs, setSecretInputs] = useState<Record<string, string>>({});
  const [secretBusy, setSecretBusy] = useState<string | null>(null);
  const [tests, setTests] = useState<
    Partial<Record<ProviderName, ProviderTestResult | "running">>
  >({});

  const applyView = useCallback((next: ContentAutomationView) => {
    setServer(next);
    setForm(structuredClone(next.settings));
  }, []);

  const load = useCallback(async () => {
    setLoadState("loading");
    setLoadError(null);
    const result = await contentAutomationService.get();
    if (result.error || !result.data) {
      setLoadState("error");
      setLoadError(
        result.status === 404
          ? "Blog automation isn't available on the server yet."
          : result.error || "Could not load the settings.",
      );
      return;
    }
    applyView(result.data);
    setErrors({});
    setLoadState("idle");
  }, [applyView]);

  useEffect(() => {
    void load();
  }, [load]);

  const update = (change: (draft: ContentSettings) => void) => {
    setForm((current) => {
      if (!current) return current;
      const next = structuredClone(current);
      change(next);
      return next;
    });
    setSaveState("idle");
  };

  const dirty = Boolean(
    form && server && settingsChanged(form, server.settings),
  );

  const save = async () => {
    if (!form) return;
    const found = validateContentSettings(form);
    setErrors(found);
    if (Object.keys(found).length) {
      setSaveState("error");
      setSaveMessage("Fix the highlighted fields first.");
      return;
    }
    setSaveState("loading");
    setSaveMessage(null);
    const result = await contentAutomationService.saveSettings(form);
    if (result.error || !result.data) {
      const details = (result.details || {}) as Record<string, string>;
      setErrors(details);
      setSaveState("error");
      setSaveMessage(result.error || "Saving failed.");
      return;
    }
    applyView(result.data);
    setSaveState("success");
    setSaveMessage("Settings saved.");
    showToast("Blog automation settings saved", "success");
  };

  const saveSecret = async (secret: SecretStatus) => {
    const value = (secretInputs[secret.name] || "").trim();
    if (!value) return;
    setSecretBusy(secret.name);
    const result = await contentAutomationService.setSecret(secret.name, value);
    setSecretBusy(null);
    if (result.error || !result.data) {
      showToast(result.error || `Could not save ${secret.label}`, "error");
      return;
    }
    // Clear the typed value straight away; only the masked one stays.
    setSecretInputs((current) => ({ ...current, [secret.name]: "" }));
    setServer(result.data);
    setTests((current) => ({ ...current, [secret.provider]: undefined }));
    showToast(`${secret.label} saved`, "success");
  };

  const removeSecret = async (secret: SecretStatus) => {
    if (!window.confirm(`Remove the stored ${secret.label}?`)) return;
    setSecretBusy(secret.name);
    const result = await contentAutomationService.removeSecret(secret.name);
    setSecretBusy(null);
    if (result.error || !result.data) {
      showToast(result.error || `Could not remove ${secret.label}`, "error");
      return;
    }
    setServer(result.data);
    showToast(`${secret.label} removed`, "success");
  };

  const runTest = async (provider: ProviderName) => {
    setTests((current) => ({ ...current, [provider]: "running" }));
    const result = await contentAutomationService.testProvider(provider);
    setTests((current) => ({
      ...current,
      [provider]: result.data || {
        provider,
        ok: false,
        message: result.error || "Test failed",
        durationMs: 0,
      },
    }));
  };

  if (view !== "settings") return null;

  if (loadState === "loading" && !form) {
    return (
      <Frame layout={layout} title={TITLE[layout]} description="Loading…" />
    );
  }

  if (!form || !server) {
    return (
      <Frame layout={layout} title={TITLE[layout]}>
        <SidebarRequestBanner
          state="error"
          title="Could not load"
          message={loadError}
        />
        <LiquidButton type="button" onClick={() => void load()}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
        </LiquidButton>
      </Frame>
    );
  }

  const err = (path: string) => errors[path];
  const numberValue = (value: string) =>
    value.trim() === "" ? Number.NaN : Number(value);

  return (
    <Frame
      layout={layout}
      title={TITLE[layout]}
      description="Daily blog drafts with branded banners. Drafts wait in Products → Blogs for you to review and publish; nothing is published automatically."
    >
      <div
        className={layout === "newui" ? "min-w-0" : "mx-auto max-w-5xl min-w-0"}
      >
        {onViewChange && (
          <ContentViewSwitch view={view} onChange={onViewChange} />
        )}
        {readOnly && (
          <div className="mb-4 flex items-start gap-2 rounded-2xl border border-amber-400/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-100">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            You can view these settings. Changing them needs the settings.manage
            permission.
          </div>
        )}
        <SidebarRequestBanner
          state={saveState}
          message={saveMessage}
          onDismiss={() => setSaveState("idle")}
        />

        <Section
          title="Schedule"
          description={`Times are in ${form.timezone}. Each slot prepares a draft from the prepare time and must have it ready by the draft time.`}
        >
          <LiquidCheckbox
            checked={form.enabled}
            disabled={readOnly}
            onChange={(event) =>
              update((draft) => {
                draft.enabled = event.target.checked;
              })
            }
            label={
              <span>
                <strong>Automation on</strong>
                <span className="block text-xs text-neutral-600 dark:text-white/60">
                  Runs on the server: each slot is written, illustrated and
                  saved as an unpublished draft in Products → Blogs. Nothing is
                  ever published automatically. Progress is on the Slot board.
                </span>
              </span>
            }
          />
          <FieldError message={err("enabled")} />
          <div className="mt-4 space-y-3">
            {form.slots.map((slot, index) => (
              <div
                key={index}
                className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 p-3 dark:border-white/10 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end"
              >
                <div className="min-w-0">
                  <LiquidInput
                    label="Slot name"
                    value={slot.name}
                    disabled={readOnly}
                    onChange={(event) =>
                      update((draft) => {
                        draft.slots[index].name = event.target.value
                          .toLowerCase()
                          .trim();
                      })
                    }
                  />
                  <FieldError message={err(`slots.${index}.name`)} />
                </div>
                <div className="min-w-0">
                  <LiquidInput
                    label="Prepare from"
                    type="time"
                    value={slot.prepareAt}
                    disabled={readOnly}
                    onChange={(event) =>
                      update((draft) => {
                        draft.slots[index].prepareAt = event.target.value;
                      })
                    }
                  />
                  <FieldError message={err(`slots.${index}.prepareAt`)} />
                </div>
                <div className="min-w-0">
                  <LiquidInput
                    label="Draft ready by"
                    type="time"
                    value={slot.draftBy}
                    disabled={readOnly}
                    onChange={(event) =>
                      update((draft) => {
                        draft.slots[index].draftBy = event.target.value;
                      })
                    }
                  />
                  <FieldError message={err(`slots.${index}.draftBy`)} />
                </div>
                {!readOnly && (
                  <LiquidIconButton
                    type="button"
                    aria-label={`Remove slot ${slot.name || index + 1}`}
                    disabled={form.slots.length <= 1}
                    onClick={() =>
                      update((draft) => {
                        draft.slots.splice(index, 1);
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </LiquidIconButton>
                )}
              </div>
            ))}
            <FieldError message={err("slots")} />
            {!readOnly && form.slots.length < MAX_SLOTS && (
              <LiquidButton
                type="button"
                variant="ghost"
                onClick={() =>
                  update((draft) => {
                    draft.slots.push({
                      name: `slot-${draft.slots.length + 1}`,
                      prepareAt: "10:00",
                      draftBy: "13:00",
                    });
                  })
                }
              >
                <Plus className="h-4 w-4" aria-hidden="true" /> Add slot
              </LiquidButton>
            )}
          </div>
        </Section>

        {form.topicMix && (
          <Section
            title="Topic mix"
            description="Share of each day's blogs per product. With 3 slots and 70 / 30, two blogs are about softeners, sand and iron filters and one is about RO purifiers."
          >
            <TopicMixPanel
              mix={form.topicMix}
              slots={form.slots}
              readOnly={readOnly}
              err={err}
              numberValue={numberValue}
              change={(mutate) =>
                update((draft) => {
                  if (draft.topicMix) mutate(draft.topicMix);
                })
              }
            />
          </Section>
        )}

        <Section
          title="Instagram"
          description="After each slot's blog draft, a 1000×1000 square with a caption written by Claude is saved as an Instagram draft in Social Posts. Nothing is posted until someone approves and publishes it there."
        >
          <LiquidCheckbox
            checked={form.instagram?.squareDrafts ?? true}
            disabled={readOnly}
            onChange={(event) =>
              update((draft) => {
                draft.instagram = {
                  ...draft.instagram,
                  squareDrafts: event.target.checked,
                };
              })
            }
            label={<strong>Instagram post for each blog</strong>}
          />
          {form.instagram?.imageSource !== undefined && (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <LiquidSelect
                  label="Picture"
                  value={
                    form.imageGeneration &&
                    form.instagram.imageSource === "gemini_photo"
                      ? "photo"
                      : form.instagram.imageSource
                  }
                  disabled={readOnly}
                  onChange={(event) =>
                    update((draft) => {
                      draft.instagram = {
                        squareDrafts: draft.instagram?.squareDrafts ?? true,
                        ...draft.instagram,
                        imageSource: event.target.value as InstagramImageSource,
                      };
                    })
                  }
                >
                  <option
                    value={form.imageGeneration ? "photo" : "gemini_photo"}
                  >
                    {form.imageGeneration
                      ? "Photo (made by the image provider)"
                      : "Photo by Gemini (Nano Banana)"}
                  </option>
                  <option value="blog_illustration">
                    Reuse the blog illustration
                  </option>
                </LiquidSelect>
                <p className="mt-1 text-xs text-neutral-600 dark:text-white/60">
                  {form.instagram.imageSource === "blog_illustration"
                    ? "The square reuses the blog banner's illustration (no new picture)."
                    : form.imageGeneration
                      ? "Claude picks a scene that differs from recent posts; the image provider (see Image generation) makes a photo-realistic picture; the text and the real white logo are added on top. If no photo can be made, the blog illustration is used."
                      : "Claude picks a scene that differs from recent posts; Gemini makes a photo-realistic picture; the text and the real white logo are added on top. Pictures too close to a recent one are made again. If Gemini keeps failing, the blog illustration is used."}
                </p>
              </div>
              {form.instagram.imageSource !== "blog_illustration" &&
                (!form.imageGeneration ||
                  form.imageGeneration.provider === "gemini") && (
                  <div className="min-w-0">
                    <LiquidInput
                      label="Gemini photo model"
                      value={form.instagram.photoModel ?? ""}
                      disabled={readOnly}
                      onChange={(event) =>
                        update((draft) => {
                          draft.instagram = {
                            squareDrafts: draft.instagram?.squareDrafts ?? true,
                            ...draft.instagram,
                            photoModel: event.target.value.trim(),
                          };
                        })
                      }
                    />
                    <FieldError message={err("instagram.photoModel")} />
                    <p className="mt-1 text-xs text-neutral-600 dark:text-white/60">
                      gemini-2.5-flash-image is Nano Banana. Uses GEMINI_KEY,
                      which needs image generation (billing) enabled; check it
                      with Test under Gemini below.
                    </p>
                  </div>
                )}
            </div>
          )}
        </Section>

        {form.imageGeneration && (
          <Section
            title="Image generation"
            description="Paid pictures by OpenAI GPT Image 2.6 for blog banners, Instagram and festival posts. Claude still writes every text and the picture descriptions. The API key goes under Providers & keys → OpenAI."
          >
            <ImageGenerationPanel
              gen={form.imageGeneration}
              readOnly={readOnly}
              err={err}
              numberValue={numberValue}
              change={(mutate) =>
                update((draft) => {
                  if (draft.imageGeneration) mutate(draft.imageGeneration);
                })
              }
            />
          </Section>
        )}

        {form.social && (
          <Section
            title="Social media (Reels, Stories, audio, cleanup, SEO)"
            description="How automatic Instagram posts are made and looked after. Nothing is published without approval in Image Studio or Social Posts."
          >
            <SocialSettingsPanel
              social={form.social}
              readOnly={readOnly}
              err={err}
              numberValue={numberValue}
              change={(mutate) =>
                update((draft) => {
                  if (draft.social) mutate(draft.social);
                })
              }
            />
          </Section>
        )}

        {form.festivals && (
          <Section
            title="Festival greetings"
            description="For each festival below, a greeting post (Claude's wishes and scene, a photo, the real logo) is saved as an Instagram draft in Social Posts a few days before, planned for the post time on the day. One post per festival and date. Lunar festival dates change every year: check them here."
          >
            <LiquidCheckbox
              checked={form.festivals.enabled}
              disabled={readOnly}
              onChange={(event) =>
                update((draft) => {
                  if (draft.festivals)
                    draft.festivals.enabled = event.target.checked;
                })
              }
              label={<strong>Festival greeting posts</strong>}
            />
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <LiquidInput
                  label="Make the draft (days before)"
                  type="number"
                  min={1}
                  max={7}
                  value={String(form.festivals.leadDays)}
                  disabled={readOnly}
                  onChange={(event) =>
                    update((draft) => {
                      if (draft.festivals)
                        draft.festivals.leadDays = numberValue(
                          event.target.value,
                        );
                    })
                  }
                />
                <FieldError message={err("festivals.leadDays")} />
              </div>
              <div className="min-w-0">
                <LiquidInput
                  label="Post time on the day"
                  type="time"
                  value={form.festivals.postAt}
                  disabled={readOnly}
                  onChange={(event) =>
                    update((draft) => {
                      if (draft.festivals)
                        draft.festivals.postAt = event.target.value;
                    })
                  }
                />
                <FieldError message={err("festivals.postAt")} />
              </div>
            </div>
            <div className="mt-4 space-y-3">
              {form.festivals.list.map((festival, index) => (
                <div
                  key={index}
                  className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 p-3 dark:border-white/10 sm:grid-cols-[1.2fr_1fr_1.6fr_auto_auto] sm:items-end"
                >
                  <div className="min-w-0">
                    <LiquidInput
                      label="Festival"
                      value={festival.name}
                      disabled={readOnly}
                      onChange={(event) =>
                        update((draft) => {
                          if (draft.festivals)
                            draft.festivals.list[index].name =
                              event.target.value;
                        })
                      }
                    />
                    <FieldError message={err(`festivals.list.${index}.name`)} />
                  </div>
                  <div className="min-w-0">
                    <LiquidInput
                      label="Date"
                      type="date"
                      value={festival.date}
                      disabled={readOnly}
                      onChange={(event) =>
                        update((draft) => {
                          if (draft.festivals)
                            draft.festivals.list[index].date =
                              event.target.value;
                        })
                      }
                    />
                    <FieldError message={err(`festivals.list.${index}.date`)} />
                  </div>
                  <div className="min-w-0">
                    <LiquidInput
                      label="Hint for Claude (optional)"
                      value={festival.note ?? ""}
                      disabled={readOnly}
                      placeholder="e.g. Telangana harvest festival, kites"
                      onChange={(event) =>
                        update((draft) => {
                          if (!draft.festivals) return;
                          const value = event.target.value;
                          const row = draft.festivals.list[index];
                          if (value) row.note = value;
                          else delete row.note;
                        })
                      }
                    />
                    <FieldError message={err(`festivals.list.${index}.note`)} />
                  </div>
                  <LiquidCheckbox
                    checked={festival.enabled}
                    disabled={readOnly}
                    label="On"
                    onChange={(event) =>
                      update((draft) => {
                        if (draft.festivals)
                          draft.festivals.list[index].enabled =
                            event.target.checked;
                      })
                    }
                  />
                  {!readOnly && (
                    <LiquidIconButton
                      type="button"
                      aria-label={`Remove ${festival.name || "festival"}`}
                      onClick={() =>
                        update((draft) => {
                          draft.festivals?.list.splice(index, 1);
                        })
                      }
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </LiquidIconButton>
                  )}
                  <FestivalExtras
                    festival={festival}
                    index={index}
                    readOnly={readOnly}
                    err={err}
                    onChange={(edit) =>
                      update((draft) => {
                        const row = draft.festivals?.list[index];
                        if (row) edit(row);
                      })
                    }
                  />
                </div>
              ))}
              <FieldError message={err("festivals.list")} />
              {!readOnly && form.festivals.list.length < MAX_FESTIVALS && (
                <LiquidButton
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    update((draft) => {
                      draft.festivals?.list.push({
                        name: "",
                        date: "",
                        enabled: true,
                      });
                    })
                  }
                >
                  <Plus className="h-4 w-4" aria-hidden="true" /> Add festival
                </LiquidButton>
              )}
            </div>
          </Section>
        )}

        <Section
          title="Banner images"
          description="SVG mode: Claude draws a flat icon. Illustration mode: an image model draws a scene, trying the providers in order and falling back to SVG. The real logo file is always added by the server, never drawn by AI."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <LiquidSelect
              label="Image mode"
              value={form.images.mode}
              disabled={readOnly}
              onChange={(event) =>
                update((draft) => {
                  draft.images.mode = event.target.value as
                    | "svg"
                    | "illustration";
                })
              }
            >
              <option value="svg">SVG icon (Claude)</option>
              <option value="illustration">Illustration (image model)</option>
            </LiquidSelect>
            <div className="min-w-0">
              <span className="liquid-label">Illustration provider order</span>
              <ol className="space-y-2">
                {[
                  ...form.images.providerOrder,
                  ...IMAGE_PROVIDERS.filter(
                    (p) => !form.images.providerOrder.includes(p),
                  ),
                ].map((provider) => {
                  const position = form.images.providerOrder.indexOf(provider);
                  const included = position >= 0;
                  return (
                    <li
                      key={provider}
                      className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 px-3 py-1 dark:border-white/10"
                    >
                      <LiquidCheckbox
                        checked={included}
                        disabled={readOnly}
                        wrapperClassName="min-w-0 flex-1"
                        label={`${included ? `${position + 1}. ` : ""}${PROVIDER_LABEL[provider]}`}
                        onChange={(event) =>
                          update((draft) => {
                            draft.images.providerOrder = event.target.checked
                              ? [...draft.images.providerOrder, provider]
                              : draft.images.providerOrder.filter(
                                  (p) => p !== provider,
                                );
                          })
                        }
                      />
                      {!readOnly && included && (
                        <>
                          <LiquidIconButton
                            type="button"
                            aria-label={`Move ${PROVIDER_LABEL[provider]} up`}
                            disabled={position === 0}
                            onClick={() =>
                              update((draft) => {
                                draft.images.providerOrder = moveProvider(
                                  draft.images.providerOrder,
                                  provider,
                                  -1,
                                );
                              })
                            }
                          >
                            <ArrowUp className="h-4 w-4" aria-hidden="true" />
                          </LiquidIconButton>
                          <LiquidIconButton
                            type="button"
                            aria-label={`Move ${PROVIDER_LABEL[provider]} down`}
                            disabled={
                              position === form.images.providerOrder.length - 1
                            }
                            onClick={() =>
                              update((draft) => {
                                draft.images.providerOrder = moveProvider(
                                  draft.images.providerOrder,
                                  provider,
                                  1,
                                );
                              })
                            }
                          >
                            <ArrowDown className="h-4 w-4" aria-hidden="true" />
                          </LiquidIconButton>
                        </>
                      )}
                    </li>
                  );
                })}
              </ol>
              <FieldError message={err("images.providerOrder")} />
            </div>
            <LiquidInput
              label="Cloudflare image model"
              value={form.images.cloudflareModel}
              disabled={readOnly}
              onChange={(event) =>
                update((draft) => {
                  draft.images.cloudflareModel = event.target.value;
                })
              }
            />
            <LiquidInput
              label="Gemini image model"
              value={form.images.geminiModel}
              disabled={readOnly}
              onChange={(event) =>
                update((draft) => {
                  draft.images.geminiModel = event.target.value;
                })
              }
            />
          </div>
        </Section>

        <Section
          title="Logo"
          description="The exact logo files are placed top-left, with the title below them: the white one on dark banners, the original on light ones. Brand rules: 15–20% of the banner width, clear space at least a quarter of the logo height."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(
              [
                ["originalUrl", "Original logo (for light backgrounds)"],
                ["whiteUrl", "White logo (for dark backgrounds)"],
              ] as const
            ).map(([field, label]) => (
              <div key={field} className="min-w-0">
                <LiquidInput
                  label={label}
                  type="url"
                  value={form.images.logo[field]}
                  disabled={readOnly}
                  onChange={(event) =>
                    update((draft) => {
                      draft.images.logo[field] = event.target.value.trim();
                    })
                  }
                />
                <FieldError message={err(`images.logo.${field}`)} />
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <LogoSwatch url={form.images.logo[field]} dark={false} />
                  <LogoSwatch url={form.images.logo[field]} dark />
                </div>
              </div>
            ))}
            <div className="min-w-0">
              <LiquidInput
                label="Logo width (% of banner width)"
                type="number"
                min={15}
                max={20}
                step={0.5}
                value={String(form.images.logo.widthPercent)}
                disabled={readOnly}
                onChange={(event) =>
                  update((draft) => {
                    draft.images.logo.widthPercent = numberValue(
                      event.target.value,
                    );
                  })
                }
              />
              <FieldError message={err("images.logo.widthPercent")} />
            </div>
            <div className="min-w-0">
              <LiquidInput
                label="Clear space (× logo height)"
                type="number"
                min={0.25}
                max={1}
                step={0.05}
                value={String(form.images.logo.clearSpaceRatio)}
                disabled={readOnly}
                onChange={(event) =>
                  update((draft) => {
                    draft.images.logo.clearSpaceRatio = numberValue(
                      event.target.value,
                    );
                  })
                }
              />
              <FieldError message={err("images.logo.clearSpaceRatio")} />
            </div>
          </div>
        </Section>

        <Section
          title="Duplicates and buffer"
          description="A new draft is rejected when its slug exists, its title is too similar, or its meaning is too close to an existing blog (drafts included). Buffer posts are spare drafts used when a slot fails."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(
              [
                ["topicCooldownDays", "Topic cooldown (days)", 1],
                ["titleSimilarity", "Max title similarity (0.1–1)", 0.05],
                ["embeddingSimilarity", "Max meaning similarity (0.5–1)", 0.01],
              ] as const
            ).map(([field, label, step]) => (
              <div key={field} className="min-w-0">
                <LiquidInput
                  label={label}
                  type="number"
                  step={step}
                  value={String(form.dedupe[field])}
                  disabled={readOnly}
                  onChange={(event) =>
                    update((draft) => {
                      draft.dedupe[field] = numberValue(event.target.value);
                    })
                  }
                />
                <FieldError message={err(`dedupe.${field}`)} />
              </div>
            ))}
            <div className="min-w-0">
              <LiquidInput
                label="Buffer posts to keep ready"
                type="number"
                min={0}
                max={20}
                step={1}
                value={String(form.bufferTarget)}
                disabled={readOnly}
                onChange={(event) =>
                  update((draft) => {
                    draft.bufferTarget = numberValue(event.target.value);
                  })
                }
              />
              <FieldError message={err("bufferTarget")} />
            </div>
            <LiquidInput
              label="Embedding model (Cloudflare)"
              value={form.dedupe.embeddingModel}
              disabled={readOnly}
              onChange={(event) =>
                update((draft) => {
                  draft.dedupe.embeddingModel = event.target.value;
                })
              }
            />
            <div className="min-w-0">
              <LiquidInput
                label="CRM draft link for alerts (optional, contains {id})"
                type="url"
                placeholder="https://crm.example.com/dashboard?tab=blogs&blog={id}"
                value={form.links.crmDraftUrl}
                disabled={readOnly}
                onChange={(event) =>
                  update((draft) => {
                    draft.links.crmDraftUrl = event.target.value.trim();
                  })
                }
              />
              <FieldError message={err("links.crmDraftUrl")} />
            </div>
          </div>
        </Section>

        {!readOnly && (
          <div
            className={
              layout === "newui"
                ? `nset-savebar${dirty ? " is-dirty" : ""}`
                : "mb-6 flex flex-wrap items-center justify-end gap-3"
            }
          >
            {dirty && (
              <>
                <span className="text-sm text-neutral-600 dark:text-white/60">
                  Unsaved changes
                </span>
                <LiquidButton
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setForm(structuredClone(server.settings));
                    setErrors({});
                    setSaveState("idle");
                  }}
                >
                  Discard
                </LiquidButton>
              </>
            )}
            <LiquidButton
              type="button"
              variant="primary"
              disabled={!dirty}
              requestState={saveState === "loading" ? "loading" : "idle"}
              loadingLabel="Saving…"
              onClick={() => void save()}
            >
              Save settings
            </LiquidButton>
          </div>
        )}

        <Section
          title="Providers and keys"
          description="Keys are stored encrypted on the server and never shown again; only the last four characters are displayed. Test makes one tiny real call (the Discord test posts a message)."
        >
          <div className="space-y-4">
            {visibleProviders(server.secrets).map((provider) => {
              const test = tests[provider.id];
              return (
                <div
                  key={provider.id}
                  className="rounded-2xl border border-slate-200 p-3 dark:border-white/10 sm:p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-neutral-950 dark:text-white">
                        {provider.label}
                      </p>
                      <p className="text-xs text-neutral-600 dark:text-white/60">
                        {provider.usedFor}
                      </p>
                    </div>
                    {!readOnly && (
                      <LiquidButton
                        type="button"
                        requestState={test === "running" ? "loading" : "idle"}
                        loadingLabel="Testing…"
                        onClick={() => void runTest(provider.id)}
                      >
                        Test
                      </LiquidButton>
                    )}
                  </div>
                  {test && test !== "running" && (
                    <p
                      role="status"
                      className={`mt-2 break-words text-sm font-semibold ${
                        test.ok
                          ? "text-emerald-700 dark:text-emerald-300"
                          : "text-rose-700 dark:text-rose-300"
                      }`}
                    >
                      {test.ok ? "OK" : "Failed"}: {test.message}
                      {test.durationMs ? ` (${test.durationMs} ms)` : ""}
                    </p>
                  )}
                  <div className="mt-3 space-y-3">
                    {secretsFor(server.secrets, provider.id).map((secret) => (
                      <div
                        key={secret.name}
                        className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,14rem)_1fr_auto] sm:items-end"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-neutral-900 dark:text-white">
                            <KeyRound
                              className="mr-1 inline h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            {secret.label}
                          </p>
                          <p className="break-all text-xs text-neutral-600 dark:text-white/60">
                            <span>{describeSecret(secret)}</span>
                            {secret.configured && !secret.readable && (
                              <LiquidBadge className="ml-2">
                                Not readable
                              </LiquidBadge>
                            )}
                          </p>
                        </div>
                        {secret.shared ? (
                          <p className="text-xs text-neutral-600 dark:text-white/60 sm:col-span-2">
                            Shared with other features as {secret.envKey};
                            change it in Settings → Environment.
                          </p>
                        ) : readOnly ? (
                          <span className="sm:col-span-2" />
                        ) : (
                          <>
                            <LiquidInput
                              aria-label={`New value for ${secret.label}`}
                              type={secret.secret ? "password" : "text"}
                              autoComplete="off"
                              spellCheck={false}
                              placeholder={
                                secret.configured
                                  ? "Enter a new value to replace"
                                  : secret.defaultValue
                                    ? `Default ${secret.defaultValue}`
                                    : "Enter value"
                              }
                              value={secretInputs[secret.name] || ""}
                              onChange={(event) =>
                                setSecretInputs((current) => ({
                                  ...current,
                                  [secret.name]: event.target.value,
                                }))
                              }
                            />
                            <div className="flex gap-2">
                              <LiquidButton
                                type="button"
                                variant="primary"
                                disabled={
                                  !(secretInputs[secret.name] || "").trim() ||
                                  secretBusy !== null
                                }
                                requestState={
                                  secretBusy === secret.name
                                    ? "loading"
                                    : "idle"
                                }
                                onClick={() => void saveSecret(secret)}
                              >
                                Save
                              </LiquidButton>
                              {secret.configured && (
                                <LiquidIconButton
                                  type="button"
                                  aria-label={`Remove ${secret.label}`}
                                  disabled={secretBusy !== null}
                                  onClick={() => void removeSecret(secret)}
                                >
                                  <Trash2
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                </LiquidIconButton>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Section>
      </div>
    </Frame>
  );
}
