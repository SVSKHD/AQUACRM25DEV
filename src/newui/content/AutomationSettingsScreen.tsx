import { useEffect } from "react";
import ContentAutomationTab from "../../components/tabs/ContentAutomationTab";
import "../billing/invoicesScreen.css";
import "./contentScreens.css";

// Social → Settings opens the same form at its Social media section.
const FOCUS_IDS = {
  social: "nset-social-media-reels-stories-audio-cleanup-seo",
} as const;

/**
 * Content → Automation settings in the new UI: the classic settings form
 * (same loading, validation, saves, keys and tests) in the new-UI frame.
 * With `focus`, the page scrolls to that section once the settings load.
 */
export default function AutomationSettingsScreen({
  focus,
}: {
  focus?: keyof typeof FOCUS_IDS;
}) {
  useEffect(() => {
    if (!focus) return undefined;
    const id = FOCUS_IDS[focus];
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let tries = 0;
    // The sections render once the settings arrive from the server.
    const timer = window.setInterval(() => {
      const section = document.getElementById(id);
      tries += 1;
      if (section) {
        window.clearInterval(timer);
        section.scrollIntoView({
          behavior: reduce ? "auto" : "smooth",
          block: "start",
        });
      } else if (tries > 40) window.clearInterval(timer);
    }, 150);
    return () => window.clearInterval(timer);
  }, [focus]);

  return <ContentAutomationTab view="settings" layout="newui" />;
}
