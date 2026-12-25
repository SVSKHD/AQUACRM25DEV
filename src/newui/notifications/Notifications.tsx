/*
 * In-app notifications for long-running work (utils/backgroundTasks):
 * a right-side stack of toasts that stay until clicked or closed (also
 * after a refresh), and a header bell with everything recent plus what is
 * still in progress. A toast or row click opens where the result lives.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Image as ImageIcon,
  Info,
  Loader2,
  X,
} from "lucide-react";
import {
  clearNotifications,
  dismissToast,
  markAllRead,
  markRead,
  timeAgo,
  useNotifications,
  useTasks,
  type AppNotification,
} from "../../utils/backgroundTasks";
import { launchFlight } from "./flight";
import "./notifications.css";

const MAX_TOASTS = 3;

const ToneIcon = ({ tone }: { tone: AppNotification["tone"] }) =>
  tone === "success" ? (
    <CheckCircle2 aria-hidden="true" />
  ) : tone === "error" ? (
    <AlertTriangle aria-hidden="true" />
  ) : (
    <Info aria-hidden="true" />
  );

function Thumb({ note }: { note: AppNotification }) {
  const [broken, setBroken] = useState(false);
  if (!note.image || broken)
    return (
      <span className={`nnt-thumb nnt-thumb-icon nnt-${note.tone}`}>
        {note.tone === "success" ? (
          <ImageIcon aria-hidden="true" />
        ) : (
          <ToneIcon tone={note.tone} />
        )}
      </span>
    );
  return (
    <img
      className="nnt-thumb"
      src={note.image}
      alt=""
      loading="lazy"
      onError={() => setBroken(true)}
    />
  );
}

/** Re-render every minute so "2 min ago" stays true. */
function useMinuteTick() {
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setTick((n) => n + 1), 60000);
    return () => window.clearInterval(timer);
  }, []);
}

export function NotificationToasts() {
  const notes = useNotifications();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  useMinuteTick();
  const toasts = notes.filter((note) => note.toast).slice(0, MAX_TOASTS);
  const hidden = notes.filter((note) => note.toast).length - toasts.length;

  // A swipe ends with a click on the toast: ignore that one.
  const dragged = useRef(0);
  const downAt = useRef<{ x: number; y: number } | null>(null);
  const open = (
    note: AppNotification,
    from: HTMLElement,
    at: { x: number; y: number },
  ) => {
    if (Date.now() - dragged.current < 300) return;
    const down = downAt.current;
    if (down && Math.hypot(at.x - down.x, at.y - down.y) > 10) return;
    // The picture flies into its card on the destination (Image studio).
    launchFlight(
      reduce ? null : from.querySelector<HTMLElement>("img.nnt-thumb"),
    );
    markRead(note.id);
    navigate(note.href);
  };

  return createPortal(
    <div className="nnt-stack nui-layer" aria-label="Notifications">
      <div className="nnt-live" role="status" aria-live="polite">
        {toasts[0] ? `${toasts[0].title}: ${toasts[0].body}` : ""}
      </div>
      <AnimatePresence initial={false}>
        {toasts.map((note) => (
          <motion.div
            key={note.id}
            layout={!reduce}
            className={`nnt-toast nnt-${note.tone}`}
            // Swipe right to close (the X does the same).
            drag={reduce ? false : "x"}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: 0.04, right: 0.9 }}
            dragSnapToOrigin
            onDragStart={() => {
              dragged.current = Date.now();
            }}
            onDragEnd={(_, info) => {
              dragged.current = Date.now();
              if (info.offset.x > 90 || info.velocity.x > 600)
                dismissToast(note.id);
            }}
            initial={
              reduce ? { opacity: 0 } : { opacity: 0, x: 48, scale: 0.98 }
            }
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: 56 }}
            transition={{
              duration: reduce ? 0.12 : 0.32,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <button
              type="button"
              className="nnt-open"
              onPointerDown={(event) => {
                downAt.current = { x: event.clientX, y: event.clientY };
              }}
              onClick={(event) =>
                open(note, event.currentTarget, {
                  x: event.clientX,
                  y: event.clientY,
                })
              }
              aria-label={`${note.title}: ${note.body}. Open`}
            >
              <Thumb note={note} />
              <span className="nnt-text">
                <span className="nnt-title">
                  <ToneIcon tone={note.tone} />
                  {note.title}
                </span>
                <span className="nnt-body">{note.body}</span>
                <span className="nnt-time">
                  {timeAgo(note.createdAt)} · Open
                </span>
              </span>
            </button>
            <button
              type="button"
              className="nnt-close"
              aria-label={`Close: ${note.title}`}
              onClick={() => dismissToast(note.id)}
            >
              <X aria-hidden="true" />
            </button>
          </motion.div>
        ))}
        {hidden > 0 && (
          <motion.p
            key="more"
            className="nnt-more"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {hidden} more in notifications
          </motion.p>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}

export function NotificationBell() {
  const notes = useNotifications();
  const tasks = useTasks();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useMinuteTick();
  const unread = notes.filter((note) => !note.read).length;
  const count = unread + tasks.length;
  const reduce = useReducedMotion();

  // Overall progress of the running work (null: no step counts yet).
  const known = tasks.filter(
    (task) => task.steps && task.progress !== undefined,
  );
  const progress = known.length
    ? known.reduce(
        (sum, task) =>
          sum + Math.min(1, (task.progress || 0) / (task.steps || 1)),
        0,
      ) / known.length
    : null;

  // Something new arrived: the bell nudges once.
  const before = useRef(unread);
  useEffect(() => {
    const grew = unread > before.current;
    before.current = unread;
    const icon = buttonRef.current?.querySelector("svg.lucide-bell");
    if (!grew || reduce || !icon || typeof icon.animate !== "function") return;
    icon.animate(
      [
        { transform: "rotate(0)" },
        { transform: "rotate(14deg)" },
        { transform: "rotate(-10deg)" },
        { transform: "rotate(6deg)" },
        { transform: "rotate(0)" },
      ],
      { duration: 520, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }, [unread, reduce]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const go = (href: string, id?: string, from?: HTMLElement) => {
    launchFlight(
      reduce || !from ? null : from.querySelector<HTMLElement>("img.nnt-thumb"),
    );
    if (id) markRead(id);
    setOpen(false);
    navigate(href);
  };

  return (
    <div className="nui-menu-anchor" ref={ref}>
      <button
        ref={buttonRef}
        type="button"
        className="nui-icon-btn nnt-bell"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={
          count
            ? `Notifications: ${unread} unread, ${tasks.length} in progress`
            : "Notifications"
        }
        title="Notifications"
        onClick={() => setOpen((value) => !value)}
      >
        <Bell aria-hidden="true" />
        {tasks.length > 0 && (
          <svg
            className={`nnt-ring${progress === null ? " is-spinning" : ""}`}
            viewBox="0 0 48 48"
            aria-hidden="true"
          >
            <circle
              cx="24"
              cy="24"
              r="22"
              pathLength="100"
              className="nnt-ring-track"
            />
            <circle
              cx="24"
              cy="24"
              r="22"
              pathLength="100"
              className="nnt-ring-fill"
              style={{
                strokeDashoffset:
                  progress === null ? 72 : 100 - Math.max(6, progress * 100),
              }}
            />
          </svg>
        )}
        <AnimatePresence>
          {unread > 0 && (
            <motion.span
              key={unread}
              className="nnt-badge"
              aria-hidden="true"
              initial={reduce ? false : { scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.4, opacity: 0, transition: { duration: 0.12 } }}
              transition={{ type: "spring", stiffness: 520, damping: 22 }}
            >
              {unread > 9 ? "9+" : unread}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      {open && (
        <div
          className="nnt-panel nui-glass-strong"
          role="dialog"
          aria-label="Notifications"
        >
          <div className="nnt-panel-head">
            <strong>Notifications</strong>
            <div>
              <button
                type="button"
                onClick={markAllRead}
                disabled={!unread && !notes.some((n) => n.toast)}
              >
                Mark all read
              </button>
              <button
                type="button"
                onClick={clearNotifications}
                disabled={!notes.length}
              >
                Clear
              </button>
            </div>
          </div>
          {tasks.length > 0 && (
            <section aria-label="In progress">
              <h3>In progress</h3>
              <ul>
                {tasks.map((task) => {
                  const pct =
                    task.steps && task.progress !== undefined
                      ? Math.min(
                          100,
                          Math.round((task.progress / task.steps) * 100),
                        )
                      : null;
                  return (
                    <li key={task.id}>
                      <button
                        type="button"
                        className="nnt-row"
                        onClick={() => go(task.href)}
                      >
                        <span className="nnt-thumb nnt-thumb-icon nnt-info">
                          <Loader2 aria-hidden="true" className="nnt-rotate" />
                        </span>
                        <span className="nnt-text">
                          <span className="nnt-title">{task.label}</span>
                          <span className="nnt-body">
                            {task.detail || "Started…"}
                          </span>
                          <span
                            className="nnt-progress"
                            role="progressbar"
                            aria-label={task.label}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={pct ?? undefined}
                          >
                            <span
                              className={
                                pct === null ? "nnt-indeterminate" : ""
                              }
                              style={
                                pct === null
                                  ? undefined
                                  : { width: `${Math.max(pct, 6)}%` }
                              }
                            />
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          <section aria-label="Recent">
            {tasks.length > 0 && <h3>Recent</h3>}
            {notes.length ? (
              <ul>
                {notes.map((note) => (
                  <li key={note.id}>
                    <button
                      type="button"
                      className={`nnt-row${note.read ? "" : " nnt-unread"}`}
                      onClick={(event) =>
                        go(note.href, note.id, event.currentTarget)
                      }
                    >
                      <Thumb note={note} />
                      <span className="nnt-text">
                        <span className="nnt-title">
                          <ToneIcon tone={note.tone} />
                          {note.title}
                        </span>
                        <span className="nnt-body">{note.body}</span>
                        <span className="nnt-time">
                          {timeAgo(note.createdAt)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="nnt-empty">
                Nothing yet. When a picture, Reel or blog job you start
                finishes, it shows here, even if you are on another screen.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
