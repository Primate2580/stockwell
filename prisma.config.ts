import "dotenv/config";
import { defineConfig } from "prisma/config";
import { forPrisma } from "./src/lib/db-url";

// Migrations need a direct (non-pooled) connection: Neon's pooler (PgBouncer) does not
// support the advisory locks Prisma Migrate relies on. Falls back to DATABASE_URL locally.
// forPrisma() adds a longer connect timeout so a sleeping Neon database has time to wake.
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: { url: forPrisma((process.env.DIRECT_URL ?? process.env.DATABASE_URL)!) },
});
