import { RefreshCw } from "lucide-react";
import AIAssistantTab, {
  type AIAssistantView,
  type AIAssistantViews,
} from "../../components/tabs/AIAssistantTab";
import AutopilotScreen from "./AutopilotScreen";
import InterlinkingScreen from "./InterlinkingScreen";
import KeywordsScreen from "./KeywordsScreen";
import SiteDataScreen from "./SiteDataScreen";
import "../billing/invoicesScreen.css";
import "./seoScreens.css";

const VIEWS: AIAssistantViews = {
  seo: KeywordsScreen,
  autopilot: AutopilotScreen,
  links: InterlinkingScreen,
  data: SiteDataScreen,
};

function RefreshButton({
  onClick,
  loading,
}: {
  onClick: () => void;
  loading: boolean;
}) {
  return (
    <button
      type="button"
      className="nui-pill-btn"
      onClick={onClick}
      disabled={loading}
    >
      <RefreshCw aria-hidden="true" className={loading ? "ni-spin" : ""} />
      Refresh data
    </button>
  );
}

/**
 * Content → Assistant and SEO → Keywords / Autopilot / Interlinking /
 * Site data: one loader for the site data, under a shared header.
 */
export default function SiteToolsScreen({ view }: { view: AIAssistantView }) {
  return (
    <AIAssistantTab
      key={view}
      view={view}
      RefreshButton={RefreshButton}
      views={VIEWS}
    />
  );
}
