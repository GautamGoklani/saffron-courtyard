/** Bindings from wrangler.jsonc, and variables set on the Worker. */
declare namespace Cloudflare {
  interface Env {
    HYPERDRIVE: Hyperdrive;
    /** Missing until R2 is enabled on the Cloudflare account. */
    PHOTOS?: R2Bucket;
    API: DurableObjectNamespace<import("./objects").Api>;
    FEEDS: DurableObjectNamespace<import("./objects").OrderFeed>;
    LIMITS: DurableObjectNamespace<import("./objects").Limiter>;
    ADMIN_PASSWORD?: string;
    SESSION_SECRET?: string;
    TURNSTILE_SECRET?: string;
    WEB_ORIGIN?: string;
    PROXY_KEY?: string;
  }
}
