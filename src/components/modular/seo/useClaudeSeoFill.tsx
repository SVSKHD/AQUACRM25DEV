import { useCallback, useState } from "react";
import { useToast } from "../../Toast";
import ClaudeFillDialog from "./ClaudeFillDialog";
import { saveSeoSuggestions } from "../../../services/seoClaudeSave";
import type { SeoRecord } from "../../../services/seoMappingService";
import type { ClaudeFillTarget } from "../../../utils/seoClaudeFill";

/*
 * "Fill with Claude" for screens without the SEO editor (AI Assistant → SEO,
 * Site data): ask → review list → approve & save. `onSaved` receives the
 * saved records so the screen can swap them in and re-score.
 */
export function useClaudeSeoFill<T extends { _id?: string; pageKey: string }>({
  records,
  onSaved,
}: {
  records: T[];
  onSaved: (saved: T[]) => void;
}) {
  const { showToast } = useToast();
  const [targets, setTargets] = useState<ClaudeFillTarget[] | null>(null);

  const save = useCallback(
    async (rows: SeoRecord[]) => {
      const ids = new Map(
        records.map((record) => [record.pageKey, record._id]),
      );
      const outcome = await saveSeoSuggestions(rows, (pageKey) =>
        ids.get(pageKey),
      );
      if (outcome.saved.length) onSaved(outcome.saved as unknown as T[]);
      showToast(
        outcome.failed.length
          ? `Saved ${outcome.saved.length}; ${outcome.failed.length} need attention`
          : `Saved ${outcome.saved.length} SEO record${outcome.saved.length === 1 ? "" : "s"} from Claude. Re-scoring…`,
        outcome.failed.length && !outcome.saved.length ? "error" : "success",
      );
      return { saved: outcome.saved.length, failed: outcome.failed };
    },
    [records, onSaved, showToast],
  );

  const dialog = (
    <ClaudeFillDialog
      open={targets !== null}
      targets={targets || []}
      onClose={() => setTargets(null)}
      onSave={save}
    />
  );

  return { openClaudeFill: setTargets, claudeFillDialog: dialog };
}

/** Dialog status for a page from its readiness / record. */
export const claudeStatusFor = (
  hasRecord: boolean,
  priority?: string,
): ClaudeFillTarget["status"] =>
  !hasRecord ? "NEEDS SEO" : priority === "P3" ? "COMPLETE" : "INCOMPLETE";

/** Pages Claude should offer to fill: no SEO record, or P0 (critical). */
export const needsClaudeFill = (hasRecord: boolean, priority?: string) =>
  !hasRecord || priority === "P0";
