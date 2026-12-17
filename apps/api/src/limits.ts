import { env } from "cloudflare:workers";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { visitor } from "./visitor";

const limiter = (c: Context, action: string) =>
  env.LIMITS.getByName(
    action + ":" + visitor(c.req.header("cf-connecting-ip")),
  );
/** Allows `max` attempts a minute from each visitor. */
export async function limit(c: Context, action: string, max: number) {
  if (!(await limiter(c, action).take(max, 60000)))
    throw new HTTPException(429, { message: "Please try again in a minute." });
}
export const clearLimit = (c: Context, action: string) =>
  limiter(c, action).clear();
