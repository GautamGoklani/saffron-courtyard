import { useState } from "react";
import { DatePicker, Select } from "../../Controls";
import {
  day,
  formatTime,
  slots,
  type State,
} from "../../../../../packages/shared";
import { walkInGrace } from "../../../../../packages/shared/reservations";
/** Phone and walk-in bookings. */
export function BookingForm({
  state,
  save,
  close,
}: {
  state: State;
  save: (data: unknown) => void;
  close: () => void;
}) {
  const [date, pick] = useState(day());
  const [time, choose] = useState("");
  const times = slots(state, date, walkInGrace);
  const selected = times.some((t) => t.time === time) ? time : "";
  return (
    <form
      className="dishEditor bookingForm"
      aria-label="Add booking"
      onSubmit={(e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget));
        save({ ...f, guests: Number(f.guests), date, time: selected });
      }}
    >
      <label>
        Guest name
        <input name="name" required minLength={2} maxLength={80} />
      </label>
      <label>
        Date
        <DatePicker
          label="Booking date"
          value={date}
          min={day()}
          max={day(60)}
          onChange={pick}
        />
      </label>
      <label>
        Sitting
        <Select
          label="Sitting"
          value={selected}
          onChange={choose}
          items={[
            ["", times.length ? "Choose a time" : "No sittings left"],
            ...times.map((t): [string, string] => [
              t.time,
              formatTime(t.time) + " · " + t.left + " seats left",
            ]),
          ]}
        />
      </label>
      <label>
        Guests
        <input
          name="guests"
          type="number"
          required
          min="1"
          max={state.settings.capacity}
          defaultValue={2}
        />
      </label>
      <label>
        Mobile (optional)
        <input
          name="phone"
          type="tel"
          inputMode="numeric"
          pattern="[6-9][0-9]{9}"
          title="Enter a 10-digit Indian mobile number"
          maxLength={10}
        />
      </label>
      <label>
        Email (optional)
        <input name="email" type="email" maxLength={180} />
      </label>
      <label>
        Notes
        <input name="notes" maxLength={300} />
      </label>
      <div className="formActions">
        <button disabled={!selected}>Save booking</button>
        <button type="button" className="outline" onClick={close}>
          Close
        </button>
      </div>
    </form>
  );
}
