import { timingSafeEqual } from "node:crypto";
import { env } from "cloudflare:workers";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { visitor } from "./visitor";

/**
 * Vercel forwards /api here, so guests arrive from its addresses. Trust the
 * visitor address it reports only when the shared key proves the request came
 * through it. Guests can fake X-Forwarded-For, but not X-Vercel-Proxied-For.
 */
function address(c: Context) {
  const key = Buffer.from(c.req.header("x-proxy-key") ?? "");
  const expected = Buffer.from(env.PROXY_KEY ?? "");
  const proxied =
    expected.length > 0 &&
    key.length === expected.length &&
    timingSafeEqual(key, expected);
  return (
    (proxied && c.req.header("x-vercel-proxied-for")) ||
    c.req.header("cf-connecting-ip")
  );
}
const limiter = (c: Context, action: string) =>
  env.LIMITS.getByName(action + ":" + visitor(address(c)));
/** Allows `max` attempts a minute from each visitor. */
export async function limit(c: Context, action: string, max: number) {
  if (!(await limiter(c, action).take(max, 60000)))
    throw new HTTPException(429, { message: "Please try again in a minute." });
}
export const clearLimit = (c: Context, action: string) =>
  limiter(c, action).clear();
