import "server-only";

import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@/generated/prisma/client";
import { getServerEnv } from "@/lib/env";

const globalForPrisma = globalThis as typeof globalThis & {
  portfolioPrisma?: PrismaClient;
};

function createPrismaClient(): PrismaClient {
  const { DATABASE_URL } = getServerEnv();
  const adapter = new PrismaNeon({ connectionString: DATABASE_URL });
  return new PrismaClient({ adapter });
}

/**
 * Lazy Node.js runtime client. The current Next app uses the Node runtime;
 * a future Worker entry point should create/cache clients using that runtime's
 * request and isolate lifecycle instead of assuming this Node singleton.
 */
export function getDb(): PrismaClient {
  return (globalForPrisma.portfolioPrisma ??= createPrismaClient());
}

export { createPrismaClient };
