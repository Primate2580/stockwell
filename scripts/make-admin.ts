/** Gives an existing account full platform access: npm run admin:grant -- you@example.com */
import "dotenv/config";
import pg from "pg";
import { forPg } from "../src/lib/db-url";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("Usage: npm run admin:grant -- you@example.com");
  const client = new pg.Client({ connectionString: forPg((process.env.DIRECT_URL ?? process.env.DATABASE_URL)!) });
  await client.connect();
  const result = await client.query(`UPDATE users SET "platformRole" = 'ADMIN' WHERE email = $1 AND "emailVerifiedAt" IS NOT NULL`, [email]);
  await client.end();
  console.log(result.rowCount ? `${email} is now a platform admin. Sign in and open /admin.` : "No verified account with that email. Sign up and verify it first.");
}
main().catch((error) => { console.error(error.message); process.exit(1); });
