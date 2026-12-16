import { createContext, useContext } from "react";

/**
 * Which shell the SEO / site-data parts render in. "newui" (set by
 * AIAssistantTab layout="newui") switches StatCard, Pill, TypeBadge,
 * RouteLink and ScoreBar to the /app tokens; nothing else changes.
 */
export type SiteUi = "classic" | "newui";
export const SiteUiContext = createContext<SiteUi>("classic");
export const useSiteUi = () => useContext(SiteUiContext);
