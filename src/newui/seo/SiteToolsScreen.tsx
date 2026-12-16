import { RefreshCw } from "lucide-react";
import AIAssistantTab, {
  type AIAssistantView,
} from "../../components/tabs/AIAssistantTab";
import "../billing/invoicesScreen.css";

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
 * Site data in the new UI: the classic views (same site data, services and
 * drawers) under the new-UI header.
 */
export default function SiteToolsScreen({ view }: { view: AIAssistantView }) {
  return (
    <AIAssistantTab
      key={view}
      view={view}
      layout="newui"
      RefreshButton={RefreshButton}
    />
  );
}
