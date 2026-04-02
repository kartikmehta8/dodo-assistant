import cors from "cors";
import express from "express";
import { z } from "zod";

import { getAppRuntime } from "../../app/runtime.js";
import { AppError } from "../../shared/errors.js";

const chatRequestSchema = z.object({
  actorType: z.enum(["end-user", "merchant"]),
  message: z.string().min(1),
  merchantId: z.string().optional(),
  customerId: z.string().optional(),
  threadId: z.string().optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["system", "user", "assistant"]),
        content: z.string(),
      }),
    )
    .optional(),
});

/**
 * Starts the HTTP API server.
 *
 * @returns Promise that resolves once the server is listening.
 */
async function startServer() {
  const runtime = getAppRuntime();
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", (_request, response) => {
    response.json({
      ok: true,
      service: "dodo-payments-ai-agent",
      mode: runtime.env.runtimeMode,
    });
  });

  app.get("/api/examples", (_request, response) => {
    response.json(runtime.services.examples);
  });

  app.post("/api/chat", async (request, response, next) => {
    try {
      const payload = chatRequestSchema.parse(request.body);
      const result = await runtime.services.revenueAgent.chat(payload);
      response.json(result);
    } catch (error) {
      next(error);
    }
  });

  app.use(
    (
      error: unknown,
      _request: express.Request,
      response: express.Response,
      _next: express.NextFunction,
    ) => {
      const appError =
        error instanceof AppError
          ? error
          : new AppError(error instanceof Error ? error.message : "Internal server error");

      runtime.logger.error({ err: error }, "request failed");
      response.status(appError.statusCode).json({
        error: appError.name,
        message: appError.message,
      });
    },
  );

  app.listen(runtime.env.APP_PORT, () => {
    runtime.logger.info(
      {
        port: runtime.env.APP_PORT,
        mode: runtime.env.runtimeMode,
      },
      "http server started",
    );
  });
}

void startServer();
