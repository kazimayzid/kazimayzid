import "dotenv/config";
import { createPrismaClient } from "../src/server/db";

let client: ReturnType<typeof createPrismaClient> | undefined;

try {
  client = createPrismaClient();
  await client.$queryRaw`SELECT 1`;
  process.stdout.write("Database connection succeeded.\n");
} catch {
  process.stderr.write(
    "Database connection failed. Check that DATABASE_URL is configured and the development database is reachable; details are redacted.\n",
  );
  process.exitCode = 1;
} finally {
  try {
    await client?.$disconnect();
  } catch {
    if (process.exitCode === undefined) process.exitCode = 1;
    process.stderr.write("Database client cleanup failed; details are redacted.\n");
  }
}
