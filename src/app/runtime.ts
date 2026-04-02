import type { Logger } from "pino";

import { DeterministicResponseService } from "../application/services/deterministic-response.service.js";
import { exampleConversations } from "../application/services/example-conversations.js";
import { IntentClassifierService } from "../application/services/intent-classifier.service.js";
import { OfferEngineService } from "../application/services/offer-engine.service.js";
import { RevenueAgentService } from "../application/services/revenue-agent.service.js";
import { RevenueAnalyticsService } from "../application/services/revenue-analytics.service.js";
import { loadEnv } from "../infrastructure/config/env.js";
import { DodoMerchantResolver } from "../infrastructure/dodo/dodo-merchant-resolver.js";
import { RealDodoPaymentsGateway } from "../infrastructure/dodo/real-dodo-payments-gateway.js";
import { createLogger } from "../infrastructure/logging/logger.js";
import { createMastraRuntime } from "../mastra/index.js";

let runtimeSingleton: AppRuntime | undefined;

/**
 * Application runtime contract.
 */
export interface AppRuntime {
  env: ReturnType<typeof loadEnv>;
  logger: Logger;
  services: {
    revenueAgent: RevenueAgentService;
    examples: typeof exampleConversations;
    merchantResolver: DodoMerchantResolver;
  };
}

/**
 * Creates the application runtime and all dependencies.
 *
 * @returns Singleton runtime.
 */
export function getAppRuntime(): AppRuntime {
  if (runtimeSingleton) {
    return runtimeSingleton;
  }

  (globalThis as { ___MASTRA_TELEMETRY___?: boolean }).___MASTRA_TELEMETRY___ ??= true;

  const env = loadEnv();
  const logger = createLogger(env);
  const gateway = new RealDodoPaymentsGateway(env);
  const merchantResolver = new DodoMerchantResolver(env);
  const classifier = new IntentClassifierService();
  const offerEngine = new OfferEngineService();
  const analytics = new RevenueAnalyticsService();
  const deterministicResponder = new DeterministicResponseService();
  const mastraRuntime = createMastraRuntime(env, {
    logger,
    gateway,
    classifier,
    offerEngine,
    analytics,
  });

  runtimeSingleton = {
    env,
    logger,
    services: {
      revenueAgent: new RevenueAgentService(
        env,
        logger,
        gateway,
        classifier,
        offerEngine,
        analytics,
        deterministicResponder,
        merchantResolver,
        mastraRuntime.agent,
      ),
      examples: exampleConversations,
      merchantResolver,
    },
  };

  return runtimeSingleton;
}
