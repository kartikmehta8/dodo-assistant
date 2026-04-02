import pino from "pino";

import type { AppEnv } from "../config/env.js";

/**
 * Creates the shared structured logger.
 *
 * @param env Application environment.
 * @returns Configured Pino logger.
 */
export function createLogger(env: AppEnv) {
  return pino({
    name: "dodo-payments-ai-agent",
    level: env.LOG_LEVEL,
    transport:
      env.NODE_ENV === "development"
        ? {
            target: "pino-pretty",
            options: {
              colorize: true,
              translateTime: "SYS:standard",
              ignore: "pid,hostname",
            },
          }
        : undefined,
  });
}
