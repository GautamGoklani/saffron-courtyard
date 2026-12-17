import postgres from "postgres";
const open = (sql: postgres.Sql, hours: postgres.JSONValue) =>
  sql`update configuration set value = jsonb_set(value, '{hours}', ${sql.json(hours)}) where id = 1`;
export default async function setup() {
  const url =
    process.env.DATABASE_URL ||
    "postgres://saffron:localonly@127.0.0.1:5438/saffron";
  const sql = postgres(url, { max: 1 });
  const [row] = await sql`select value -> 'hours' as hours from configuration`;
  await open(sql, [{ name: "Open", open: "00:00", close: "23:59" }]);
  return async () => {
    await open(sql, row.hours);
    await sql.end();
  };
}
