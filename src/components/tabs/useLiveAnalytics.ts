import { useEffect, useState } from "react";
import {
  analyticsService,
  LiveAnalyticsResponse,
} from "../../services/analyticsService";

export const formatDuration = (seconds = 0) => {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes}m ${remaining}s`;
};

export const shortSession = (sessionId: string) => `#${sessionId.slice(0, 8)}`;

/**
 * Live analytics: loads GET analytics/live and refreshes every 15 seconds.
 * Moved unchanged from AnalyticsTab; used by it and the new-UI
 * AnalyticsScreen.
 */
export function useLiveAnalytics() {
  const [data, setData] = useState<LiveAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async (withSpinner = false) => {
    if (withSpinner) setLoading(true);
    const response = await analyticsService.getLive();
    if (response.error || !response.data) {
      setError(response.error || "Unable to load analytics");
    } else {
      setData(response.data);
      setError("");
    }
    setLoading(false);
  };

  useEffect(() => {
    load(true);
    const timer = window.setInterval(() => load(false), 15000);
    return () => window.clearInterval(timer);
  }, []);

  return { data, loading, error, load };
}
