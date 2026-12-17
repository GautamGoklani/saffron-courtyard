import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { day, formatDate, type Booking } from "../../../../../packages/shared";
type Props = {
  bookings: Booking[];
  date: string;
  select: (date: string) => void;
  closed: string[];
};
export function Calendar({ bookings, date, select, closed }: Props) {
  const [month, setMonth] = useState(
    () => new Date((date || day()).slice(0, 7) + "-01T00:00:00Z"),
  );
  const move = (amount: number) =>
    setMonth(
      new Date(
        Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + amount, 1),
      ),
    );
  const days = new Date(
    Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return (
    <div className="month">
      <div className="row">
        <button
          className="outline"
          aria-label="Previous month"
          onClick={() => move(-1)}
        >
          <ArrowLeft size={16} />
        </button>
        <h3>
          {month.toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </h3>
        <button
          className="outline"
          aria-label="Next month"
          onClick={() => move(1)}
        >
          <ArrowRight size={16} />
        </button>
      </div>
      <div className="calendar">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <span key={d}>{d}</span>
        ))}
        {Array.from({ length: month.getUTCDay() }, (_, i) => (
          <span key={-i - 1} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const value =
            month.toISOString().slice(0, 8) + String(i + 1).padStart(2, "0");
          const total = bookings
            .filter((b) => b.date === value && b.status === "Confirmed")
            .reduce((n, b) => n + b.guests, 0);
          const label = closed.includes(value)
            ? "Closed"
            : total
              ? total + " guests"
              : "";
          return (
            <button
              aria-label={formatDate(value) + " " + label}
              aria-pressed={date === value}
              key={value}
              className={date === value ? "" : "outline"}
              onClick={() => select(value)}
            >
              {i + 1}
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
