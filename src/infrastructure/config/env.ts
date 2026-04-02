import { config } from "dotenv";
import { z } from "zod";

config({ quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  APP_RUNTIME_MODE: z.enum(["auto", "ai", "demo"]).default("auto"),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-4.1-mini"),
  DODO_PAYMENTS_API_KEY: z.string().optional(),
  DODO_ENVIRONMENT: z.enum(["test_mode", "live_mode"]).default("test_mode"),
});

/**
 * Application environment contract.
 */
export type AppEnv = z.infer<typeof envSchema> & {
  runtimeMode: "ai" | "demo";
};

/**
 * Loads and resolves the final environment object.
 *
 * @returns Parsed application environment.
 */
export function loadEnv(): AppEnv {
  const parsed = envSchema.parse(process.env);
  const runtimeMode =
    parsed.APP_RUNTIME_MODE === "auto"
      ? parsed.OPENAI_API_KEY
        ? "ai"
        : "demo"
      : parsed.APP_RUNTIME_MODE;

  return {
    ...parsed,
    runtimeMode,
  };
}
