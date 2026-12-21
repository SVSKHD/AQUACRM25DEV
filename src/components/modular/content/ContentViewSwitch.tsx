import {
  CalendarDays,
  LayoutGrid,
  SlidersHorizontal,
  Wand2,
} from "lucide-react";
import { LiquidButton } from "../../ui/liquid";

// Slot board | Calendar | Image studio | Settings toggle shown at the top of the
// Content Automation views, so neither depends on spotting the sidebar sub-items.

export type ContentViewId = "slots" | "calendar" | "studio" | "settings";

const VIEWS = [
  { id: "slots", label: "Slot board", icon: LayoutGrid },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "studio", label: "Image studio", icon: Wand2 },
  { id: "settings", label: "Settings", icon: SlidersHorizontal },
] as const;

export default function ContentViewSwitch({
  view,
  onChange,
}: {
  view: ContentViewId;
  onChange: (view: ContentViewId) => void;
}) {
  return (
    <div
      className="mb-4 flex flex-wrap gap-2"
      role="group"
      aria-label="Blog automation views"
    >
      {VIEWS.map(({ id, label, icon: Icon }) => (
        <LiquidButton
          key={id}
          type="button"
          variant={view === id ? "primary" : "soft"}
          aria-pressed={view === id}
          onClick={() => onChange(id)}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
          {label}
        </LiquidButton>
      ))}
    </div>
  );
}
