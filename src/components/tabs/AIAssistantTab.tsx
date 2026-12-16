import {
  useMemo,
  type ComponentProps,
  type ComponentType,
  type ReactNode,
} from "react";
import { RefreshCw } from "lucide-react";
import TabInnerContent from "../Layout/tabInnerlayout";
import { useSiteData } from "../../hooks/useSiteData";
import { buildAssistantContext } from "../../utils/siteAnalysis";
import { API_ORIGIN } from "../../config/api";
import AIChat from "../modular/ai/AIChat";
import SeoView from "../modular/ai/SeoView";
import AutopilotView from "../modular/ai/AutopilotView";
import InterlinkingView from "../modular/ai/InterlinkingView";
import SiteDataView from "../modular/ai/SiteDataView";
import { LiquidButton } from "../ui/liquid";
import { SiteUiContext } from "../modular/ai/siteUi";

export type AIAssistantView = "seo" | "autopilot" | "links" | "data" | "chat";

/** Replacement components for the views, with the classic views' props. */
export type AIAssistantViewOverrides = Partial<{
  seo: ComponentType<ComponentProps<typeof SeoView>>;
  autopilot: ComponentType<ComponentProps<typeof AutopilotView>>;
  links: ComponentType<ComponentProps<typeof InterlinkingView>>;
  data: ComponentType<ComponentProps<typeof SiteDataView>>;
}>;

const VIEW_COPY: Record<
  AIAssistantView,
  { title: string; description: string }
> = {
  seo: {
    title: "SEO & Keywords",
    description:
      "Pages and keywords ranked by on-page SEO score, why each keyword is failing, and how to fix it.",
  },
  autopilot: {
    title: "SEO Autopilot",
    description:
      "Plan, draft and apply SEO fixes for every page at once, ranked by predicted score gain.",
  },
  links: {
    title: "Interlinking",
    description:
      "Orphan pages, broken links, taxonomy gaps and mentions that should be internal links.",
  },
  data: {
    title: "Site Data",
    description:
      "Every storefront page with its SEO record, content depth, keywords and internal links.",
  },
  chat: {
    title: "AI Assistant",
    description:
      "Ask questions about your site data, or draft customer messages and product copy.",
  },
};

/** Sentence-case titles for the new UI (/app), as in the prototype. */
const NEWUI_TITLE: Record<AIAssistantView, string> = {
  seo: "SEO & keywords",
  autopilot: "SEO autopilot",
  links: "Interlinking",
  data: "Site data",
  chat: "AI assistant",
};

/** Classic: TabInnerContent. New UI: left-aligned header with the actions beside it. */
function Frame({
  layout,
  view,
  actions,
  children,
}: {
  layout: "classic" | "newui";
  view: AIAssistantView;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const copy = VIEW_COPY[view];
  if (layout !== "newui")
    return (
      <TabInnerContent title={copy.title} description={copy.description}>
        {actions && (
          <div className="mb-4 flex flex-wrap items-center justify-end gap-3">
            {actions}
          </div>
        )}
        {children}
      </TabInnerContent>
    );
  return (
    <SiteUiContext.Provider value="newui">
      <section className="ni nai" aria-labelledby="nai-title">
        <header className="ni-head">
          <div className="ni-head-text">
            <h1 id="nai-title" className="ni-title">
              {NEWUI_TITLE[view]}
            </h1>
            <p className="ni-lede">{copy.description}</p>
          </div>
          {actions && <div className="ni-head-actions">{actions}</div>}
        </header>
        {children}
      </section>
    </SiteUiContext.Provider>
  );
}

export default function AIAssistantTab({
  view,
  layout = "classic",
  RefreshButton,
  views = {},
}: {
  view: AIAssistantView;
  /** "newui": the /app header; the views inside are the same. */
  layout?: "classic" | "newui";
  /** Replaces the classic Refresh data button (the new UI's pill). */
  RefreshButton?: ComponentType<{ onClick: () => void; loading: boolean }>;
  /** Per-view replacements (the new UI's rebuilt views). */
  views?: AIAssistantViewOverrides;
}) {
  const {
    data,
    analysis,
    error,
    loading,
    change,
    reload,
    replaceSeoRecord,
    replaceSeoRecords,
  } = useSiteData();

  const siteContext = useMemo(
    () =>
      analysis
        ? buildAssistantContext(analysis, data?.readiness?.summary)
        : undefined,
    [analysis, data?.readiness],
  );

  const SeoViewC = views.seo || SeoView;
  const AutopilotViewC = views.autopilot || AutopilotView;
  const InterlinkingViewC = views.links || InterlinkingView;
  const SiteDataViewC = views.data || SiteDataView;

  const refreshButton = RefreshButton ? (
    <RefreshButton onClick={reload} loading={loading} />
  ) : (
    <LiquidButton
      type="button"
      variant="soft"
      onClick={reload}
      disabled={loading}
      className="text-sm"
    >
      <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />{" "}
      Refresh data
    </LiquidButton>
  );

  // The chat works without site data, so don't block it on loading.
  if (view === "chat") {
    return (
      <Frame layout={layout} view={view}>
        <AIChat siteContext={siteContext} />
      </Frame>
    );
  }

  return (
    <Frame
      layout={layout}
      view={view}
      actions={
        <>
          {data && (
            <span className="text-xs text-slate-500 dark:text-white/50">
              Data from {API_ORIGIN.replace(/^https?:\/\//, "")} · loaded{" "}
              {new Date(data.loadedAt).toLocaleTimeString("en-IN")}
            </span>
          )}
          {refreshButton}
        </>
      }
    >
      {error && !data ? (
        <div
          className="glass-card mx-auto max-w-lg p-8 text-center text-sm text-rose-600 dark:text-rose-300"
          role="alert"
        >
          {error}
        </div>
      ) : !analysis || !data ? (
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-sm text-slate-500 dark:text-white/60">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          Loading catalog, SEO records and readiness report…
        </div>
      ) : view === "seo" ? (
        <SeoViewC
          analysis={analysis}
          readiness={data.readiness}
          records={data.seoRecords}
          change={change}
          seoError={data.seoError}
          onSeoRecordSaved={replaceSeoRecord}
          onSeoRecordsSaved={replaceSeoRecords}
          onCatalogChanged={reload}
        />
      ) : view === "autopilot" ? (
        <AutopilotViewC
          analysis={analysis}
          readiness={data.readiness}
          records={data.seoRecords}
          change={change}
          onSeoRecordsSaved={replaceSeoRecords}
        />
      ) : view === "links" ? (
        <InterlinkingViewC analysis={analysis} />
      ) : (
        <SiteDataViewC
          analysis={analysis}
          data={data}
          onSeoRecordsSaved={replaceSeoRecords}
        />
      )}
    </Frame>
  );
}
