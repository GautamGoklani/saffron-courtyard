import { connect } from "./repository";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { menu, configuration } from "./schema";
import { defaults, dishes } from "../shared";
const client = connect(
  process.env.DATABASE_URL ||
    "postgres://saffron:localonly@127.0.0.1:5438/saffron",
);
const db = drizzle(client);
try {
  await migrate(db, { migrationsFolder: "packages/database/migrations" });
  await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(configuration)
      .values({ id: 1, value: defaults })
      .onConflictDoNothing()
      .returning();
    const [current] = await tx.select().from(configuration);
    if (!current.value.hours) {
      // Earlier versions seated guests at 3 pm, past the 4 pm lunch close.
      const { times } = current.value;
      const untouched = times.join() === "12:00,13:30,15:00,18:00,19:30,21:00";
      const hours = defaults.hours.slice();
      if (!untouched && times.some((t) => !hours.some((p) => t >= p.open && t < p.close)))
        hours.splice(0, 2, { name: "Open", open: "00:00", close: "23:59" });
      await tx
        .update(configuration)
        .set({
          value: {
            ...defaults,
            ...current.value,
            hours,
            times: untouched ? defaults.times : times,
          },
        })
        .where(eq(configuration.id, 1));
    }
    if (inserted.length)
      await tx
        .insert(menu)
        .values(
          dishes.map((value, position) => ({ id: value.id, value, position })),
        );
  });
} finally {
  await client.end();
}
