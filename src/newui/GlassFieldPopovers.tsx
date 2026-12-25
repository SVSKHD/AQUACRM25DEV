import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import {
  MONTHS,
  WEEKDAYS,
  addDays,
  addMonths,
  commitValue,
  monthGrid,
  pad,
  parseDateValue,
  sameDay,
  startOfMonth,
  ym,
  ymd,
  type DateMode,
} from "./glassFieldUtils";

/*
 * Liquid-glass lists and calendars for the browser's own form controls in
 * the new UI. The screens keep their native <select> and date inputs (same
 * values, same onChange, same keyboard arrows); with a mouse or trackpad,
 * the list or calendar that opens is this one instead of the operating
 * system's. Touch keeps the phone's own pickers. Add `data-native-picker`
 * to a control (or a parent) to keep the browser's.
 *
 * Opens: click; on a select also Space, Enter, Alt+↓ or F4; on a date field
 * Alt+↓ or F4. Escape closes and returns focus. The value is written through
 * the native setter and announced with input / change events, so React's
 * onChange runs exactly as if the browser had changed it.
 */

const SCOPE = ".nui, .nui-drawer, .nui-modal";
const DATE_TYPES: string[] = ["date", "datetime-local", "month"];

type OpenState =
  | { kind: "select"; el: HTMLSelectElement; keyboard: boolean }
  | { kind: "date"; el: HTMLInputElement; mode: DateMode; keyboard: boolean };

const inScope = (el: Element) =>
  Boolean(el.closest(SCOPE)) && !el.closest("[data-native-picker]");

function enhancedSelect(target: unknown): HTMLSelectElement | null {
  if (!(target instanceof Element)) return null;
  const el = target.closest("select");
  if (!el || el.multiple || el.size > 1 || el.disabled || !inScope(el))
    return null;
  return el;
}

function enhancedDate(target: unknown): HTMLInputElement | null {
  if (!(target instanceof HTMLInputElement)) return null;
  if (!DATE_TYPES.includes(target.type)) return null;
  if (target.disabled || target.readOnly || !inScope(target)) return null;
  return target;
}

const anchorOf = (el: Element) =>
  (el.closest(".ni-filter") as HTMLElement | null) ?? (el as HTMLElement);

// ---------- Dates ----------

function DatePanel({
  el,
  mode,
  keyboard,
  onDone,
}: {
  el: HTMLInputElement;
  mode: DateMode;
  keyboard: boolean;
  onDone: () => void;
}) {
  const today = useMemo(() => new Date(), []);
  const [value, setValue] = useState(el.value);
  const selected = parseDateValue(value, mode);
  const time = mode === "datetime-local" ? value.slice(11, 16) : "";
  const min = el.min ? parseDateValue(el.min, mode) : null;
  const max = el.max ? parseDateValue(el.max, mode) : null;

  const [view, setView] = useState(() => startOfMonth(selected ?? today));
  const [focusDay, setFocusDay] = useState(() => selected ?? today);
  const [dir, setDir] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);
  const keyboardMoved = useRef(keyboard);

  // Typing in the field moves the calendar along.
  useEffect(() => {
    const sync = () => {
      setValue(el.value);
      const next = parseDateValue(el.value, mode);
      if (next) {
        setFocusDay(next);
        setView((current) =>
          ym(current) === ym(next) ? current : startOfMonth(next),
        );
      }
    };
    el.addEventListener("input", sync);
    el.addEventListener("change", sync);
    return () => {
      el.removeEventListener("input", sync);
      el.removeEventListener("change", sync);
    };
  }, [el, mode]);

  useEffect(() => {
    if (!keyboardMoved.current) return;
    gridRef.current
      ?.querySelector<HTMLButtonElement>('[data-focus="true"]')
      ?.focus({ preventScroll: true });
  }, [focusDay, view]);

  const outOfRange = (d: Date) => {
    if (mode === "month") {
      if (min && ym(d) < ym(min)) return true;
      if (max && ym(d) > ym(max)) return true;
      return false;
    }
    if (min && ymd(d) < ymd(min)) return true;
    if (max && ymd(d) > ymd(max)) return true;
    return false;
  };

  const write = (next: string) => {
    commitValue(el, next);
    setValue(next);
  };

  const pickDay = (d: Date) => {
    if (outOfRange(d)) return;
    if (mode === "datetime-local") {
      const now = new Date();
      write(`${ymd(d)}T${time || `${pad(now.getHours())}:00`}`);
      setFocusDay(d);
      return;
    }
    write(ymd(d));
    onDone();
  };

  const pickMonth = (d: Date) => {
    if (outOfRange(d)) return;
    write(ym(d));
    onDone();
  };

  const moveView = (step: number) => {
    setDir(step);
    if (mode === "month") {
      setView((current) => new Date(current.getFullYear() + step, 0, 1));
      return;
    }
    setView((current) => addMonths(current, step));
    setFocusDay((current) => addMonths(current, step));
  };

  const moveFocus = (next: Date) => {
    keyboardMoved.current = true;
    if (mode !== "month" && ym(next) !== ym(view)) {
      setDir(next > view ? 1 : -1);
      setView(startOfMonth(next));
    }
    if (mode === "month" && next.getFullYear() !== view.getFullYear()) {
      setDir(next.getFullYear() > view.getFullYear() ? 1 : -1);
      setView(new Date(next.getFullYear(), 0, 1));
    }
    setFocusDay(next);
  };

  const onGridKey = (event: ReactKeyboardEvent) => {
    const month = mode === "month";
    const steps: Record<string, () => Date> = month
      ? {
          ArrowLeft: () => addMonths(focusDay, -1),
          ArrowRight: () => addMonths(focusDay, 1),
          ArrowUp: () => addMonths(focusDay, -3),
          ArrowDown: () => addMonths(focusDay, 3),
          PageUp: () => addMonths(focusDay, -12),
          PageDown: () => addMonths(focusDay, 12),
        }
      : {
          ArrowLeft: () => addDays(focusDay, -1),
          ArrowRight: () => addDays(focusDay, 1),
          ArrowUp: () => addDays(focusDay, -7),
          ArrowDown: () => addDays(focusDay, 7),
          PageUp: () => addMonths(focusDay, -1),
          PageDown: () => addMonths(focusDay, 1),
          Home: () => addDays(focusDay, -focusDay.getDay()),
          End: () => addDays(focusDay, 6 - focusDay.getDay()),
        };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    moveFocus(step());
  };

  const title =
    mode === "month"
      ? String(view.getFullYear())
      : view.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  const viewKey = mode === "month" ? title : ym(view);
  const slide = dir > 0 ? " is-from-right" : dir < 0 ? " is-from-left" : "";

  return (
    <div className="ngp-cal">
      <div className="ngp-cal-head">
        <button
          type="button"
          className="ngp-nav"
          aria-label={mode === "month" ? "Previous year" : "Previous month"}
          onClick={() => moveView(-1)}
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        <strong className="ngp-cal-title" aria-live="polite">
          {title}
        </strong>
        <button
          type="button"
          className="ngp-nav"
          aria-label={mode === "month" ? "Next year" : "Next month"}
          onClick={() => moveView(1)}
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </div>

      {mode === "month" ? (
        <div
          key={viewKey}
          ref={gridRef}
          className={`ngp-months${slide}`}
          onKeyDown={onGridKey}
        >
          {MONTHS.map((label, index) => {
            const d = new Date(view.getFullYear(), index, 1);
            const isFocus =
              focusDay.getFullYear() === d.getFullYear() &&
              focusDay.getMonth() === index;
            return (
              <button
                key={label}
                type="button"
                className="ngp-month"
                tabIndex={isFocus ? 0 : -1}
                data-focus={isFocus}
                aria-pressed={Boolean(selected && ym(selected) === ym(d))}
                aria-current={ym(d) === ym(today) ? "date" : undefined}
                disabled={outOfRange(d)}
                onClick={() => pickMonth(d)}
              >
                {label}
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <div className="ngp-weekdays" aria-hidden="true">
            {WEEKDAYS.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>
          <div
            key={viewKey}
            ref={gridRef}
            className={`ngp-days${slide}`}
            role="group"
            aria-label={title}
            onKeyDown={onGridKey}
          >
            {monthGrid(view).map((d) => {
              const isFocus = sameDay(d, focusDay);
              return (
                <button
                  key={ymd(d)}
                  type="button"
                  className={`ngp-day${d.getMonth() !== view.getMonth() ? " is-outside" : ""}`}
                  tabIndex={isFocus ? 0 : -1}
                  data-focus={isFocus}
                  aria-label={d.toLocaleDateString("en-IN", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                  aria-pressed={sameDay(d, selected)}
                  aria-current={sameDay(d, today) ? "date" : undefined}
                  disabled={outOfRange(d)}
                  onClick={() => pickDay(d)}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>
        </>
      )}

      {mode === "datetime-local" && (
        <label className="ngp-time">
          <span>Time</span>
          <input
            type="time"
            value={time}
            disabled={!selected}
            onChange={(event) => {
              if (selected && event.target.value)
                write(`${ymd(selected)}T${event.target.value}`);
            }}
          />
        </label>
      )}

      <div className="ngp-cal-foot">
        <button
          type="button"
          className="ngp-link"
          onClick={() => (mode === "month" ? pickMonth(today) : pickDay(today))}
          disabled={outOfRange(today)}
        >
          {mode === "month" ? "This month" : "Today"}
        </button>
        {!el.required && (
          <button
            type="button"
            className="ngp-link"
            onClick={() => {
              write("");
              onDone();
            }}
          >
            Clear
          </button>
        )}
        {mode === "datetime-local" && (
          <button type="button" className="ngp-done" onClick={onDone}>
            Done
          </button>
        )}
      </div>
    </div>
  );
}

// ---------- Select ----------

function SelectList({
  el,
  onDone,
}: {
  el: HTMLSelectElement;
  onDone: () => void;
}) {
  const options = useMemo(
    () =>
      Array.from(el.options).map((option, index) => ({
        index,
        value: option.value,
        label: option.label || option.text,
        disabled: option.disabled,
        group:
          option.parentElement instanceof HTMLOptGroupElement
            ? option.parentElement.label
            : "",
      })),
    [el],
  );
  const [active, setActive] = useState(Math.max(0, el.selectedIndex));
  const listRef = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const id = useMemo(
    () => `ngp-list-${Math.random().toString(36).slice(2, 8)}`,
    [],
  );
  const name =
    el.getAttribute("aria-label") ||
    el
      .closest("label")
      ?.querySelector(".ni-filter-label")
      ?.textContent?.replace(/:$/, "") ||
    "Options";

  useEffect(() => {
    listRef.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`#${id}-${active}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active, id]);

  const pick = (index: number) => {
    const option = options[index];
    if (!option || option.disabled) return;
    if (el.value !== option.value) commitValue(el, option.value);
    onDone();
  };

  const step = (from: number, by: number) => {
    let next = from;
    for (let i = 0; i < options.length; i++) {
      next = Math.min(options.length - 1, Math.max(0, next + by));
      if (!options[next].disabled) return next;
      if (next === 0 || next === options.length - 1) break;
    }
    return from;
  };

  const onKey = (event: ReactKeyboardEvent) => {
    const keys: Record<string, () => number> = {
      ArrowDown: () => step(active, 1),
      ArrowUp: () => step(active, -1),
      PageDown: () => step(active, 8),
      PageUp: () => step(active, -8),
      Home: () => step(-1, 1),
      End: () => step(options.length, -1),
    };
    if (keys[event.key]) {
      event.preventDefault();
      setActive(keys[event.key]());
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      pick(active);
      return;
    }
    if (event.key === "Tab") {
      pick(active);
      return;
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
      const now = Date.now();
      typed.current.text =
        (now - typed.current.at < 700 ? typed.current.text : "") +
        event.key.toLowerCase();
      typed.current.at = now;
      const match = options.findIndex(
        (option, index) =>
          !option.disabled &&
          index !== active &&
          option.label.toLowerCase().startsWith(typed.current.text),
      );
      const found =
        match >= 0
          ? match
          : options.findIndex(
              (option) =>
                !option.disabled &&
                option.label.toLowerCase().startsWith(typed.current.text),
            );
      if (found >= 0) setActive(found);
    }
  };

  let lastGroup = "";
  return (
    <div
      ref={listRef}
      className="ngp-list"
      role="listbox"
      tabIndex={-1}
      aria-label={name}
      aria-activedescendant={`${id}-${active}`}
      onKeyDown={onKey}
    >
      {options.map((option) => {
        const header =
          option.group && option.group !== lastGroup ? option.group : "";
        lastGroup = option.group;
        const selected = option.index === el.selectedIndex;
        return (
          <div key={option.index} role="presentation">
            {header && (
              <div className="ngp-group" role="presentation">
                {header}
              </div>
            )}
            <div
              id={`${id}-${option.index}`}
              role="option"
              aria-selected={selected}
              aria-disabled={option.disabled || undefined}
              className={`ngp-option${option.index === active ? " is-active" : ""}`}
              onMouseDown={(event) => event.preventDefault()}
              onMouseMove={() => !option.disabled && setActive(option.index)}
              onClick={() => pick(option.index)}
            >
              <span>{option.label}</span>
              {selected && <Check aria-hidden="true" />}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------- Host ----------

export default function GlassFieldPopovers() {
  const [open, setOpen] = useState<OpenState | null>(null);
  const [pos, setPos] = useState<{
    top: number;
    left: number;
    up: boolean;
  } | null>(null);
  const [tick, setTick] = useState(0);
  const openRef = useRef(open);
  openRef.current = open;
  const popRef = useRef<HTMLDivElement>(null);
  const pointer = useRef<string>("mouse");

  const close = useCallback((refocus: boolean) => {
    const current = openRef.current;
    setOpen(null);
    if (refocus && current?.el.isConnected)
      current.el.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      pointer.current = event.pointerType;
    };
    const onDown = (event: MouseEvent) => {
      if (event.button !== 0) return;
      const target = event.target;
      if (target instanceof Node && popRef.current?.contains(target)) return;
      // Phones and tablets keep their own pickers.
      if (pointer.current === "touch" || pointer.current === "pen") {
        if (openRef.current) setOpen(null);
        return;
      }
      const pill =
        target instanceof Element ? target.closest(".ni-filter") : null;
      const select =
        enhancedSelect(target) ??
        (pill ? enhancedSelect(pill.querySelector("select")) : null);
      if (select) {
        event.preventDefault();
        select.focus({ preventScroll: true });
        setOpen((current) =>
          current?.el === select
            ? null
            : { kind: "select", el: select, keyboard: false },
        );
        return;
      }
      const date = enhancedDate(target);
      if (date) {
        if (openRef.current?.el !== date)
          setOpen({
            kind: "date",
            el: date,
            mode: date.type as DateMode,
            keyboard: false,
          });
        return;
      }
      if (openRef.current) setOpen(null);
    };
    const onKey = (event: KeyboardEvent) => {
      const current = openRef.current;
      if (current && event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        close(true);
        return;
      }
      if (current) return;
      if (event.ctrlKey || event.metaKey) return;
      const select = enhancedSelect(event.target);
      if (
        select &&
        ((event.altKey &&
          (event.key === "ArrowDown" || event.key === "ArrowUp")) ||
          (!event.altKey &&
            (event.key === " " || event.key === "Enter" || event.key === "F4")))
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
        setOpen({ kind: "select", el: select, keyboard: true });
        return;
      }
      const date = enhancedDate(event.target);
      if (
        date &&
        ((event.altKey && event.key === "ArrowDown") || event.key === "F4")
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
        setOpen({
          kind: "date",
          el: date,
          mode: date.type as DateMode,
          keyboard: true,
        });
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      const current = openRef.current;
      if (!current) return;
      const target = event.target as Node;
      if (target === current.el || popRef.current?.contains(target)) return;
      setOpen(null);
    };
    const onMove = () => {
      if (openRef.current) setTick((n) => n + 1);
    };
    window.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("mousedown", onDown, true);
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("focusin", onFocusIn, true);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("mousedown", onDown, true);
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("focusin", onFocusIn, true);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [close]);

  // Place it under the field (above when there is no room below).
  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    if (!open.el.isConnected) {
      setOpen(null);
      return;
    }
    const pop = popRef.current;
    if (!pop) return;
    const box = anchorOf(open.el).getBoundingClientRect();
    const width = pop.offsetWidth;
    const height = pop.offsetHeight;
    const gap = 6;
    const below = window.innerHeight - box.bottom - gap - 8;
    const above = box.top - gap - 8;
    const up = below < height && above > below;
    setPos({
      left: Math.min(Math.max(8, box.left), window.innerWidth - width - 8),
      top: up ? Math.max(8, box.top - gap - height) : box.bottom + gap,
      up,
    });
  }, [open, tick]);

  if (!open) return null;
  const minWidth =
    open.kind === "select" ? anchorOf(open.el).offsetWidth : undefined;
  const style: CSSProperties = {
    position: "fixed",
    top: pos?.top ?? 0,
    left: pos?.left ?? 0,
    minWidth,
    // Not visibility: hidden, which would stop focus moving in.
    opacity: pos ? undefined : 0,
    pointerEvents: pos ? undefined : "none",
  };

  return createPortal(
    <div
      ref={popRef}
      className={`ngp nui-layer ngp-${open.kind}${pos?.up ? " is-up" : ""}`}
      style={style}
      {...(open.kind === "date"
        ? {
            role: "dialog",
            "aria-label":
              open.mode === "month" ? "Choose a month" : "Choose a date",
          }
        : {})}
    >
      {open.kind === "select" ? (
        <SelectList el={open.el} onDone={() => close(true)} />
      ) : (
        <DatePanel
          el={open.el}
          mode={open.mode}
          keyboard={open.keyboard}
          onDone={() => close(true)}
        />
      )}
    </div>,
    document.body,
  );
}
