import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma 7.10+ uses prisma7.config.ts. Keep generate/validate usable without
// credentials; migration commands fail on an empty URL instead of guessing.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL_UNPOOLED ?? "",
  },
});
