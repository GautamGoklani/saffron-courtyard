const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
/** "2026-12-17" → "Thu, 17 Dec 2026" */
export function formatDate(value: string) {
  const d = new Date(value + "T00:00:00Z");
  return (
    days[d.getUTCDay()] +
    ", " +
    d.getUTCDate() +
    " " +
    months[d.getUTCMonth()] +
    " " +
    d.getUTCFullYear()
  );
}
/** "19:30" → "7:30 pm", "18:00" → "6 pm" */
export function formatTime(value: string) {
  const [h, m] = value.split(":");
  return (
    (Number(h) % 12 || 12) +
    (m === "00" ? "" : ":" + m) +
    (Number(h) < 12 ? " am" : " pm")
  );
}
/** Splits an instant into its Jaipur date and time. */
export function local(value: string | number | Date) {
  const iso = new Date(+new Date(value) + 19800000).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}
export const formatClock = (value: string | number | Date) =>
  formatTime(local(value).time);
export const formatStamp = (value: string | number | Date) =>
  formatDate(local(value).date) + ", " + formatClock(value);
export const money = (value: number) => "₹" + value.toLocaleString("en-IN");
