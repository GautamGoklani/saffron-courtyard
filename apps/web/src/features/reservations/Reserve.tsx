import { useAccount } from "../orders/customer";
import { Link } from "react-router-dom";
import { DatePicker, Select, parties, Confirm } from "../../Controls";
import { downloadCalendar } from "./calendar.service";
import { CalendarPlus, CalendarX2, Copy, Pencil } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  day,
  formatDate,
  formatTime,
  reservation,
  startsAt,
  type Booking,
} from "../../../../../packages/shared";
import { ApiError } from "../../services/http";
import { useInfo } from "../../services/info";
import { Empty, useTitle } from "../../Empty";
import { rememberBooking } from "../orders/guest";
import { service } from "./reservations.service";
const siteKey = import.meta.env.VITE_TURNSTILE_KEY;
function Challenge() {
  useEffect(() => {
    if (!siteKey) return;
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    document.head.append(script);
    return () => script.remove();
  }, []);
  return siteKey ? (
    <div className="cf-turnstile" data-sitekey={siteKey} />
  ) : null;
}
function Sittings({
  query,
  date,
  guests,
  time,
  select,
}: {
  query: UseQueryResult<{ time: string; left: number }[]>;
  date: string;
  guests: number;
  time: string;
  select: (time: string) => void;
}) {
  const { closed } = useInfo();
  const { data, isPending, isError, refetch } = query;
  return (
    <fieldset>
      <legend>Choose a sitting</legend>
      {isPending ? (
        <p className="slotNote">Checking times…</p>
      ) : isError ? (
        <button type="button" onClick={() => refetch()}>
          Retry availability
        </button>
      ) : !data.length ? (
        <p className="slotNote">
          {closed.includes(date)
            ? "We’re closed on this date. Please choose another day."
            : "No more sittings on this date. Please choose another day."}
        </p>
      ) : (
        <div className="row">
          {data.map((t) => (
            <button
              type="button"
              key={t.time}
              aria-pressed={time === t.time}
              className={time === t.time ? "" : "outline"}
              disabled={t.left < guests}
              onClick={() => select(t.time)}
            >
              {formatTime(t.time)}
              {t.left < guests ? " · Full" : ""}
            </button>
          ))}
        </div>
      )}
    </fieldset>
  );
}
export function Reserve() {
  const { data: user } = useAccount();
  const params = new URLSearchParams(location.search);
  const start = params.get("date") || "";
  const party = Number(params.get("guests"));
  const [date, pick] = useState(
      /^\d{4}-\d{2}-\d{2}$/.test(start) && start >= day() && start <= day(60)
        ? start
        : day(1),
    ),
    [guests, count] = useState(
      Number.isInteger(party) && party >= 1 && party <= 8 ? party : 2,
    ),
    [time, select] = useState(params.get("time") || "");
  const slots = useQuery({
    queryKey: ["slots", date],
    queryFn: () => service.availability(date),
    retry: 1,
  });
  const {
    register,
    setValue,
    getValues,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<{ name: string; email: string; notes: string }>();
  useEffect(() => {
    if (user) {
      if (!getValues("name")) setValue("name", user.name);
      if (!getValues("email")) setValue("email", user.email);
    }
  }, [user?.id, getValues, setValue]);
  const ready = slots.data?.some((t) => t.time === time && t.left >= guests);
  const go = useNavigate();
  const cache = useQueryClient();
  return (
    <section className="split reserve">
      <div>
        <small className="eyebrow">Your visit</small>
        <h1>Reserve a table</h1>
        <p>
          All times are in Jaipur local time. This is a portfolio demo. Please
          use fictional details.
        </p>
        <img alt="Shaded courtyard" src="/courtyard.webp" />
      </div>
      <form
        onSubmit={handleSubmit(async (values) => {
          const input = reservation.safeParse({
            ...values,
            date,
            guests,
            time,
          });
          if (!input.success)
            return void toast.error(input.error.issues[0].message);
          try {
            const token = document.querySelector<HTMLInputElement>(
              "[name=cf-turnstile-response]",
            )?.value;
            const b = await service.book({ ...input.data, token });
            cache.invalidateQueries({ queryKey: ["slots"] });
            if (!user) rememberBooking(b.id);
            cache.invalidateQueries({ queryKey: ["myVisits"] });
            go("/manage/" + b.id);
          } catch (e) {
            toast.error((e as Error).message);
            select("");
            slots.refetch();
            (window as any).turnstile?.reset();
          }
        })}
      >
        <div className="row visit">
          <label>
            Date
            <DatePicker
              min={day()}
              max={day(60)}
              value={date}
              onChange={(v) => {
                pick(v);
                select("");
              }}
            />
          </label>
          <label>
            Guests
            <Select
              label="Guests"
              items={parties}
              value={String(guests)}
              onChange={(v) => {
                count(+v);
                select("");
              }}
            />
          </label>
        </div>
        <small>
          More than 8 guests?{" "}
          <Link className="inlineLink" to="/contact">
            Contact us
          </Link>{" "}
          and we’ll arrange your table.
        </small>
        <Sittings
          query={slots}
          date={date}
          guests={guests}
          time={time}
          select={select}
        />
        <label>
          Name
          <input required minLength={2} maxLength={80} {...register("name")} />
        </label>
        <label>
          Email
          <input required type="email" {...register("email")} />
        </label>
        <label>
          Special requests
          <textarea maxLength={300} {...register("notes")} />
        </label>
        <Challenge />
        <button disabled={isSubmitting || !ready}>
          {isSubmitting ? "Booking…" : "Confirm reservation"}
        </button>
        {!ready && !!slots.data?.length && (
          <small role="status">Choose a sitting above to continue.</small>
        )}
      </form>
    </section>
  );
}
function EditBooking({
  booking,
  close,
  saved,
}: {
  booking: Booking;
  close: () => void;
  saved: () => void;
}) {
  const [date, pick] = useState(booking.date);
  const [guests, count] = useState(booking.guests);
  const [time, select] = useState(booking.time);
  const [busy, wait] = useState(false);
  const sizes: typeof parties =
    booking.guests > 8
      ? [...parties, [String(booking.guests), booking.guests + " guests"]]
      : parties;
  const slots = useQuery({
    queryKey: ["slots", date, booking.id],
    queryFn: () => service.availability(date, booking.id),
    retry: 1,
  });
  const ready = slots.data?.some((t) => t.time === time && t.left >= guests);
  const same =
    date === booking.date && time === booking.time && guests === booking.guests;
  return (
    <form
      className="editBooking"
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        try {
          await service.change(booking.id, { date, time, guests });
          toast.success("Reservation updated");
          saved();
        } catch (e) {
          toast.error((e as Error).message);
          slots.refetch();
          wait(false);
        }
      }}
    >
      <div className="row visit">
        <label>
          Date
          <DatePicker min={day()} max={day(60)} value={date} onChange={pick} />
        </label>
        <label>
          Guests
          <Select
            label="Guests"
            items={sizes}
            value={String(guests)}
            onChange={(v) => count(+v)}
          />
        </label>
      </div>
      <Sittings
        query={slots}
        date={date}
        guests={guests}
        time={time}
        select={select}
      />
      <div className="row">
        <button disabled={busy || !ready || same}>
          {busy ? "Saving…" : "Save changes"}
        </button>
        <button type="button" className="outline" onClick={close}>
          Keep as it is
        </button>
      </div>
      {!ready && slots.data && (
        <small role="status">Choose an available time to continue.</small>
      )}
    </form>
  );
}
export function Manage() {
  const id = useParams().id!;
  const cache = useQueryClient();
  const { data: user } = useAccount();
  const [editing, edit] = useState(false);
  useTitle("Your reservation");
  const {
    data: b,
    error,
    refetch,
  } = useQuery({
    queryKey: ["booking", id],
    queryFn: () => service.find(id),
    retry: false,
  });
  if (error && !b) {
    const offline = error instanceof ApiError && ![400, 404].includes(error.status);
    return (
      <section>
        <Empty
          icon={CalendarX2}
          title={
            offline ? "Unable to load this booking" : "Reservation not found"
          }
          action={
            <>
              {offline && (
                <button onClick={() => refetch()}>Try again</button>
              )}
              <Link className={offline ? "btn outline" : "btn"} to="/reserve">
                Reserve a table
              </Link>
              <Link className="btn outline" to="/account?tab=Reservations">
                My reservations
              </Link>
            </>
          }
        >
          {offline
            ? error.message
            : "Check that you copied the whole private link. If you were signed in when you booked, you’ll also find it in your account."}
        </Empty>
      </section>
    );
  }
  if (!b) return <section>Loading reservation…</section>;
  const open = b.status === "Confirmed" && startsAt(b) > Date.now();
  const refresh = () => {
    cache.invalidateQueries({ queryKey: ["slots"] });
    cache.invalidateQueries({ queryKey: ["myVisits"] });
    return refetch();
  };
  return (
    <section className="confirmation">
      <small className="eyebrow">Reservation · {b.status}</small>
      <h1>
        {b.name}, table for {b.guests}
      </h1>
      <p className="when">
        {formatDate(b.date)} at {formatTime(b.time)}, Jaipur time
      </p>
      {editing && open ? (
        <EditBooking
          booking={b}
          close={() => edit(false)}
          saved={async () => {
            await refresh();
            edit(false);
          }}
        />
      ) : (
        <>
          <p>
            {open
              ? "Keep this private link to change or cancel your demo booking. No email is sent."
              : b.status === "Confirmed"
                ? "This sitting has started, so it can no longer be changed online."
                : "This reservation is closed."}
          </p>
          <div className="row">
            {open && (
              <>
                <button onClick={() => downloadCalendar(b)}>
                  <CalendarPlus size={16} /> Add to calendar
                </button>
                <button className="outline" onClick={() => edit(true)}>
                  <Pencil size={16} /> Change booking
                </button>
                <button
                  className="outline"
                  onClick={() =>
                    navigator.clipboard
                      .writeText(location.href)
                      .then(() => toast.success("Link copied"))
                      .catch(() =>
                        toast.error("Copy the address from your browser"),
                      )
                  }
                >
                  <Copy size={16} /> Copy link
                </button>
                <Confirm
                  question="Cancel this reservation?"
                  onConfirm={async () => {
                    try {
                      await service.cancel(id);
                      refresh();
                    } catch (e) {
                      toast.error((e as Error).message);
                    }
                  }}
                >
                  Cancel reservation
                </Confirm>
              </>
            )}
            {!open && (
              <Link className="btn" to="/reserve">
                Book another table
              </Link>
            )}
          </div>
          <Link className="under" to="/account?tab=Reservations">
            {user ? "My reservations" : "Sign in to keep this in your account"}
          </Link>
        </>
      )}
    </section>
  );
}
