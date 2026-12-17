import { resolve } from "node:path";
import { createServer } from "vite";
// Serves the site and runs the API in Cloudflare's runtime, on one port.
// Photos, live updates and limits are kept in apps/web/.wrangler.
const { env } = process;
if (!env.ADMIN_PASSWORD) {
  env.ADMIN_PASSWORD = crypto.randomUUID().slice(0, 12);
  console.log("Local admin password:", env.ADMIN_PASSWORD);
}
env.SESSION_SECRET ||= crypto.randomUUID() + crypto.randomUUID();
env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE =
  env.DATABASE_URL || "postgres://saffron:localonly@127.0.0.1:5438/saffron";
const port = Number(env.PORT || 5173);
const web = await createServer({
  root: "apps/web",
  envDir: process.cwd(),
  server: {
    host: "127.0.0.1",
    port,
    strictPort: true,
    fs: {
      allow: ["apps/web", "packages/shared", "node_modules"].map((path) =>
        resolve(path),
      ),
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.local/**", "**/.cache/**", "**/.wrangler/**"],
    },
  },
});
await web.listen();
console.log("http://127.0.0.1:" + port);
