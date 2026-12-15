import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Search, type LucideIcon } from "lucide-react";

/*
 * Ctrl K palette: go to any screen the login can open, or run a command.
 * Combobox + listbox pattern; arrows move, Enter runs, Escape closes.
 */

export interface PaletteItem {
  id: string;
  group: "Go to" | "Commands";
  label: string;
  icon: LucideIcon;
  keywords?: string;
  hint?: string;
  run: () => void;
}

export default function CommandPalette({
  items,
  onClose,
}: {
  items: PaletteItem[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const returnFocus = useRef<Element | null>(null);

  useEffect(() => {
    returnFocus.current = document.activeElement;
    inputRef.current?.focus();
    return () => {
      if (returnFocus.current instanceof HTMLElement)
        returnFocus.current.focus();
    };
  }, []);

  const filtered = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return items;
    return items.filter((item) => {
      const text = `${item.label} ${item.keywords ?? ""}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [items, query]);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const run = (item: PaletteItem | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => Math.min(filtered.length - 1, index + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(0, index - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      run(filtered[active]);
    } else if (event.key === "Tab") {
      // Single focus stop: keep focus in the field while the palette is open.
      event.preventDefault();
    }
  };

  let lastGroup = "";
  return (
    <div className="nui-scrim" onMouseDown={onClose}>
      <div
        className="nui-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Search or run a command"
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <div className="nui-palette-field">
          <Search aria-hidden="true" />
          <input
            ref={inputRef}
            className="nui-palette-input"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={
              filtered[active] ? `${listId}-${active}` : undefined
            }
            aria-autocomplete="list"
            placeholder="Go to a screen or type a command"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <kbd>Esc</kbd>
        </div>
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          className="nui-palette-list"
        >
          {filtered.length === 0 && (
            <li className="nui-palette-empty" role="presentation">
              Nothing matches “{query}”.
            </li>
          )}
          {filtered.map((item, index) => {
            const Icon = item.icon;
            const heading = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            return (
              <li key={item.id} role="presentation">
                {heading && (
                  <div className="nui-palette-group" role="presentation">
                    {heading}
                  </div>
                )}
                <div
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === active}
                  data-index={index}
                  className="nui-palette-option"
                  onMouseMove={() => setActive(index)}
                  onClick={() => run(item)}
                >
                  <Icon aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.hint && <kbd>{item.hint}</kbd>}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
