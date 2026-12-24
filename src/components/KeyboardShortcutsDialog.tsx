import SidebarDialog from "./ui/SidebarDialog";

/*
 * Keyboard shortcuts manual. Opened with "?" (hooks/useNavHotkeys.ts), from
 * the Ctrl K palette and the profile menu in the new UI. Built on
 * SidebarDialog, so it takes the new-UI drawer look inside /app.
 */

type Shortcut = { keys: string[][]; label: string };
type Group = { title: string; items: Shortcut[] };

const groups = (ui: "classic" | "new"): Group[] => [
  {
    title: "Main menu",
    items: [
      {
        keys: [
          ["Alt", "↑"],
          ["Alt", "↓"],
        ],
        label:
          ui === "new"
            ? "Previous / next workspace (dock)"
            : "Previous / next section in the sidebar",
      },
      ...(ui === "new"
        ? [
            {
              keys: [["Alt", "1"], ["…"], ["Alt", "8"]],
              label: "Open a workspace by its place in the dock",
            },
          ]
        : []),
      {
        keys: ui === "new" ? [["←"], ["→"]] : [["↑"], ["↓"]],
        label:
          ui === "new"
            ? "With focus on the dock: previous / next workspace"
            : "With focus on the sidebar: previous / next section",
      },
      {
        keys: [["Home"], ["End"]],
        label: "With focus on a menu: first / last entry",
      },
    ],
  },
  {
    title: ui === "new" ? "Sub-tabs" : "Section views",
    items: [
      {
        keys: [["["], ["]"]],
        label:
          ui === "new"
            ? "Previous / next sub-tab of this workspace"
            : "Previous / next view of this section (Lead views, Product views, …)",
      },
      ...(ui === "new"
        ? [
            {
              keys: [["←"], ["→"]],
              label: "With focus on the sub-tab row: previous / next sub-tab",
            },
          ]
        : []),
    ],
  },
  {
    title: "Go to",
    items: [
      ...(ui === "new"
        ? [
            {
              keys: [["Ctrl", "K"]],
              label: "Go to any screen or run a command",
            },
          ]
        : []),
      { keys: [["Alt", "Q"]], label: "Easy invoice" },
      { keys: [["Alt", "B"]], label: "Blog automation" },
      ...(ui === "classic"
        ? [{ keys: [["Alt", "U"]], label: "Open the new UI" }]
        : []),
    ],
  },
  {
    title: "On a screen",
    items: [
      { keys: [["/"]], label: "Search the list (screens with a search box)" },
      { keys: [["N"]], label: "New record (screens with a New button)" },
      ...(ui === "new"
        ? [{ keys: [["R"]], label: "Refresh (Home → Overview)" }]
        : []),
      { keys: [["Esc"]], label: "Close the drawer, dialog or menu" },
    ],
  },
  {
    title: "General",
    items: [
      { keys: [["Ctrl", "L"]], label: "Lock the CRM" },
      { keys: [["?"]], label: "This list" },
    ],
  },
];

export default function KeyboardShortcutsDialog({
  open,
  onClose,
  ui,
}: {
  open: boolean;
  onClose: () => void;
  ui: "classic" | "new";
}) {
  return (
    <SidebarDialog
      open={open}
      onClose={onClose}
      title="Keyboard shortcuts"
      description="Shortcuts don't fire while you type in a field or while a drawer or dialog is open. The CRM reopens the screen you were on after a refresh."
      size="md"
      widthStorageKey="aquacrm:keyboard-shortcuts-width"
    >
      <div className="space-y-6">
        {groups(ui).map((group) => (
          <section key={group.title} aria-label={group.title}>
            <h3 className="mb-2 text-sm font-semibold">{group.title}</h3>
            <dl className="divide-y divide-black/5 dark:divide-white/10">
              {group.items.map((item) => (
                <div
                  key={item.label}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2"
                >
                  <dt className="min-w-0 flex-1 text-sm">{item.label}</dt>
                  <dd className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {item.keys.map((combo, index) => (
                      <span
                        key={combo.join("+") + index}
                        className="flex items-center gap-1"
                      >
                        {index > 0 && combo[0] !== "…" && (
                          <span
                            aria-hidden="true"
                            className="text-xs opacity-60"
                          >
                            /
                          </span>
                        )}
                        {combo.map((key) =>
                          key === "…" ? (
                            <span key={key} className="text-xs opacity-60">
                              …
                            </span>
                          ) : (
                            <kbd
                              key={key}
                              className="min-w-[1.75rem] rounded-md border border-black/15 bg-black/5 px-1.5 py-0.5 text-center font-mono text-xs dark:border-white/20 dark:bg-white/10"
                            >
                              {key}
                            </kbd>
                          ),
                        )}
                      </span>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </SidebarDialog>
  );
}
