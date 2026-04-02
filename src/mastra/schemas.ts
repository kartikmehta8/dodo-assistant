import { z } from "zod";

/**
 * Shared plan schema.
 */
export const planSchema = z.object({
  id: z.string(),
  merchantId: z.string(),
  name: z.string(),
  tier: z.enum(["starter", "pro", "scale", "enterprise"]),
  description: z.string(),
  billingCycle: z.enum(["monthly", "yearly", "custom"]),
  priceUsd: z.number(),
  seatsIncluded: z.number(),
  features: z.array(z.string()),
  isPopular: z.boolean().optional(),
  yearlySavingsUsd: z.number().optional(),
  dodoProductId: z.string().optional(),
});

/**
 * Shared subscription schema.
 */
export const subscriptionSchema = z.object({
  id: z.string(),
  planId: z.string(),
  status: z.enum(["active", "trialing", "past_due", "canceled"]),
  startedAt: z.string(),
  renewsAt: z.string().optional(),
  seats: z.number(),
  usageScore: z.number(),
});

/**
 * Shared customer schema.
 */
export const customerProfileSchema = z.object({
  id: z.string(),
  merchantId: z.string(),
  name: z.string(),
  email: z.string(),
  company: z.string().optional(),
  segment: z.enum(["self-serve", "smb", "mid-market", "enterprise"]),
  countryCode: z.string(),
  lifetimeValueUsd: z.number(),
  lastActiveAt: z.string(),
  subscription: subscriptionSchema.optional(),
  tags: z.array(z.string()),
});

/**
 * Shared payment schema.
 */
export const paymentRecordSchema = z.object({
  id: z.string(),
  merchantId: z.string(),
  customerId: z.string(),
  amountUsd: z.number(),
  currency: z.string(),
  status: z.enum(["succeeded", "failed", "refunded", "abandoned"]),
  planId: z.string().optional(),
  createdAt: z.string(),
  failureReason: z.string().optional(),
});

/**
 * Shared payment link schema.
 */
export const paymentLinkSchema = z.object({
  id: z.string(),
  merchantId: z.string(),
  url: z.string(),
  planId: z.string(),
  customerId: z.string().optional(),
  expiresAt: z.string().optional(),
  mode: z.literal("live"),
});

/**
 * Shared discount schema.
 */
export const discountSchema = z.object({
  code: z.string(),
  label: z.string(),
  percentageOff: z.number(),
  reason: z.string(),
  expiresAt: z.string(),
  stackable: z.boolean(),
});

/**
 * Shared abandoned checkout schema.
 */
export const abandonedCheckoutSchema = z.object({
  id: z.string(),
  merchantId: z.string(),
  customerId: z.string(),
  planId: z.string(),
  amountUsd: z.number(),
  createdAt: z.string(),
  email: z.string(),
});

/**
 * Shared revenue summary schema.
 */
export const revenueTrendSummarySchema = z.object({
  merchantId: z.string(),
  windowLabel: z.string(),
  currentRevenueUsd: z.number(),
  previousRevenueUsd: z.number(),
  changeUsd: z.number(),
  changePercentage: z.number(),
  successfulPayments: z.number(),
  failedPayments: z.number(),
  abandonedRevenueUsd: z.number(),
  insight: z.string(),
});

/**
 * Shared failed payment summary schema.
 */
export const failedPaymentSummarySchema = z.object({
  merchantId: z.string(),
  totalFailedPayments: z.number(),
  totalAffectedCustomers: z.number(),
  topFailureReasons: z.array(
    z.object({
      reason: z.string(),
      count: z.number(),
    }),
  ),
  lastFailureAt: z.string().optional(),
});

/**
 * Shared upsell schema.
 */
export const upsellOpportunitySchema = z.object({
  customerId: z.string(),
  customerName: z.string(),
  currentPlanId: z.string().optional(),
  suggestedPlanId: z.string(),
  reason: z.string(),
  score: z.number(),
});

/**
 * Shared recovery message schema.
 */
export const recoveryMessageSchema = z.object({
  checkoutId: z.string(),
  customerId: z.string(),
  channel: z.enum(["email", "sms"]),
  preview: z.string(),
  status: z.enum(["queued", "skipped"]),
});

/**
 * Shared subscription change schema.
 */
export const subscriptionChangeSchema = z.object({
  customerId: z.string(),
  fromPlanId: z.string().optional(),
  toPlanId: z.string(),
  effectiveAt: z.string(),
  prorationPreviewUsd: z.number(),
  status: z.enum(["simulated", "scheduled"]),
  notes: z.array(z.string()),
});

/**
 * Shared actor schema.
 */
export const actorTypeSchema = z.enum(["end-user", "merchant"]);
