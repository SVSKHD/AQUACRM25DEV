import AIAssistantTab, {
  type AIAssistantView,
} from "../../components/tabs/AIAssistantTab";
import "../billing/invoicesScreen.css";

/**
 * Content → Assistant and SEO → Keywords / Autopilot / Interlinking /
 * Site data in the new UI: the classic views (same site data, services and
 * drawers) under the new-UI header.
 */
export default function SiteToolsScreen({ view }: { view: AIAssistantView }) {
  return <AIAssistantTab key={view} view={view} layout="newui" />;
}
