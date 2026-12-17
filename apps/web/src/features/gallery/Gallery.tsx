import { useState } from "react";
import { ArrowLeft, ArrowRight, X, Expand } from "lucide-react";
const shots = [
  ["courtyard", "Under the arches"],
  ["feast", "A table for sharing"],
  ["kitchen", "At the tandoor"],
  ["paneer", "Achari paneer"],
  ["biryani", "Dum biryani"],
  ["lassi", "Rose lassi"],
  ["naan", "From the clay oven"],
  ["kulfi", "Saffron and pistachio"],
];
export function Gallery() {
  const [i, set] = useState(-1);
  function move(n: number) {
    set((i + n + shots.length) % shots.length);
  }
  return (
    <section>
      <small className="eyebrow">At Saffron Courtyard</small>
      <h1>Gallery</h1>
      <div className="mosaic">
        {shots.map(([file, title], index) => (
          <button key={file} onClick={() => set(index)}>
            <img src={"/" + file + ".webp"} alt={title} />
            <Expand size={19} />
          </button>
        ))}
      </div>
      {i >= 0 && (
        <dialog
          className="viewer"
          aria-label="Photo viewer"
          ref={(d) => {
            if (d && !d.open) d.showModal();
          }}
          onClick={(e) => {
            if (e.target !== e.currentTarget) return;
            const { left, right, top, bottom } =
              e.currentTarget.getBoundingClientRect();
            if (
              e.clientX < left ||
              e.clientX > right ||
              e.clientY < top ||
              e.clientY > bottom
            )
              e.currentTarget.close();
          }}
          onClose={() => set(-1)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") move(-1);
            if (e.key === "ArrowRight") move(1);
          }}
        >
          <button className="heart" aria-label="Close" onClick={() => set(-1)}>
            <X />
          </button>
          <img key={i} src={"/" + shots[i][0] + ".webp"} alt={shots[i][1]} />
          <div>
            <button aria-label="Previous" onClick={() => move(-1)}>
              <ArrowLeft />
            </button>
            <span aria-live="polite">
              {shots[i][1]} · {i + 1}/{shots.length}
            </span>
            <button aria-label="Next" onClick={() => move(1)}>
              <ArrowRight />
            </button>
          </div>
        </dialog>
      )}
    </section>
  );
}
