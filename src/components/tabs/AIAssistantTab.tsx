import { useMemo, type ComponentType, type ReactNode } from "react";
import { useSiteData, type SiteData } from "../../hooks/useSiteData";
import {
  buildAssistantContext,
  type SiteAnalysis,
} from "../../utils/siteAnalysis";
import type { SeoRecord } from "../../services/seoService";
import { API_ORIGIN } from "../../config/api";
import AIChat from "../modular/ai/AIChat";
import type { SeoViewProps } from "../modular/ai/useSeoKeywords";
import type { AutopilotViewProps } from "../modular/ai/useAutopilot";
import { SiteUiContext } from "../modular/ai/siteUi";

export type AIAssistantView = "seo" | "autopilot" | "links" | "data" | "chat";

/** The screen drawn for each view that works on the site data. */
export type AIAssistantViews = {
  seo: ComponentType<SeoViewProps>;
  autopilot: ComponentType<AutopilotViewProps>;
  links: ComponentType<{ analysis: SiteAnalysis }>;
  data: ComponentType<{
    analysis: SiteAnalysis;
    data: SiteData;
    onSeoRecordsSaved: (records: SeoRecord[]) => void;
  }>;
};

const VIEW_COPY: Record<
  AIAssistantView,
  { title: string; description: string }
> = {
  seo: {
    title: "SEO & keywords",
    description:
      "Pages and keywords ranked by on-page SEO score, why each keyword is failing, and how to fix it.",
  },
  autopilot: {
    title: "SEO autopilot",
    description:
      "Plan, draft and apply SEO fixes for every page at once, ranked by predicted score gain.",
  },
  links: {
    title: "Interlinking",
    description:
      "Orphan pages, broken links, taxonomy gaps and mentions that should be internal links.",
  },
  data: {
    title: "Site data",
    description:
      "Every storefront page with its SEO record, content depth, keywords and internal links.",
  },
  chat: {
    title: "AI assistant",
    description:
      "Ask questions about your site data, or draft customer messages and product copy.",
  },
};

/** Left-aligned header with the actions beside it. */
function Frame({
  view,
  actions,
  children,
}: {
  view: AIAssistantView;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const copy = VIEW_COPY[view];
  return (
    <SiteUiContext.Provider value="newui">
      <section className="ni nai" aria-labelledby="nai-title">
        <header className="ni-head">
          <div className="ni-head-text">
            <h1 id="nai-title" className="ni-title">
              {copy.title}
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
  RefreshButton,
  views,
}: {
  view: AIAssistantView;
  RefreshButton: ComponentType<{ onClick: () => void; loading: boolean }>;
  views: AIAssistantViews;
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

  // The chat works without site data, so don't block it on loading.
  if (view === "chat") {
    return (
      <Frame view={view}>
        <AIChat siteContext={siteContext} />
      </Frame>
    );
  }

  return (
    <Frame
      view={view}
      actions={
        <>
          {data && (
            <span className="text-xs text-slate-500 dark:text-white/50">
              Data from {API_ORIGIN.replace(/^https?:\/\//, "")} · loaded{" "}
              {new Date(data.loadedAt).toLocaleTimeString("en-IN")}
            </span>
          )}
          <RefreshButton onClick={reload} loading={loading} />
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
        <views.seo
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
        <views.autopilot
          analysis={analysis}
          readiness={data.readiness}
          records={data.seoRecords}
          change={change}
          onSeoRecordsSaved={replaceSeoRecords}
        />
      ) : view === "links" ? (
        <views.links analysis={analysis} />
      ) : (
        <views.data
          analysis={analysis}
          data={data}
          onSeoRecordsSaved={replaceSeoRecords}
        />
      )}
    </Frame>
  );
}
