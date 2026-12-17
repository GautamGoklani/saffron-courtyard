import { env } from "cloudflare:workers";
import { getSignedCookie, setSignedCookie, deleteCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import type { Context } from "hono";
import { clearLimit, limit } from "../../limits";
// Every copy of the API must sign with the same secret, so never invent one.
function secret() {
  if (!env.SESSION_SECRET) throw Error("Set SESSION_SECRET.");
  return env.SESSION_SECRET;
}
export async function login(c: Context, password: string) {
  await limit(c, "staff", 6);
  if (!env.ADMIN_PASSWORD || password !== env.ADMIN_PASSWORD)
    throw new HTTPException(401, { message: "Invalid password" });
  await setSignedCookie(c, "courtyard", String(Date.now() + 28800000), secret(), {
    httpOnly: true,
    sameSite: "Strict",
    path: "/api",
    secure: c.req.url.startsWith("https:"),
    maxAge: 28800,
  });
  await clearLimit(c, "staff");
}
export async function check(c: Context) {
  if (!(Number(await getSignedCookie(c, secret(), "courtyard")) > Date.now()))
    throw new HTTPException(401, { message: "Sign in to continue" });
}
export function logout(c: Context) {
  deleteCookie(c, "courtyard", { path: "/api" });
}
