import type { ActorType } from "./entities/commerce.js";

/**
 * Canonical conversation intents supported by the revenue agent.
 */
export type IntentType =
  | "payment_link"
  | "show_plans"
  | "subscription_change"
  | "discount_request"
  | "customer_profile"
  | "revenue_analysis"
  | "failed_payments"
  | "recover_abandoned"
  | "suggest_upsells"
  | "payment_history"
  | "general_support";

/**
 * Structured interpretation of a natural-language message.
 */
export interface IntentClassification {
  actorType: ActorType;
  primaryIntent: IntentType;
  confidence: number;
  reasoning: string;
  entities: {
    planName?: string;
    billingCycle?: "monthly" | "yearly";
    discountRequested?: boolean;
    timeRangeDays?: number;
  };
}
