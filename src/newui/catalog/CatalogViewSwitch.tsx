import type { CatalogView } from "./useCatalogView";
import { LayoutGrid, List } from "lucide-react";

const OPTIONS = [
  { value: "grid", label: "Cards", icon: LayoutGrid },
  { value: "table", label: "Table", icon: List },
] as const;

/** Cards | Table switch for the catalog filter rows. */
export default function CatalogViewSwitch({
  view,
  onChange,
  label,
}: {
  view: CatalogView;
  onChange: (view: CatalogView) => void;
  label: string;
}) {
  return (
    <div className="nui-segmented" role="group" aria-label={label}>
      {OPTIONS.map(({ value, label: text, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={view === value}
          onClick={() => onChange(value)}
        >
          <Icon aria-hidden="true" />
          {text}
        </button>
      ))}
    </div>
  );
}
