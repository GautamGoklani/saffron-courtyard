# Saffron Courtyard

Local Jaipur restaurant portfolio application. All restaurant information is fictional. Use sample guest details.

## Setup

Use Node 24, pnpm 11 and Docker with Compose. Run these from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm local
```

The local command starts PostgreSQL using Docker Compose, applies the included migration and serves both apps on the same port. Start Docker Desktop first on Windows. Use Ctrl+C to stop the app, then run `docker compose stop` to stop PostgreSQL and keep its data. Run `pnpm local` again to restart.

Run `pnpm db:generate` only after schema changes. Keep the generated migrations and lockfile in version control. The migration seeds an empty configuration once. To use a different PostgreSQL instance copy .env.example to .env and edit DATABASE_URL. Use a dedicated development database. With an existing PostgreSQL server, run `pnpm db:migrate` followed by `pnpm dev` instead of `pnpm local`.

Open http://127.0.0.1:5173 and /admin. An ephemeral local admin password prints at startup unless ADMIN_PASSWORD is set. The preview dashboard uses temporary menu, booking and settings data. Keep the private reservation URL for guest cancellation. There is no outgoing email. The public menu shows seed data if the API is offline.

## Try pickup or delivery

Open /account and choose **Try as demo customer**, or start from a dish and choose the same option at checkout. A guest can also register with a name, a sample email and a unique password of at least 10 characters. The cart and the pickup or delivery choice survive reloads in the current tab. Orders are taken only during opening hours, which staff can edit under **Settings**. Both pickup and free Jaipur delivery are simulated. No money changes hands. Pickup requires a name and mobile number. Delivery requires a saved address with a Jaipur PIN code starting with 302. The order keeps a copy even if the address is edited or removed.

Each new demo customer starts with two addresses, three favorites on the seed menu, a past reservation, two completed orders and a delivery in preparation. Orders, addresses, profile details, saved dishes and reservations created while signed in are linked to that customer. Reservations made while signed out remain accessible through their private links, and join the account when the guest next signs in or registers in the same browser. Guests can change the date, time and party size or cancel until the sitting starts. Reordering adds available dishes to the cart for review at current prices. Customers can cancel until staff begin preparation.

1. Open a dish, choose a quantity, add it to the cart and place the order.
2. In a demo customer account, select **Open demo queue**. The current guest's orders appear alongside three example tickets. Start preparing a ticket, mark it ready and return to the account. Staff preview can update only the current demo customer's own tickets. Sample tickets reset on exit.
3. For the full queue, sign in at /admin with the staff password. Use **Orders** to filter by status or search for a guest, dish or order number. Use **Bookings** to add phone and walk-in guests. Use **Menu** to add, edit, hide or remove dishes and upload photos. Photos are resized in the browser and stored in Cloudflare R2, which is simulated on disk during development. The public menu and staff queue refresh every five seconds. The customer account uses a WebSocket with a polling fallback to display changes as they happen. Tracking reflects staff updates, including dispatch and delivery. There is no GPS integration. Checkout verifies prices and availability again on the server.

Customer sessions last up to seven days. Signing out of a demo account ends access to it. Orders and guest records remain in the local database. Staff preview never exposes registered customers' orders. Account recovery, email verification, online payments and courier integrations are outside this local demo.

## Development

- apps/web contains React feature folders, service calls and the shared layout.
- apps/api runs Hono on Cloudflare Workers. In development, Vite serves the site and runs the API in the same Workers runtime on a single loopback origin. Local photos, live updates and sign-in limits are kept in apps/web/.wrangler, so delete that folder along with the database to start over. Each feature owns its service. The shared database repository coordinates transactions across features.
- packages/shared holds Zod schemas, sample data and IST sitting calculations.
- packages/database owns the Drizzle schema and PostgreSQL client. Booking writes lock the configuration row before checking availability. This deliberately serializes writes for one small restaurant. Each sitting has independent seat capacity. The demo is designed for small datasets.
- Use pnpm check, pnpm test and pnpm build. For browser tests start the app with the seed menu, run pnpm exec playwright install chromium and pnpm e2e. Run these tests only on a fresh development database. They open the kitchen all day while running and restore the hours afterwards, so DATABASE_URL must point to the same database as the app. Set BASE_URL if the app is not on port 5173. They create test customers and pickup orders, create and cancel bookings and exercise the default seating capacity. Set ADMIN_PASSWORD in the environment of both the server and test commands to include the owner test. Leave Turnstile disabled during these tests.
- The Workers free plan allows 10 ms of CPU per request. Time spent waiting on the database does not count. Keep slow work out of the API: passwords are stretched in the browser (apps/web/src/services/password.ts), photos are resized there, and staff lists load every open item plus recent history only. Do not add server-side password hashing such as scrypt or bcrypt. Accounts registered before this change cannot sign in and need registering again with another email or a fresh database.
- The public Worker (apps/api/src/worker.ts) only serves photos and passes other API calls to the Api Durable Object, which runs the Hono app and keeps its PostgreSQL connection open between requests. Cloudflare's documentation lists 30 seconds of CPU per request for Durable Objects and gives no separate free plan figure. Never keep a client, socket or other live state in a module. Shared state belongs in the Durable Objects in apps/api/src/objects.ts: Api for the database connection, OrderFeed for live updates and Limiter for sign-in limits.

## Deploy

Live at https://saffron.gautamgoklani.com. Vercel serves the site and forwards /api to a Cloudflare Worker, so cookies stay on one domain. The Worker reaches a Neon PostgreSQL database in Singapore through Hyperdrive. vercel.json and wrangler.jsonc hold the configuration.

- **Site**: the Vercel project is connected to this GitHub repository. A push to main deploys the site. API calls from preview deployments reach the production database.
- **API**: Cloudflare Workers Builds is connected to the same repository. A push to main deploys the Worker with `npx wrangler deploy`. To deploy by hand, sign in with `pnpm exec wrangler login` and run `pnpm run deploy`.
- **Database**: run `pnpm db:migrate` with DATABASE_URL set to the direct Neon connection string before pushing a change that adds a migration. Neither deployment runs migrations.

ADMIN_PASSWORD, SESSION_SECRET and PROXY_KEY are plain text variables on the Worker. PROXY_KEY is also a Config variable in Vercel's production environment, with the same value. Anyone with access to those dashboards can read them. Never add them to wrangler.jsonc, because this repository is public. To change one, edit it in the Cloudflare dashboard. After changing PROXY_KEY in both places, redeploy the site too. The Worker uses it to trust the visitor address Vercel reports, so sign-in limits count each visitor separately.

Vercel does not forward WebSockets, so the live customer account polls for order changes every five seconds.

Dish photo uploads are off in production until R2 is enabled in the Cloudflare dashboard. Then run `pnpm exec wrangler r2 bucket create saffron-courtyard-photos`, move r2_buckets from apps/web/vite.config.ts to wrangler.jsonc and deploy the API.

To set this up on other accounts, create a Hyperdrive configuration with `--caching-disabled`, or guests could see old orders and free tables. Put its id and the site address in wrangler.jsonc, and the Worker address in vercel.json.

Before a public launch, set both Turnstile keys together: TURNSTILE_SECRET on the Worker, and VITE_TURNSTILE_KEY in Vercel. Set up database backups and decide how long to keep guest records. Replace the sample location, hours and contact information. After deploying, try demo sign-in and the staff dashboard, then check CPU time per request and look for "exceeded resource limits" errors in the Workers dashboard. Local measurements only approximate it. The Api object is created in Asia-Pacific, so host the database there too, or change locationHint in worker.ts before the first deployment.
