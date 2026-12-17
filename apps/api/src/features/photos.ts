import { env } from "cloudflare:workers";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { readMenu } from "../../../../packages/database/repository";
import { uploadPath } from "../../../../packages/shared";
import { imageType } from "./image";

function store() {
  if (!env.PHOTOS)
    throw new HTTPException(503, { message: "Photo uploads are not set up." });
  return env.PHOTOS;
}
export const photoRoutes = new Hono();
photoRoutes.get("/:id", async (c) => {
  const photo = await store().get(z.uuid().parse(c.req.param("id")));
  if (!photo) throw new HTTPException(404, { message: "Photo not found" });
  return new Response(photo.body, {
    headers: {
      "Content-Type":
        photo.httpMetadata?.contentType ?? "application/octet-stream",
      "Content-Length": String(photo.size),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
});
/** Clears uploads that were never attached to a dish, or were replaced. */
async function tidy(photos: R2Bucket) {
  const used = new Set((await readMenu()).map((dish) => dish.photo));
  const { objects } = await photos.list();
  const stale = objects.filter(
    (o) =>
      Date.now() - +o.uploaded > 86400000 && !used.has(uploadPath + o.key),
  );
  if (stale.length) await photos.delete(stale.map((o) => o.key));
}
export const staffPhotos = new Hono();
staffPhotos.post(
  "/",
  bodyLimit({
    maxSize: 400 * 1024,
    onError: () => {
      throw new HTTPException(413, {
        message: "Choose a photo smaller than 400 KB.",
      });
    },
  }),
  async (c) => {
    const photos = store();
    const data = await c.req.arrayBuffer();
    const contentType = imageType(new Uint8Array(data, 0, Math.min(12, data.byteLength)));
    if (!contentType)
      throw new HTTPException(400, {
        message: "Choose a JPEG, PNG or WebP photo.",
      });
    await tidy(photos);
    const id = crypto.randomUUID();
    await photos.put(id, data, { httpMetadata: { contentType } });
    return c.json(uploadPath + id, 201);
  },
);
