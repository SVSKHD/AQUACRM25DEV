import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Pencil,
  Plus,
  RefreshCw,
  SearchCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import TabInnerContent from "../Layout/tabInnerlayout";
import {
  LiquidButton,
  LiquidCheckbox,
  LiquidDropdown,
  LiquidInput,
  LiquidPanel,
  LiquidTextarea,
} from "../ui/liquid";
import ResizableFloatingSidebar from "../ui/ResizableFloatingSidebar";
import ClaudeFillDialog from "../modular/seo/ClaudeFillDialog";
import type { SeoEntityType } from "../../services/seoMappingService";
import {
  ENTITY_LABELS,
  ENTITY_TYPE_OPTIONS,
  SEO_STATUS_OPTIONS,
  merchantMissingFields,
  normalizeSeoKeywords,
  readSeoDeepLinkPrefill,
  seoMissingFields,
  statusLabel,
  useSeoControl,
  type SeoControl,
} from "./useSeoControl";

const SEO_DESCRIPTION =
  "Review prefilled SEO recommendations for every storefront page, product, category, subcategory and blog.";

/** Classic SEO & Indexing Control Center. The new UI has SeoControlScreen. */
export default function SeoTab() {
  const s = useSeoControl();
  const {
    merchantProducts,
    recommendationSource,
    loading,
    search,
    setSearch,
    filter,
    setFilter,
    setClaudeTargets,
    loadData,
    recordByKey,
    coverage,
    summary,
    openNew,
    openCoverageTarget,
    claudeTargetFor,
    visibleClaudeTargets,
  } = s;

  return (
    <TabInnerContent
      title="SEO & Indexing Control Center"
      description={SEO_DESCRIPTION}
    >
      <div className="commerce-admin">
        <section className="commerce-panel">
          <div className="commerce-panel-head">
            <div>
              <h3>SEO coverage</h3>
              <p className="text-sm text-slate-500">
                Static pages, products, categories, subcategories and blogs are
                checked against CRM SEO records.
              </p>
              {recommendationSource && (
                <div
                  className={`mt-3 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${
                    recommendationSource.connected
                      ? "border-emerald-500/30 bg-emerald-400/10 text-emerald-800 dark:text-emerald-200"
                      : "border-amber-500/30 bg-amber-400/10 text-amber-800 dark:text-amber-200"
                  }`}
                  title={recommendationSource.error || undefined}
                >
                  {recommendationSource.connected ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <AlertTriangle className="h-4 w-4" />
                  )}
                  {recommendationSource.connected
                    ? `Storefront recommendations connected · ${recommendationSource.count} static pages`
                    : "Storefront recommendations unavailable · using fallback list"}
                </div>
              )}
            </div>
            <div className="commerce-actions">
              <LiquidButton
                type="button"
                variant="soft"
                onClick={() => void loadData()}
              >
                <RefreshCw /> Refresh
              </LiquidButton>
              <LiquidButton
                type="button"
                variant="soft"
                disabled={loading || visibleClaudeTargets.length === 0}
                title="Claude fills the incomplete and needs-SEO pages in the list below (up to 10). You review before saving."
                onClick={() => setClaudeTargets(visibleClaudeTargets)}
              >
                <Sparkles /> Fill with Claude
                {visibleClaudeTargets.length > 0 &&
                  ` (${visibleClaudeTargets.length})`}
              </LiquidButton>
              <LiquidButton type="button" variant="primary" onClick={openNew}>
                <Plus /> Add SEO
              </LiquidButton>
            </div>
          </div>

          <div className="seo-summary-grid">
            <LiquidButton
              type="button"
              variant="ghost"
              className={`commerce-card seo-summary-card ${filter === "all" ? "seo-summary-card-active" : ""}`}
              onClick={() => setFilter("all")}
            >
              <span>Total pages</span>
              <strong>{summary.total}</strong>
            </LiquidButton>
            <LiquidButton
              type="button"
              variant="ghost"
              className={`commerce-card seo-summary-card seo-summary-complete ${filter === "complete" ? "seo-summary-card-active" : ""}`}
              onClick={() => setFilter("complete")}
            >
              <span>Complete</span>
              <strong>{summary.complete}</strong>
            </LiquidButton>
            <LiquidButton
              type="button"
              variant="ghost"
              className={`commerce-card seo-summary-card seo-summary-incomplete ${filter === "incomplete" ? "seo-summary-card-active" : ""}`}
              onClick={() => setFilter("incomplete")}
            >
              <span>Incomplete</span>
              <strong>{summary.incomplete}</strong>
            </LiquidButton>
            <LiquidButton
              type="button"
              variant="ghost"
              className={`commerce-card seo-summary-card seo-summary-missing ${filter === "missing" ? "seo-summary-card-active" : ""}`}
              onClick={() => setFilter("missing")}
            >
              <span>Needs SEO</span>
              <strong>{summary.missing}</strong>
            </LiquidButton>
          </div>

          <div className="seo-toolbar">
            <div className="seo-search-field">
              <SearchCheck aria-hidden="true" />
              <LiquidInput
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search page, pageKey or route"
                aria-label="Search SEO coverage"
              />
            </div>
            <LiquidDropdown
              value={filter}
              options={SEO_STATUS_OPTIONS}
              onChange={(value) => setFilter(value as typeof filter)}
              ariaLabel="Filter SEO status"
            />
          </div>

          {loading ? (
            <div className="commerce-empty">Checking SEO coverage…</div>
          ) : (
            <div className="commerce-table-wrap">
              <table className="commerce-table seo-table">
                <thead>
                  <tr>
                    <th>Page</th>
                    <th>pageKey</th>
                    <th>Route</th>
                    <th>SEO status</th>
                    <th>Missing</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {coverage.map((item) => {
                    const record = recordByKey.get(item.pageKey);
                    const status = statusLabel(record);
                    const missing = seoMissingFields(record);

                    return (
                      <tr key={item.pageKey}>
                        <td>
                          <strong>{item.label}</strong>
                          <small>{ENTITY_LABELS[item.type]}</small>
                        </td>
                        <td>
                          <code>{item.pageKey}</code>
                        </td>
                        <td>{item.route}</td>
                        <td>
                          <span
                            className={`commerce-status ${
                              status === "COMPLETE"
                                ? "commerce-status-active"
                                : status === "INCOMPLETE"
                                  ? "commerce-status-pending"
                                  : "commerce-status-rejected"
                            }`}
                          >
                            {status === "COMPLETE" ? (
                              <CheckCircle2 className="inline h-4 w-4" />
                            ) : status === "INCOMPLETE" ? (
                              <AlertTriangle className="inline h-4 w-4" />
                            ) : (
                              <XCircle className="inline h-4 w-4" />
                            )}{" "}
                            {status}
                          </span>
                        </td>
                        <td>
                          <small>
                            {status === "COMPLETE"
                              ? "Nothing"
                              : missing.join(", ")}
                          </small>
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-2">
                            <LiquidButton
                              type="button"
                              variant={
                                status === "NEEDS SEO" ? "primary" : "soft"
                              }
                              className="seo-action-button"
                              onClick={() => openCoverageTarget(item)}
                            >
                              {record ? <Pencil /> : <Plus />}
                              {record
                                ? "Edit / review"
                                : item.recommendation
                                  ? "Review suggestion"
                                  : "NEEDS SEO"}
                            </LiquidButton>
                            {status !== "COMPLETE" && (
                              <LiquidButton
                                type="button"
                                variant="soft"
                                className="seo-action-button"
                                onClick={() =>
                                  setClaudeTargets([claudeTargetFor(item)])
                                }
                              >
                                <Sparkles />
                                Fill with Claude
                              </LiquidButton>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="commerce-panel">
          <div className="commerce-panel-head">
            <div>
              <h3>Google product readiness</h3>
              <p className="text-sm text-slate-500">
                Products marked READY have the core data needed by the live
                Merchant feed. Fix missing fields from Products.
              </p>
            </div>
            <strong>
              {
                merchantProducts.filter(
                  (product) => merchantMissingFields(product).length === 0,
                ).length
              }
              /{merchantProducts.length} ready
            </strong>
          </div>

          <div className="commerce-table-wrap">
            <table className="commerce-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Merchant status</th>
                  <th>Identifiers</th>
                  <th>Google category</th>
                  <th>Missing</th>
                </tr>
              </thead>
              <tbody>
                {merchantProducts.map((product) => {
                  const missing = merchantMissingFields(product);
                  return (
                    <tr key={product._id || product.slug || product.title}>
                      <td>
                        <strong>{product.title}</strong>
                        <small>{product.slug || product._id}</small>
                      </td>
                      <td>
                        <span
                          className={`commerce-status ${missing.length ? "commerce-status-pending" : "commerce-status-active"}`}
                        >
                          {missing.length ? "Needs fix" : "Ready"}
                        </span>
                      </td>
                      <td>
                        <small>
                          {product.gtin
                            ? `GTIN: ${product.gtin}`
                            : product.mpn
                              ? `MPN: ${product.mpn}`
                              : "None"}
                        </small>
                      </td>
                      <td>
                        <small>
                          {product.googleProductCategory || "Not added"}
                        </small>
                      </td>
                      <td>
                        <small>
                          {missing.length ? missing.join(", ") : "Nothing"}
                        </small>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="commerce-panel">
          <div className="commerce-panel-head">
            <div>
              <h3>Indexing endpoints</h3>
              <p className="text-sm text-slate-500">
                Deploy status targets used by Google and AI/search engines.
              </p>
            </div>
            <SearchCheck />
          </div>
          <div className="commerce-grid seo-endpoint-grid">
            <div className="commerce-card seo-endpoint-card">
              <span>Sitemap</span>
              <strong>/sitemap.xml</strong>
              <small>Google search discovery and page coverage</small>
            </div>
            <div className="commerce-card seo-endpoint-card">
              <span>Google product feed</span>
              <strong>/google-products.xml</strong>
              <small>Merchant Center product source</small>
            </div>
            <div className="commerce-card seo-endpoint-card">
              <span>AI discovery</span>
              <strong>/llms.txt</strong>
              <small>Supplementary AI/search crawler guidance</small>
            </div>
          </div>
        </section>

        <SeoControlDialogs s={s} />
      </div>
    </TabInnerContent>
  );
}

/** The SEO editor drawer and the Claude fill dialog (both UIs). */
export function SeoControlDialogs({ s }: { s: SeoControl }) {
  const {
    searchParams,
    catalog,
    formOpen,
    setFormOpen,
    editing,
    entityType,
    selectedTargetId,
    setSelectedTargetId,
    draft,
    setDraft,
    schemaText,
    setSchemaText,
    importJsonText,
    setImportJsonText,
    bulkImportJsonText,
    setBulkImportJsonText,
    bulkImporting,
    bulkImportResult,
    draftSavedAt,
    claudeTargets,
    setClaudeTargets,
    discardAndClose,
    selectedTarget,
    keywordsText,
    setKeywordsText,
    applySelectedRecommendation,
    applyPastedSeoJson,
    saveBulkSeoJson,
    claudeTargetFor,
    openClaudeSuggestion,
    saveClaudeRecords,
    onTypeChange,
    save,
    toggleActive,
  } = s;

  return (
    <>
      <ResizableFloatingSidebar
        open={formOpen}
        onClose={() => {
          // Escape while the Claude dialog is on top closes only that.
          if (!claudeTargets) setFormOpen(false);
        }}
        title={editing ? "Edit SEO configuration" : "Add SEO configuration"}
        subtitle={
          selectedTarget
            ? `${selectedTarget.label} · ${selectedTarget.route}`
            : "Choose the ecommerce page and complete its search metadata"
        }
        widthStorageKey="aquacrm:seo-editor-width"
        initialWidth={760}
        minWidth={520}
        maxWidth={1080}
        footer={
          <div className="flex flex-wrap items-center justify-end gap-3">
            <LiquidButton
              type="button"
              variant="soft"
              onClick={() => setFormOpen(false)}
            >
              Close
            </LiquidButton>

            <LiquidButton
              type="button"
              variant="danger"
              onClick={discardAndClose}
            >
              Discard draft
            </LiquidButton>

            {editing?._id && (
              <LiquidButton
                type="button"
                variant={editing.active === false ? "primary" : "danger"}
                onClick={() => void toggleActive(editing)}
              >
                {editing.active === false ? "Enable" : "Disable"}
              </LiquidButton>
            )}

            <LiquidButton
              type="button"
              variant="soft"
              disabled={!selectedTarget}
              title={
                selectedTarget
                  ? "Claude fills this page's SEO; you review before saving"
                  : "Select the page first"
              }
              onClick={() =>
                selectedTarget &&
                setClaudeTargets([claudeTargetFor(selectedTarget)])
              }
            >
              <Sparkles />
              Fill with Claude
            </LiquidButton>

            <LiquidButton variant="primary" type="submit" form="seo-page-form">
              <Check />
              Approve & Save
            </LiquidButton>
          </div>
        }
      >
        <form id="seo-page-form" className="space-y-5" onSubmit={save}>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/15 bg-emerald-400/5 px-4 py-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              <span className="text-xs font-bold text-emerald-100">
                Draft auto-saves in this browser
              </span>
            </div>
            <span className="text-[11px] text-white/40">
              {draftSavedAt
                ? `Saved ${new Date(draftSavedAt).toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}`
                : "Saving locally…"}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-400/20 bg-violet-400/10 px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-violet-100">
                {selectedTarget
                  ? `Fill ${selectedTarget.label} with Claude`
                  : "Fill with Claude"}
              </p>
              <p className="mt-0.5 text-[11px] leading-5 text-white/50">
                {selectedTarget
                  ? "Claude writes the title, description, keywords and social text; it asks first and replaces unsaved edits in this form. Nothing is saved until Approve & Save."
                  : "Select the page in SEO target below, then Claude can fill it."}
              </p>
            </div>
            <LiquidButton
              type="button"
              variant="primary"
              disabled={!selectedTarget}
              onClick={() =>
                selectedTarget &&
                setClaudeTargets([claudeTargetFor(selectedTarget)])
              }
            >
              <Sparkles />
              Fill with Claude
            </LiquidButton>
          </div>

          <LiquidPanel className="p-5">
            <div className="mb-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-rose-300">
                Bulk SEO import
              </p>
              <h3 className="mt-1 text-base font-black text-white">
                Fix multiple NEEDS SEO keys at once
              </h3>
              <p className="mt-1 text-xs leading-5 text-white/45">
                Paste an array of complete SEO objects, or a readiness-style
                object with an items array. Existing keys are updated and
                missing keys are created.
              </p>
            </div>

            <LiquidTextarea
              label="Bulk SEO JSON"
              rows={12}
              value={bulkImportJsonText}
              onChange={(event) => setBulkImportJsonText(event.target.value)}
              placeholder={
                '[{"pageKey":"category.softeners","title":"..."},{"pageKey":"blog.example","title":"..."}]'
              }
            />

            {bulkImportResult && (
              <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs">
                <div className="font-bold text-white">
                  Saved {bulkImportResult.saved}/{bulkImportResult.total}
                </div>
                {bulkImportResult.failed.length > 0 && (
                  <div className="mt-2 space-y-1 text-rose-200">
                    {bulkImportResult.failed.map((item) => (
                      <div key={`${item.pageKey}:${item.error}`}>
                        <code>{item.pageKey}</code> — {item.error}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <LiquidButton
                type="button"
                variant="primary"
                disabled={bulkImporting}
                onClick={() => void saveBulkSeoJson()}
              >
                <Sparkles />
                {bulkImporting ? "Saving all…" : "Validate & save all"}
              </LiquidButton>
            </div>
          </LiquidPanel>

          <LiquidPanel className="p-5">
            <div className="mb-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-fuchsia-300">
                Paste SEO JSON
              </p>
              <h3 className="mt-1 text-base font-black text-white">
                Fill the complete SEO form from JSON
              </h3>
              <p className="mt-1 text-xs leading-5 text-white/45">
                Paste the full object with pageKey, metadata and schema. The
                matching target is selected automatically.
              </p>
            </div>

            <LiquidTextarea
              label="SEO JSON"
              rows={10}
              value={importJsonText}
              onChange={(event) => setImportJsonText(event.target.value)}
              placeholder={
                '{"pageKey":"product.example","title":"...","description":"..."}'
              }
            />

            <div className="mt-4 flex justify-end">
              <LiquidButton
                type="button"
                variant="primary"
                onClick={applyPastedSeoJson}
              >
                <Sparkles />
                Load JSON into form
              </LiquidButton>
            </div>
          </LiquidPanel>

          <LiquidPanel className="p-5">
            <div className="mb-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-sky-300">
                SEO target
              </p>
              <h3 className="mt-1 text-base font-black text-white">
                Select the page this metadata belongs to
              </h3>
              <p className="mt-1 text-xs leading-5 text-white/45">
                Product, category, blog and static-page SEO all use the same
                editor.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <LiquidDropdown
                label="SEO target type"
                value={entityType}
                options={ENTITY_TYPE_OPTIONS}
                onChange={(value) => onTypeChange(value as SeoEntityType)}
              />

              <LiquidDropdown
                label={ENTITY_LABELS[entityType]}
                value={selectedTargetId}
                options={[
                  { value: "", label: "Select target" },
                  ...catalog.map((item) => ({
                    value: item.id,
                    label: item.label,
                  })),
                ]}
                onChange={setSelectedTargetId}
              />

              <LiquidInput label="Page key" value={draft.pageKey} readOnly />
              <LiquidInput label="Route" value={draft.route} readOnly />
            </div>

            {readSeoDeepLinkPrefill(searchParams) && selectedTarget && (
              <div className="mt-4 flex items-center gap-2 rounded-2xl border border-sky-400/20 bg-sky-400/10 px-4 py-3 text-xs font-bold text-sky-100">
                <Sparkles className="h-4 w-4" />
                Opened from SEO review link · URL values override
                saved/recommended values
              </div>
            )}

            {selectedTarget && (
              <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-white">
                      {selectedTarget.label}
                    </p>
                    <p className="mt-1 break-all text-[11px] text-white/45">
                      {draft.canonicalUrl ||
                        `https://aquakart.co.in${selectedTarget.route === "/" ? "" : selectedTarget.route}`}
                    </p>
                  </div>

                  {selectedTarget.recommendation && (
                    <LiquidButton
                      type="button"
                      variant="soft"
                      onClick={applySelectedRecommendation}
                    >
                      <Sparkles />
                      Apply recommendation
                    </LiquidButton>
                  )}
                </div>

                {selectedTarget.recommendation && (
                  <p className="mt-3 text-[11px] leading-5 text-emerald-200/70">
                    Recommendation available from the storefront/content data.
                    Review the fields below, adjust anything you want, then
                    approve.
                  </p>
                )}
              </div>
            )}
          </LiquidPanel>

          <LiquidPanel className="p-5">
            <div className="mb-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-emerald-300">
                Search result
              </p>
              <h3 className="mt-1 text-base font-black text-white">
                Core search metadata
              </h3>
            </div>

            <div className="space-y-4">
              <LiquidInput
                label="SEO title"
                required
                maxLength={120}
                value={draft.title}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
              />

              <div>
                <LiquidTextarea
                  label="Meta description"
                  rows={4}
                  maxLength={500}
                  value={draft.description || ""}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
                <p className="mt-1 text-right text-[10px] font-semibold text-white/35">
                  {(draft.description || "").length}/500
                </p>
              </div>

              <LiquidTextarea
                label={`Keywords — comma or one per line (${draft.keywords?.length || 0}/50)`}
                rows={5}
                value={keywordsText}
                onChange={(event) => {
                  const text = event.target.value;
                  setKeywordsText(text);
                  setDraft((current) => ({
                    ...current,
                    keywords: normalizeSeoKeywords(text),
                  }));
                }}
              />

              <LiquidInput
                label="Canonical URL"
                type="url"
                value={draft.canonicalUrl || ""}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    canonicalUrl: event.target.value,
                  }))
                }
              />

              <LiquidInput
                label="Robots"
                value={draft.robots || ""}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    robots: event.target.value,
                  }))
                }
                placeholder="index,follow"
              />
            </div>
          </LiquidPanel>

          <LiquidPanel className="p-5">
            <div className="mb-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-violet-300">
                Social sharing
              </p>
              <h3 className="mt-1 text-base font-black text-white">
                Open Graph & Twitter
              </h3>
              <p className="mt-1 text-xs leading-5 text-white/45">
                Control how this page appears when customers share it.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <LiquidInput
                label="Open Graph title"
                maxLength={120}
                value={draft.ogTitle || ""}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    ogTitle: event.target.value,
                  }))
                }
              />

              <LiquidInput
                label="Open Graph image"
                type="url"
                value={draft.ogImage || ""}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    ogImage: event.target.value,
                  }))
                }
              />

              <LiquidTextarea
                label="Open Graph description"
                wrapperClassName="md:col-span-2"
                rows={3}
                maxLength={500}
                value={draft.ogDescription || ""}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    ogDescription: event.target.value,
                  }))
                }
              />

              <LiquidInput
                label="Twitter title"
                maxLength={120}
                value={draft.twitterTitle || ""}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    twitterTitle: event.target.value,
                  }))
                }
              />

              <LiquidInput
                label="Twitter image"
                type="url"
                value={draft.twitterImage || ""}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    twitterImage: event.target.value,
                  }))
                }
              />

              <LiquidTextarea
                label="Twitter description"
                wrapperClassName="md:col-span-2"
                rows={3}
                maxLength={500}
                value={draft.twitterDescription || ""}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    twitterDescription: event.target.value,
                  }))
                }
              />
            </div>
          </LiquidPanel>

          <LiquidPanel className="p-5">
            <div className="mb-4">
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-amber-300">
                Structured data
              </p>
              <h3 className="mt-1 text-base font-black text-white">
                JSON-LD schema
              </h3>
              <p className="mt-1 text-xs leading-5 text-white/45">
                Paste a valid JSON object. Invalid JSON is blocked before save.
              </p>
            </div>

            <LiquidTextarea
              label="JSON-LD schema"
              name="schemaJson"
              rows={14}
              spellCheck={false}
              value={schemaText}
              onChange={(event) => setSchemaText(event.target.value)}
              className="font-mono text-xs"
            />
          </LiquidPanel>

          <LiquidPanel className="p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-black text-white">
                  Publishing status
                </p>
                <p className="mt-1 text-xs text-white/45">
                  Disabled SEO records stay saved but are not treated as
                  published configuration.
                </p>
              </div>

              <LiquidCheckbox
                label="Publish this SEO configuration"
                checked={draft.active !== false}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    active: event.target.checked,
                  }))
                }
              />
            </div>
          </LiquidPanel>
        </form>
      </ResizableFloatingSidebar>

      <ClaudeFillDialog
        open={claudeTargets !== null}
        targets={claudeTargets || []}
        onClose={() => setClaudeTargets(null)}
        onOpenInEditor={openClaudeSuggestion}
        onSave={saveClaudeRecords}
      />
    </>
  );
}
