import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "@/lib/env";
import { forPg } from "@/lib/db-url";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function create() {
  const adapter = new PrismaPg({
    connectionString: forPg(env().DATABASE_URL),
    // Neon scales to zero, so the first request after idle can be slow: allow time to wake.
    connectionTimeoutMillis: 15_000,
    max: 10,
  });
  // Every query to a remote database costs a network round trip, so a sale or a transfer that runs
  // a couple of dozen queries can take longer than Prisma's default 5 s transaction limit.
  return new PrismaClient({ adapter, transactionOptions: { maxWait: 10_000, timeout: 30_000 } });
}

export const db = globalForPrisma.prisma ?? create();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
