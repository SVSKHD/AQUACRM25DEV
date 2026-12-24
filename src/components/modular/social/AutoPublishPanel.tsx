import { useCallback, useEffect, useState } from "react";
import { Bot } from "lucide-react";
import { LiquidBadge, LiquidCheckbox, LiquidPanel } from "../../ui/liquid";
import { useToast } from "../../Toast";
import { useAuth } from "../../../contexts/AuthContext";
import { resolveStaffPermission } from "../../../utils/permissions";
import { contentAutomationService } from "../../../services/contentAutomationService";

// Master switch for automatic publishing (Blog Automation setting
// social.autoPublish.enabled, off by default). While it is on, an MCP client
// holding social:autopublish (staff permission social.autopublish) may
// publish a ready post without a person approving it, now or at a set time.
// Switching it off stops new automatic posts and holds pending ones: they
// go back to draft for manual approval. Hidden on older servers (no
// setting) and without settings.read.
export default function AutoPublishPanel() {
  const { user } = useAuth();
  const canManage = resolveStaffPermission(user, "settings.manage") !== false;
  const { showToast } = useToast();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const result = await contentAutomationService.get();
    const value = result.data?.settings.social?.autoPublish;
    setEnabled(value ? value.enabled === true : null);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (next: boolean) => {
    setSaving(true);
    const result = await contentAutomationService.patchSettings({
      social: { autoPublish: { enabled: next } },
    });
    setSaving(false);
    if (result.error || !result.data) {
      showToast(
        result.status === 403
          ? "You need the settings.manage permission to change this."
          : result.error || "Couldn't save the automatic publishing setting.",
        "error",
      );
      return;
    }
    const saved = result.data.settings.social?.autoPublish?.enabled === true;
    setEnabled(saved);
    showToast(
      saved
        ? "Automatic publishing is on for trusted MCP clients."
        : "Automatic publishing is off. Pending automatic posts go back to draft.",
      "success",
    );
  };

  if (enabled === null) return null;

  return (
    <LiquidPanel className="mb-6 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Bot className="h-5 w-5 shrink-0" aria-hidden="true" />
          <h2 className="text-base font-semibold text-neutral-900 dark:text-white">
            Automatic publishing
          </h2>
        </div>
        <LiquidBadge
          className={
            enabled
              ? "bg-violet-500/20 text-violet-700 dark:text-violet-200"
              : "bg-neutral-500/15 text-neutral-600 dark:text-white/60"
          }
        >
          {enabled ? "On" : "Off"}
        </LiquidBadge>
      </div>
      <div className="mt-3 rounded-xl border border-neutral-200 p-3 dark:border-white/10">
        <LiquidCheckbox
          checked={enabled}
          disabled={!canManage || saving}
          onChange={(event) => void save(event.target.checked)}
          label={
            <span>
              <strong>Let trusted Claude MCP automation publish</strong> ready
              Reels and posts without manual approval, now or at a set time
            </span>
          }
        />
        <p className="mt-1 pl-7 text-xs text-neutral-500 dark:text-white/50">
          Only clients granted the social:autopublish permission can use it, and
          only when they ask for it on a post. Every post is checked again right
          before it goes out. Switching this off holds pending automatic posts:
          they go back to draft for approval. Everything else still needs
          approval here.
        </p>
      </div>
    </LiquidPanel>
  );
}
