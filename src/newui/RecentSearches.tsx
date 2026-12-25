import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { History, X } from "lucide-react";
import "./recentSearches.css";

/**
 * History button beside a search box: opens the screen's recent searches.
 * Arrows move, Enter picks, Escape closes and returns to the search box.
 * ↓ in the search box opens it too (see `openFromInput`).
 */
export function RecentSearchesButton({
  recent,
  onPick,
  onForget,
  onClear,
  inputRef,
  open,
  setOpen,
}: {
  recent: string[];
  onPick: (text: string) => void;
  onForget: (text: string) => void;
  onClear: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const itemsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!open) return;
    setActive(0);
    const timer = window.setTimeout(() => itemsRef.current[0]?.focus(), 0);
    const onDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, setOpen]);

  const close = () => {
    setOpen(false);
    inputRef.current?.focus();
  };

  const move = (to: number) => {
    const count = recent.length;
    if (!count) return;
    const next = (to + count) % count;
    setActive(next);
    itemsRef.current[next]?.focus();
  };

  return (
    <div
      className="nrs"
      ref={wrapRef}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
    >
      <button
        type="button"
        className={`ni-icon-btn nrs-btn${open ? " is-open" : ""}`}
        aria-label="Recent searches"
        title="Recent searches"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen(!open)}
      >
        <History aria-hidden="true" />
        {recent.length > 0 && <span className="nrs-dot" aria-hidden="true" />}
      </button>
      {open && (
        <div
          id={listId}
          className="nrs-pop"
          role="group"
          aria-label="Recent searches"
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              move(active + 1);
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              move(active - 1);
            } else if (event.key === "Home") {
              event.preventDefault();
              move(0);
            } else if (event.key === "End") {
              event.preventDefault();
              move(recent.length - 1);
            }
          }}
        >
          <p className="nrs-title">Recent searches</p>
          {recent.length === 0 ? (
            <p className="nrs-empty">
              Searches you make here show up in this list.
            </p>
          ) : (
            <>
              <ul className="nrs-list">
                {recent.map((text, index) => (
                  <li key={text} className="nrs-item">
                    <button
                      ref={(node) => {
                        itemsRef.current[index] = node;
                      }}
                      type="button"
                      className="nrs-pick"
                      tabIndex={index === active ? 0 : -1}
                      onFocus={() => setActive(index)}
                      onClick={() => {
                        onPick(text);
                        close();
                      }}
                    >
                      <History aria-hidden="true" />
                      <span className="ni-mono">{text}</span>
                    </button>
                    <button
                      type="button"
                      className="nrs-forget"
                      tabIndex={-1}
                      aria-label={`Remove ${text} from recent searches`}
                      title="Remove"
                      onClick={() => {
                        onForget(text);
                        inputRef.current?.focus();
                        if (recent.length <= 1) setOpen(false);
                      }}
                    >
                      <X aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="nrs-clear"
                onClick={() => {
                  onClear();
                  close();
                }}
              >
                Clear recent searches
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
