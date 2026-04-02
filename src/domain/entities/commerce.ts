/**
 * Supported business actor types for conversations.
 */
export type ActorType = "end-user" | "merchant";

/**
 * Supported billing cycles.
 */
export type BillingCycle = "monthly" | "yearly" | "custom";

/**
 * Supported payment states.
 */
export type PaymentStatus = "succeeded" | "failed" | "refunded" | "abandoned";

/**
 * Defines a Dodo-backed commercial plan.
 */
export interface Plan {
  id: string;
  merchantId: string;
  name: string;
  tier: "starter" | "pro" | "scale" | "enterprise";
  description: string;
  billingCycle: BillingCycle;
  priceUsd: number;
  seatsIncluded: number;
  features: string[];
  isPopular?: boolean;
  yearlySavingsUsd?: number;
  dodoProductId?: string;
}

/**
 * Represents a merchant-side subscription snapshot.
 */
export interface Subscription {
  id: string;
  planId: string;
  status: "active" | "trialing" | "past_due" | "canceled";
  startedAt: string;
  renewsAt?: string;
  seats: number;
  usageScore: number;
}

/**
 * Represents a customer profile surfaced to the agent.
 */
export interface CustomerProfile {
  id: string;
  merchantId: string;
  name: string;
  email: string;
  company?: string;
  segment: "self-serve" | "smb" | "mid-market" | "enterprise";
  countryCode: string;
  lifetimeValueUsd: number;
  lastActiveAt: string;
  subscription?: Subscription;
  tags: string[];
}

/**
 * Represents a payment record.
 */
export interface PaymentRecord {
  id: string;
  merchantId: string;
  customerId: string;
  amountUsd: number;
  currency: string;
  status: PaymentStatus;
  planId?: string;
  createdAt: string;
  failureReason?: string;
}

/**
 * Represents an abandoned checkout session.
 */
export interface AbandonedCheckout {
  id: string;
  merchantId: string;
  customerId: string;
  planId: string;
  amountUsd: number;
  createdAt: string;
  email: string;
}

/**
 * Represents a generated payment link.
 */
export interface PaymentLink {
  id: string;
  merchantId: string;
  url: string;
  planId: string;
  customerId?: string;
  expiresAt?: string;
  mode: "live";
}

/**
 * Represents a discount recommendation or applied promotion.
 */
export interface DiscountOffer {
  code: string;
  label: string;
  percentageOff: number;
  reason: string;
  expiresAt: string;
  stackable: boolean;
}

/**
 * Represents an upsell opportunity.
 */
export interface UpsellOpportunity {
  customerId: string;
  customerName: string;
  currentPlanId?: string;
  suggestedPlanId: string;
  reason: string;
  score: number;
}

/**
 * Represents a recovery outreach result.
 */
export interface RecoveryMessageResult {
  checkoutId: string;
  customerId: string;
  channel: "email" | "sms";
  preview: string;
  status: "queued" | "skipped";
}

/**
 * Represents a simulated subscription change.
 */
export interface SubscriptionChangeResult {
  customerId: string;
  fromPlanId?: string;
  toPlanId: string;
  effectiveAt: string;
  prorationPreviewUsd: number;
  status: "simulated" | "scheduled";
  notes: string[];
}
