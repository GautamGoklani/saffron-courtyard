import { app } from "./app";
export { Api, Limiter, OrderFeed } from "./objects";
/**
 * The free plan gives this function 10 ms of CPU, which database work would
 * exceed. It only serves photos and passes everything else to the Api object,
 * which has a larger allowance and keeps its database connection open.
 */
export default {
  fetch(request, env) {
    if (new URL(request.url).pathname.startsWith("/api/photos/"))
      return app.fetch(request);
    return env.API.getByName("main", { locationHint: "apac" }).fetch(request);
  },
} satisfies ExportedHandler<Cloudflare.Env>;
