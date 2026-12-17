import { DatePicker, Select, parties } from "../../Controls";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Utensils,
  MapPin,
  Clock3,
  UsersRound,
} from "lucide-react";
import { Cards } from "../menu/Menu";
import { useMenu } from "../menu/menu.service";
import { day, formatTime } from "../../../../../packages/shared";
import { useQuery } from "@tanstack/react-query";
import { service } from "../reservations/reservations.service";

const scenes = [
  ["feast", "Butter Chicken"],
  ["paneer", "Achari Paneer Tikka"],
  ["biryani", "Gosht Dum Biryani"],
  ["courtyard", "The courtyard"],
];
function QuickBook() {
  const [date, pick] = useState(day(1)),
    [guests, count] = useState(2),
    [time, choose] = useState("");
  const slots = useQuery({
    queryKey: ["slots", date],
    queryFn: () => service.availability(date),
    enabled: !!date,
    retry: 1,
  });
  const available = slots.data?.filter((s) => s.left >= guests);
  const selected = available?.some((t) => t.time === time) ? time : "";
  return (
    <div className="booking" aria-label="Quick reservation" role="group">
      <label>
        <CalendarDays />
        <span>
          Date
          <DatePicker
            min={day()}
            max={day(60)}
            value={date}
            onChange={(v) => {
              pick(v);
              choose("");
            }}
          />
        </span>
      </label>
      <label>
        <UsersRound />
        <span>
          Party size
          <Select
            label="Party size"
            items={parties}
            value={String(guests)}
            onChange={(v) => {
              count(+v);
              choose("");
            }}
          />
        </span>
      </label>
      <label>
        <Clock3 />
        <span>
          Time
          <Select
            label="Time"
            items={[
              [
                "",
                slots.isFetching
                  ? "Checking…"
                  : available?.length === 0
                    ? "No times"
                    : "Any time",
              ],
              ...(available ?? []).map((t): [string, string] => [
                t.time,
                formatTime(t.time),
              ]),
            ]}
            value={selected}
            onChange={choose}
          />
        </span>
      </label>
      <Link
        className="btn"
        to={
          "/reserve?" +
          new URLSearchParams({ date, guests: String(guests), time: selected })
        }
      >
        Find a table <ArrowRight size={18} />
      </Link>
    </div>
  );
}
export function Home() {
  const [i, set] = useState(0);
  const { items } = useMenu();
  return (
    <>
      <section
        className="stage"
        aria-label="Courtyard highlights"
        aria-roledescription="carousel"
      >
        <div key={i} className={"backdrop scene" + i}>
          <img
            src={"/" + scenes[i][0] + ".webp"}
            alt={scenes[i][1]}
            fetchPriority="high"
          />
        </div>
        <div className="intro">
          <small>
            <MapPin size={15} /> Jaipur, Rajasthan
          </small>
          <h1>
            A taste of
            <br />
            <em>royal India.</em>
          </h1>
          <p>
            North Indian classics, slow-cooked over fire and served beneath the
            arches of our Jaipur courtyard.
          </p>
          <div className="row">
            <Link className="btn" to="/menu">
              <Utensils size={17} />
              Explore menu
            </Link>
            <Link className="btn ghost" to="/about">
              Our story <ArrowRight size={17} />
            </Link>
          </div>
        </div>
        <div className="slides">
          <button aria-label="Previous photo" onClick={() => set((i + 3) % 4)}>
            <ArrowLeft size={18} />
          </button>
          <button aria-label="Next photo" onClick={() => set((i + 1) % 4)}>
            <ArrowRight size={18} />
          </button>
          <span>0{i + 1}</span>
          <div className="track">
            <i style={{ width: (i + 1) * 25 + "%" }} />
          </div>
          <span>04</span>
          <em aria-live="polite" key={i}>
            {scenes[i][1]}
          </em>
        </div>
      </section>
      <QuickBook />
      <section className="selection">
        <div className="sectionTitle">
          <div>
            <small className="eyebrow">Chef’s selection</small>
            <h2>
              Courtyard <em>favourites</em>
            </h2>
          </div>
          <Link className="under" to="/menu">
            View full menu <ArrowRight size={17} />
          </Link>
        </div>
        <Cards items={items.slice(0, 3)} />
      </section>
      <section className="split story">
        <img
          loading="lazy"
          src="/courtyard.webp"
          alt="The sunlit dining courtyard"
        />
        <div>
          <small className="eyebrow">Inside the courtyard</small>
          <h2>
            Under the <em>pink arches</em>
          </h2>
          <p>
            Come for lunch beneath the neem tree or settle in as the brass
            lanterns come to life. Our kitchen serves warm naan straight from
            the tandoor, one basket at a time.
          </p>
          <Link className="btn" to="/gallery">
            See the gallery <ArrowRight size={17} />
          </Link>
        </div>
      </section>
      <section className="faq">
        <small className="eyebrow">Before your visit</small>
        <h2>Guest questions</h2>
        {[
          [
            "When can I book?",
            "Choose a sitting up to 60 days ahead, for one to eight guests. For a larger group, contact us. All times are in Jaipur local time.",
          ],
          [
            "Can I request courtyard seating?",
            "Add your seating preference to Special requests. Seating depends on availability.",
          ],
          [
            "Do you have vegetarian options?",
            "Use the Vegetarian only filter on our menu. For allergies, confirm ingredients with the kitchen before ordering.",
          ],
          [
            "How do I change or cancel?",
            "Save the private link on your confirmation page. Reopen it to change the date, time or party size, or to cancel.",
          ],
        ].map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
    </>
  );
}
