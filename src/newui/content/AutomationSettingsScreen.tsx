import ContentAutomationTab from "../../components/tabs/ContentAutomationTab";
import "../billing/invoicesScreen.css";
import "./contentScreens.css";

/**
 * Content → Automation settings in the new UI: the classic settings form
 * (same loading, validation, saves, keys and tests) in the new-UI frame.
 */
export default function AutomationSettingsScreen() {
  return <ContentAutomationTab view="settings" layout="newui" />;
}
