import { ArrowUpRight, Clock3, Mail, MapPin, Phone } from "lucide-react";
import { Link } from "react-router-dom";
import { describeHours } from "../../../../../packages/shared";
import { maps, useInfo } from "../../services/info";
export function Contact() {
  const { hours } = useInfo();
  return (
    <section className="split">
      <div>
        <small className="eyebrow">Find us</small>
        <h1>Visit Jaipur</h1>
        <ul className="contactList">
          <li>
            <MapPin size={20} />
            <span>C-Scheme, Jaipur, Rajasthan (sample location)</span>
          </li>
          <li>
            <Clock3 size={20} />
            <span>
              {describeHours(hours)}
              <br />
              <Link className="inlineLink" to="/reserve">
                Check available sittings
              </Link>
            </span>
          </li>
          <li>
            <Phone size={20} />
            <span>+91 00000 00000 (sample number)</span>
          </li>
          <li>
            <Mail size={20} />
            <a
              className="inlineLink"
              href="mailto:hello@saffroncourtyard.example"
            >
              hello@saffroncourtyard.example
            </a>
          </li>
        </ul>
        <p>
          Planning a table for more than 8? Get in touch and our team will
          arrange it.
        </p>
        <a className="btn" href={maps} target="_blank" rel="noreferrer">
          Directions to C-Scheme <ArrowUpRight size={16} />
        </a>
      </div>
      <img src="/courtyard.webp" alt="Courtyard seating" />
    </section>
  );
}
