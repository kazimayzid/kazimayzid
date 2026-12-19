import { z } from "zod";

const postgresUrl = z.string().url().refine(
  (value) => value.startsWith("postgresql://") || value.startsWith("postgres://"),
  "Must be a PostgreSQL connection URL",
);

export const serverEnvSchema = z.object({
  DATABASE_URL: postgresUrl.refine(
    (value) => new URL(value).hostname.includes("-pooler"),
    "Must be a Neon pooled connection URL",
  ),
  DIRECT_URL: postgresUrl.optional(),
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_CHAT_ID: z.string().optional(),
});

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type PublicEnv = z.infer<typeof publicEnvSchema>;

export function parseServerEnv(source: NodeJS.ProcessEnv | Record<string, string | undefined>) {
  const exposedDatabaseNames = Object.keys(source).filter(
    (name) => name.startsWith("NEXT_PUBLIC_") && /DATABASE|DIRECT_URL/i.test(name),
  );
  if (exposedDatabaseNames.length > 0) {
    throw new Error("Database connection variables must not use the NEXT_PUBLIC_ prefix.");
  }

  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error("Database environment configuration is invalid. Check DATABASE_URL and DIRECT_URL.");
  }
  return result.data;
}

export function getServerEnv(): ServerEnv {
  return parseServerEnv(process.env);
}

export function getPublicEnv(): PublicEnv {
  return parsePublicEnv(process.env);
}

export function parsePublicEnv(source: NodeJS.ProcessEnv | Record<string, string | undefined>): PublicEnv {
  const result = publicEnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error("Public environment configuration is invalid.");
  }
  return result.data;
}
