import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";
// The dev script loads .env itself. Left on, the plugin would let that file
// override the shell, and copy its secrets into the build folder.
process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV = "false";
const local = [
  "ADMIN_PASSWORD",
  "SESSION_SECRET",
  "TURNSTILE_SECRET",
] as const;
export default defineConfig(({ command }) => ({
  plugins: [
    cloudflare({
      configPath: "../../wrangler.jsonc",
      // Local settings come from the environment and never reach a build.
      config:
        command === "serve"
          ? {
              assets: {
                not_found_handling: "single-page-application",
                run_worker_first: ["/api/*"],
              },
              r2_buckets: [
                { binding: "PHOTOS", bucket_name: "saffron-courtyard-photos" },
              ],
              vars: Object.fromEntries(
                local.flatMap((name) =>
                  process.env[name] ? [[name, process.env[name]]] : [],
                ),
              ),
            }
          : undefined,
    }),
  ],
  build: {
    rolldownOptions: {
      onLog(level, log, handler) {
        if (
          log.code === "MODULE_LEVEL_DIRECTIVE" &&
          log.message.includes("use client")
        )
          return;
        handler(level, log);
      },
    },
  },
}));
