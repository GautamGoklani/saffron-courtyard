import { useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { DatePicker } from "../../Controls";
import {
  day,
  formatDate,
  formatTime,
  type Settings,
} from "../../../../../packages/shared";

function Chips({
  title,
  hint,
  items,
  show = (v) => v,
  change,
  sorted = false,
  children,
}: {
  title: string;
  hint?: string;
  items: string[];
  show?: (v: string) => string;
  change: (items: string[]) => void;
  sorted?: boolean;
  children: (add: (v: string) => void) => ReactNode;
}) {
  const add = (v: string) => {
    const value = v.trim();
    if (!value || items.includes(value)) return;
    const next = [...items, value];
    change(sorted ? next.sort() : next);
  };
  return (
    <fieldset className="chipField">
      <legend>{title}</legend>
      {hint && <small>{hint}</small>}
      <div className="chipList">
        {!items.length && <span className="none">None</span>}
        {items.map((v) => (
          <span key={v}>
            {show(v)}
            <button
              type="button"
              aria-label={"Remove " + show(v)}
              onClick={() => change(items.filter((i) => i !== v))}
            >
              <X size={14} />
            </button>
          </span>
        ))}
      </div>
      <div className="chipAdd">{children(add)}</div>
    </fieldset>
  );
}
export function SettingsForm({
  settings,
  save,
}: {
  settings: Settings;
  save: (value: Settings) => void;
}) {
  const [value, set] = useState(settings);
  const [time, pickTime] = useState("");
  const [category, name] = useState("");
  const patch = (part: Partial<Settings>) => set({ ...value, ...part });
  const number = (v: string) => (v === "" ? NaN : Number(v));
  const text = (n: number) => (Number.isNaN(n) ? "" : n);
  return (
    <form
      className="settingsForm"
      onSubmit={(e) => {
        e.preventDefault();
        save(value);
      }}
    >
      <label>
        Seats per sitting
        <input
          type="number"
          min="1"
          max="200"
          required
          value={text(value.capacity)}
          onChange={(e) => patch({ capacity: number(e.target.value) })}
        />
      </label>
      <fieldset className="chipField">
        <legend>Opening hours</legend>
        <small>Shown on the website. Orders are taken only in these hours.</small>
        {value.hours.map((p, i) => (
          <div className="hoursRow" key={i}>
            <b>{p.name}</b>
            {(["open", "close"] as const).map((k) => (
              <input
                key={k}
                type="time"
                required
                aria-label={p.name + (k === "open" ? " opens" : " closes")}
                value={p[k]}
                onChange={(e) =>
                  patch({
                    hours: value.hours.map((old, n) =>
                      n === i ? { ...old, [k]: e.target.value } : old,
                    ),
                  })
                }
              />
            ))}
          </div>
        ))}
      </fieldset>
      <Chips
        title="Sittings"
        hint="The times guests can book a table."
        items={value.times}
        show={formatTime}
        sorted
        change={(times) => patch({ times })}
      >
        {(add) => (
          <>
            <input
              type="time"
              aria-label="New sitting"
              value={time}
              onChange={(e) => pickTime(e.target.value)}
            />
            <button
              type="button"
              className="outline"
              disabled={!time}
              onClick={() => {
                add(time);
                pickTime("");
              }}
            >
              Add sitting
            </button>
          </>
        )}
      </Chips>
      <Chips
        title="Closed dates"
        hint="No bookings or orders are taken on these days."
        items={value.closed}
        show={formatDate}
        sorted
        change={(closed) => patch({ closed })}
      >
        {(add) => (
          <DatePicker
            label="Add a closed date"
            placeholder="Add a date"
            value=""
            min={day()}
            onChange={add}
          />
        )}
      </Chips>
      <div className="pair">
        {(["pickup", "delivery"] as const).map((k) => (
          <label key={k}>
            {k === "pickup" ? "Pickup" : "Delivery"} estimate (minutes)
            <input
              type="number"
              min="5"
              max="240"
              required
              value={text(value.prep[k])}
              onChange={(e) =>
                patch({ prep: { ...value.prep, [k]: number(e.target.value) } })
              }
            />
          </label>
        ))}
      </div>
      <Chips
        title="Menu categories"
        hint="The menu lists categories in this order."
        items={value.categories}
        change={(categories) => patch({ categories })}
      >
        {(add) => (
          <>
            <input
              aria-label="New category"
              maxLength={30}
              value={category}
              onChange={(e) => name(e.target.value)}
            />
            <button
              type="button"
              className="outline"
              disabled={!category.trim()}
              onClick={() => {
                add(category);
                name("");
              }}
            >
              Add category
            </button>
          </>
        )}
      </Chips>
      <button>Save settings</button>
    </form>
  );
}
