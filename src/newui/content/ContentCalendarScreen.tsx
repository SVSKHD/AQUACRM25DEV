import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import ContentCalendarTab from "../../components/tabs/ContentCalendarTab";
import type { ContentAutomationViewId } from "../../components/tabs/ContentAutomationTab";

// The content view switch inside the calendar (Slot board / Calendar /
// Image studio / Settings) opens the matching app screen.
const VIEW_PATHS: Record<ContentAutomationViewId, string> = {
  slots: "/app/content/slots",
  calendar: "/app/content/calendar",
  studio: "/app/social/studio",
  settings: "/app/content/automation-settings",
};

/**
 * Content → Calendar: the Content Calendar (all eight views, forecast,
 * budget, festivals, occurrence actions) in its existing layout. It lived
 * only in the classic app until that was removed.
 */
export default function ContentCalendarScreen() {
  const navigate = useNavigate();
  const onViewChange = useCallback(
    (view: ContentAutomationViewId) => {
      if (view !== "calendar") navigate(VIEW_PATHS[view]);
    },
    [navigate],
  );
  return <ContentCalendarTab onViewChange={onViewChange} />;
}
