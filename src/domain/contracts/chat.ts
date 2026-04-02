import type { ActorType, DiscountOffer, PaymentLink, Plan, SubscriptionChangeResult, UpsellOpportunity } from "../entities/commerce.js";
import type { RevenueTrendSummary, FailedPaymentSummary } from "../entities/analytics.js";
import type { IntentClassification } from "../intents.js";

/**
 * Represents a conversation message.
 */
export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/**
 * Represents a tool or workflow event emitted during a chat request.
 */
export interface ExecutionEvent {
  type: "tool" | "workflow";
  name: string;
  status: "started" | "completed" | "skipped" | "failed";
  summary: string;
}

/**
 * Represents the normalized chat request accepted by the app.
 */
export interface ChatRequest {
  actorType: ActorType;
  message: string;
  merchantId?: string;
  customerId?: string;
  threadId?: string;
  history?: ChatMessage[];
}

/**
 * Structured auxiliary data returned alongside the agent answer.
 */
export interface ChatArtifacts {
  recommendedPlans?: Plan[];
  paymentLink?: PaymentLink;
  discount?: DiscountOffer;
  revenueSummary?: RevenueTrendSummary;
  failedPayments?: FailedPaymentSummary;
  upsells?: UpsellOpportunity[];
  subscriptionChange?: SubscriptionChangeResult;
}

/**
 * Represents the final application chat response.
 */
export interface ChatResponse {
  threadId: string;
  mode: "ai" | "demo";
  answer: string;
  classification: IntentClassification;
  events: ExecutionEvent[];
  artifacts: ChatArtifacts;
}
