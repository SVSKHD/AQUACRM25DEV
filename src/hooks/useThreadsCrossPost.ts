import { useEffect, useState } from "react";
import { contentAutomationService } from "../services/contentAutomationService";

// Blog Automation → Settings social.threads.crossPost, read once and shared
// by every Publish panel (a minute's cache). null: unknown (an older server
// without Threads, or a login without settings.read). The Threads connection
// panel updates the cache when it saves the switch.

let cached: { value: boolean | null; at: number } | null = null;
let pending: Promise<boolean | null> | null = null;
const listeners = new Set<(value: boolean | null) => void>();
const TTL_MS = 60_000;

const fetchValue = async () => {
  const result = await contentAutomationService.get();
  const threads = result.data?.settings.social?.threads;
  return threads ? threads.crossPost === true : null;
};

export const setThreadsCrossPostCache = (value: boolean | null) => {
  cached = { value, at: Date.now() };
  listeners.forEach((listener) => listener(value));
};

export function useThreadsCrossPost(): boolean | null {
  const fresh = cached && Date.now() - cached.at < TTL_MS ? cached : null;
  const [value, setValue] = useState<boolean | null>(fresh?.value ?? null);

  useEffect(() => {
    listeners.add(setValue);
    if (!(cached && Date.now() - cached.at < TTL_MS)) {
      pending ??= fetchValue().finally(() => {
        pending = null;
      });
      void pending.then((next) => setThreadsCrossPostCache(next));
    }
    return () => {
      listeners.delete(setValue);
    };
  }, []);

  return value;
}
