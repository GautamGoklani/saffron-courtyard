import { spawn, execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { createConnection } from "node:net";
import postgres from "postgres";

const port = Number(process.env.PORT || 5173);
const host = "127.0.0.1";
const url = "http://" + host + ":" + port;
const reachable = (port) => new Promise(resolve => {
  const s = createConnection({host, port});
  s.once("connect", () => { s.destroy(); resolve(true); });
  s.once("error", () => resolve(false));
});

if (!(await reachable(5438))) {
  const pg = spawn(".cache/tools/node_modules/@embedded-postgres/windows-x64/native/bin/postgres.exe",
    ["-D", ".local/pgdata", "-p", "5438", "-h", host],
    {windowsHide:true, detached:true, stdio:"ignore"});
  pg.unref();
}
if (!(await reachable(port))) {
  // PostgreSQL accepts TCP connections before it finishes crash recovery.
  const db = postgres(process.env.DATABASE_URL || "postgres://saffron:localonly@127.0.0.1:5438/saffron", { max: 1, connect_timeout: 3 });
  try {
    const deadline = Date.now() + 120000;
    for (;;) {
      try {
        await db`select 1`;
        break;
      } catch (error) {
        if (!["57P03", "ECONNREFUSED", "ECONNRESET", "CONNECT_TIMEOUT"].includes(error.code) || Date.now() >= deadline) throw error;
        await delay(500);
      }
    }
  } finally {
    await db.end();
  }
  execFileSync(process.execPath, ["--import","tsx","packages/database/migrate.ts"],{stdio:"inherit"});
  const web=spawn(process.execPath, ["--import","tsx","apps/api/dev.ts"],{stdio:"inherit"});
  web.on("exit", code=>process.exitCode=code ?? 1);
} else {
  const menu=await fetch(url+"/api/menu");
  if (!menu.ok || !Array.isArray(await menu.json())) throw Error("Check port "+port+" and PostgreSQL.");
  console.log("Saffron Courtyard is running at "+url);
}
