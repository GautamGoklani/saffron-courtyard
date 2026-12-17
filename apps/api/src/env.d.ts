/** Bindings from wrangler.jsonc, and secrets set with `wrangler secret put`. */
declare namespace Cloudflare {
  interface Env {
    HYPERDRIVE: Hyperdrive;
    PHOTOS: R2Bucket;
    API: DurableObjectNamespace<import("./objects").Api>;
    FEEDS: DurableObjectNamespace<import("./objects").OrderFeed>;
    LIMITS: DurableObjectNamespace<import("./objects").Limiter>;
    ADMIN_PASSWORD?: string;
    SESSION_SECRET?: string;
    TURNSTILE_SECRET?: string;
  }
}
