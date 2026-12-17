import {
  useState,
  useRef,
  useLayoutEffect,
  useId,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
} from "lucide-react";
import { day, formatDate } from "../../../packages/shared";
import "./controls.css";

function Picker({
  label,
  text,
  calendar = false,
  children,
}: {
  label: string;
  text: string;
  calendar?: boolean;
  children: (close: () => void) => ReactNode;
}) {
  const [open, set] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null),
    popup = useRef<HTMLDivElement>(null);
  const id = useId();
  function close() {
    set(false);
    trigger.current?.focus({ preventScroll: true });
  }
  useLayoutEffect(() => {
    if (!open) return;
    const box = popup.current!,
      button = trigger.current!;
    function position() {
      const r = button.getBoundingClientRect();
      box.style.minWidth = Math.min(r.width, innerWidth - 24) + "px";
      box.style.left =
        Math.max(12, Math.min(r.left, innerWidth - box.offsetWidth - 12)) +
        "px";
      const h = box.offsetHeight;
      box.style.top =
        Math.max(
          10,
          Math.min(
            innerHeight - h - 10,
            r.bottom + 6 + h > innerHeight && r.top > h + 6
              ? r.top - h - 6
              : r.bottom + 6,
          ),
        ) + "px";
    }
    function outside(e: Event) {
      if (!box.contains(e.target as Node) && !button.contains(e.target as Node))
        set(false);
    }
    position();
    const observer = new ResizeObserver(position);
    observer.observe(box);
    const active =
      box.querySelector<HTMLElement>(
        '[aria-selected="true"],[aria-pressed="true"]',
      ) || box.querySelector<HTMLElement>("button:not(:disabled)");
    active?.focus({ preventScroll: true });
    if (active)
      box.scrollTop = Math.max(0, active.offsetTop - box.clientHeight / 2);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      observer.disconnect();
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [open]);
  return (
    <>
      <button
        className="picker"
        ref={trigger}
        type="button"
        aria-label={label}
        aria-haspopup={calendar ? "dialog" : "listbox"}
        aria-controls={open ? id : undefined}
        aria-expanded={open}
        onClick={() => set(!open)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            set(true);
          }
          if (e.key === "Escape") close();
        }}
      >
        {text}
        {calendar ? <CalendarDays size={17} /> : <ChevronDown size={16} />}
      </button>
      {open &&
        createPortal(
          <div
            ref={popup}
            id={id}
            className={"pickerPanel " + (calendar ? "datePanel" : "")}
            role={calendar ? "dialog" : "listbox"}
            aria-label={label}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                close();
                return;
              }
              if (e.key === "Tab") {
                close();
                return;
              }
              const buttons = Array.from(
                e.currentTarget.querySelectorAll<HTMLElement>(
                  "button:not(:disabled)",
                ),
              );
              const index = buttons.indexOf(
                document.activeElement as HTMLElement,
              );
              const delta: Record<string, number> = {
                ArrowDown: calendar ? 7 : 1,
                ArrowUp: calendar ? -7 : -1,
                ArrowRight: 1,
                ArrowLeft: -1,
                Home: -index,
                End: buttons.length - 1 - index,
              };
              if (e.key in delta) {
                e.preventDefault();
                buttons[
                  (index + delta[e.key] + buttons.length) % buttons.length
                ]?.focus();
              }
            }}
          >
            {children(close)}
          </div>,
          document.body,
        )}
    </>
  );
}
type Choice = string | [string, string];
export const parties = Array.from({ length: 8 }, (_, i): [string, string] => [
  String(i + 1),
  i + 1 + (i ? " guests" : " guest"),
]);
export function Select({
  label,
  items,
  value,
  onChange,
  name,
  initial = "",
}: {
  label: string;
  items: Choice[];
  value?: string;
  onChange?: (v: string) => void;
  name?: string;
  initial?: string;
}) {
  const [local, set] = useState(initial);
  const selected = value ?? local;
  const options = items.map((i): [string, string] =>
    typeof i === "string" ? [i, i] : i,
  );
  return (
    <>
      {name && <input type="hidden" name={name} value={selected} />}
      <Picker
        label={label}
        text={options.find(([v]) => v === selected)?.[1] ?? selected}
      >
        {(close) =>
          options.map(([v, t]) => (
            <button
              key={v}
              type="button"
              role="option"
              aria-selected={v === selected}
              onClick={() => {
                set(v);
                onChange?.(v);
                close();
              }}
            >
              {t}
              {v === selected && <Check size={16} />}
            </button>
          ))
        }
      </Picker>
    </>
  );
}
const asDate = (v: string) => new Date(v + "T00:00:00Z");
const iso = (d: Date) => d.toISOString().slice(0, 10);
export function DatePicker({
  label = "Date",
  value,
  onChange,
  min = "",
  max = "",
  placeholder = "All dates",
}: {
  placeholder?: string;
  label?: string;
  value: string;
  onChange: (v: string) => void;
  min?: string;
  max?: string;
}) {
  return (
    <Picker
      calendar
      label={label}
      text={
        value ? formatDate(value) : placeholder
      }
    >
      {(close) => (
        <Month
          value={value}
          min={min}
          max={max}
          choose={(v) => {
            onChange(v);
            close();
          }}
        />
      )}
    </Picker>
  );
}
function Month({
  value,
  min,
  max,
  choose,
}: {
  value: string;
  min: string;
  max: string;
  choose: (v: string) => void;
}) {
  const [month, set] = useState(() =>
    asDate((value || day()).slice(0, 7) + "-01"),
  );
  const date = (offset: number, n: number) =>
    new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + offset, n));
  return (
    <>
      <div className="monthBar">
        <button
          type="button"
          aria-label="Previous month"
          disabled={!!min && iso(date(0, 0)) < min}
          onClick={() => set(date(-1, 1))}
        >
          <ChevronLeft size={18} />
        </button>
        <b>
          {month.toLocaleString("en-IN", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </b>
        <button
          type="button"
          aria-label="Next month"
          disabled={!!max && iso(date(1, 1)) > max}
          onClick={() => set(date(1, 1))}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="dateGrid">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <small key={d}>{d}</small>
        ))}
        {Array.from({ length: date(1, 0).getUTCDate() }, (_, i) => {
          const v = iso(date(0, i + 1));
          return (
            <button
              key={v}
              type="button"
              style={
                i === 0 ? { gridColumnStart: month.getUTCDay() + 1 } : undefined
              }
              aria-label={formatDate(v)}
              aria-current={v === day() ? "date" : undefined}
              aria-pressed={value === v}
              disabled={v < min || (!!max && v > max)}
              onClick={() => choose(v)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </>
  );
}
export function Confirm({
  question,
  detail,
  options,
  children,
  onConfirm,
  confirmLabel = "Confirm",
  className = "outline",
}: {
  question: string;
  detail?: string;
  /** Choices the user must pick from before confirming. */
  options?: string[];
  children: ReactNode;
  onConfirm: (choice: string) => void;
  confirmLabel?: string;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [choice, choose] = useState("");
  const group = useId();
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => {
          choose("");
          dialog.current?.showModal();
        }}
      >
        {children}
      </button>
      {createPortal(
        <dialog
          ref={dialog}
          className="confirmBox"
          aria-label={question}
          onClick={(e) => {
            if (e.target === e.currentTarget) dialog.current?.close();
          }}
        >
          <div>
            <h3>{question}</h3>
            {detail && <p>{detail}</p>}
            {options && (
              <div className="choices">
                {options.map((o) => (
                  <label key={o}>
                    <input
                      type="radio"
                      name={group}
                      checked={choice === o}
                      onChange={() => choose(o)}
                    />
                    {o}
                  </label>
                ))}
              </div>
            )}
            <div className="row">
              <button
                className="outline"
                type="button"
                onClick={() => dialog.current?.close()}
              >
                Go back
              </button>
              <button
                type="button"
                disabled={!!options && !choice}
                onClick={() => {
                  dialog.current?.close();
                  onConfirm(choice);
                }}
              >
                {confirmLabel}
              </button>
            </div>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
