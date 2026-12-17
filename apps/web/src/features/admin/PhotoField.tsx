import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { upload } from "../../services/http";
import { photo } from "../menu/Menu";
import { photos, uploadPath, type Dish } from "../../../../../packages/shared";
/** Shrinks to menu size, which also drops location data from phone photos. */
async function shrink(file: File) {
  const image = await createImageBitmap(file).catch(() => {
    throw Error("Choose a JPEG, PNG or WebP photo.");
  });
  const scale = Math.min(1, 1000 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error("Try another photo."))),
      "image/jpeg",
      0.78,
    ),
  );
}
export function PhotoField({
  dish,
  preview,
}: {
  dish: Dish;
  preview: boolean;
}) {
  const [value, set] = useState(dish.photo);
  const [busy, wait] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Keep offering an upload after another photo is selected.
  const [own, keep] = useState(
    dish.photo.startsWith(uploadPath) ? dish.photo : "",
  );
  const shown = photo({ ...dish, photo: value });
  return (
    <fieldset className="photoField">
      <legend>Photo</legend>
      <input type="hidden" name="photo" value={value} />
      <div className="photoGrid">
        {[...(own ? [[own, "Uploaded photo"]] : []), ...photos].map(
          ([file, label]) => {
            const src = photo({ ...dish, photo: file });
            return (
              <button
                type="button"
                key={file}
                aria-label={label}
                title={label}
                aria-pressed={src === shown}
                onClick={() => set(file)}
              >
                <img src={src} alt="" />
              </button>
            );
          },
        )}
      </div>
      <input
        ref={input}
        type="file"
        hidden
        aria-label="Upload a photo"
        accept="image/jpeg,image/png,image/webp"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          wait(true);
          try {
            const path = await upload<string>(
              "admin/photos",
              await shrink(file),
            );
            keep(path);
            set(path);
          } catch (e) {
            toast.error((e as Error).message);
          } finally {
            wait(false);
          }
        }}
      />
      <button
        type="button"
        className="outline"
        disabled={preview || busy}
        onClick={() => input.current?.click()}
      >
        <Upload size={16} /> {busy ? "Uploading…" : "Upload a photo"}
      </button>
      {preview && <small>Sign in as staff to upload photos.</small>}
    </fieldset>
  );
}
