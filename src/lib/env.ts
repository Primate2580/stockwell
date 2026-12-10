import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().url(),
  /** Direct (non-pooled) connection, used only by migrations and the seed. Optional locally. */
  DIRECT_URL: z.string().url().optional(),
  APP_URL: z.string().url().default("http://localhost:3000"),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters"),
  PAYMENT_PROVIDER: z.enum(["simulated"]).default("simulated"),
  EMAIL_PROVIDER: z.enum(["simulated"]).default("simulated"),
  STORAGE_PROVIDER: z.enum(["local"]).default("local"),
  UPLOAD_DIR: z.string().default("./storage/uploads"),
});

let cached: z.infer<typeof schema> | undefined;

/** Server-only. Validated lazily so importing this file never leaks values to the browser. */
export function env() {
  if (typeof window !== "undefined") throw new Error("env() must not be called in the browser");
  cached ??= schema.parse(process.env);
  return cached;
}
