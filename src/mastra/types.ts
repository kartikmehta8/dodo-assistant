import type { Logger } from "pino";

import type { OfferEngineService } from "../application/services/offer-engine.service.js";
import type { IntentClassifierService } from "../application/services/intent-classifier.service.js";
import type { RevenueAnalyticsService } from "../application/services/revenue-analytics.service.js";
import type { DodoPaymentsGateway } from "../domain/ports/dodo-payments-gateway.js";

/**
 * Shared dependency contract for Mastra tools and workflows.
 */
export interface MastraDependencies {
  logger: Logger;
  gateway: DodoPaymentsGateway;
  classifier: IntentClassifierService;
  offerEngine: OfferEngineService;
  analytics: RevenueAnalyticsService;
}
