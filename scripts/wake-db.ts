/**
 * Wakes the database and waits until it accepts connections, retrying for up to ~2 minutes.
 * Neon suspends idle databases; the first connection after a pause can take several seconds.
 * Runs automatically before db:deploy, db:migrate, db:seed and db:reset-demo.
 */
import "dotenv/config";
import { Client } from "pg";
import { forPg } from "../src/lib/db-url";

const raw = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  if (!raw) {
    console.error("DATABASE_URL (and DIRECT_URL) are not set. Copy .env.example to .env and fill them in.");
    process.exit(1);
  }
  const host = new URL(raw).host;
  const attempts = 8;
  for (let i = 1; i <= attempts; i++) {
    const client = new Client({ connectionString: forPg(raw), connectionTimeoutMillis: 30_000 });
    try {
      await client.connect();
      await client.query("select 1");
      console.log(`Database is awake (${host}).`);
      await client.end();
      return;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.log(`Waiting for the database (${i}/${attempts}): ${msg}`);
      await client.end().catch(() => undefined);
      if (/password authentication failed|does not exist/i.test(msg)) {
        console.error("\nThe database answered but rejected the login. Check the user, password and database name in your .env.");
        process.exit(1);
      }
      await sleep(4000);
    }
  }
  console.error(
    "\nCould not reach the database. Check that DIRECT_URL in .env is the Neon DIRECT string (the host has no '-pooler'), that you are online, and that the Neon project is not paused or out of quota.",
  );
  process.exit(1);
}

main();
