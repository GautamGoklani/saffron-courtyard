import { Link } from "react-router-dom";
export function About() {
  return (
    <section className="split">
      <img src="/kitchen.webp" alt="Shaping fresh naan at the tandoor" />
      <div>
        <small className="eyebrow">Our story</small>
        <h1>At our table</h1>
        <p>
          In Jaipur, the courtyard is where a home comes together. Ours is a
          place for passing bowls of dal, tearing warm bread and staying for one
          more cup of chai.
        </p>
        <p>
          Our kitchen starts before sunrise. We grind spices in small batches,
          simmer lentils overnight and finish each naan against the hot clay
          walls of the tandoor.
        </p>
        <Link className="btn" to="/reserve">
          Join us for dinner
        </Link>
      </div>
    </section>
  );
}
