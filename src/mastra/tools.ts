import { createTool } from "@mastra/core/tools";
import { z } from "zod";

import type { MastraDependencies } from "./types.js";
import type { createCommerceWorkflow } from "./workflows/commerce-workflow.js";
import type { createMerchantInsightsWorkflow } from "./workflows/merchant-insights-workflow.js";
import {
  abandonedCheckoutSchema,
  customerProfileSchema,
  discountSchema,
  failedPaymentSummarySchema,
  paymentLinkSchema,
  paymentRecordSchema,
  planSchema,
  recoveryMessageSchema,
  revenueTrendSummarySchema,
  subscriptionChangeSchema,
  upsellOpportunitySchema,
} from "./schemas.js";

/**
 * Extracts the final workflow output from a workflow result shape.
 *
 * @param result Workflow result.
 * @returns Final workflow output.
 */
function getWorkflowOutput<T>(result: unknown): T {
  const candidate = result as {
    result?: T;
    output?: T;
    results?: Record<string, { output?: T }>;
  };

  if (candidate.result) {
    return candidate.result;
  }

  if (candidate.output) {
    return candidate.output;
  }

  const lastOutput = Object.values(candidate.results ?? {})
    .map((entry) => entry.output)
    .filter(Boolean)
    .at(-1);

  return lastOutput as T;
}

/**
 * Creates all tools used by the revenue agent.
 *
 * @param deps Shared dependencies.
 * @param workflowRefs Workflow references.
 * @returns Tool map.
 */
export function createRevenueTools(
  deps: MastraDependencies,
  workflowRefs: {
    commerceWorkflow: ReturnType<typeof createCommerceWorkflow>;
    merchantInsightsWorkflow: ReturnType<typeof createMerchantInsightsWorkflow>;
  },
) {
  return {
    getPlans: createTool({
      id: "get-plans",
      description: "Fetch available plans for a merchant. Use this when pricing, annual plans, or upgrade options are requested.",
      inputSchema: z.object({
        merchantId: z.string(),
      }),
      outputSchema: z.array(planSchema),
      execute: async ({ context }) => deps.gateway.getPlans(context.merchantId),
    }),
    getCustomerProfile: createTool({
      id: "get-customer-profile",
      description: "Fetch a customer billing profile, subscription state, and usage signals.",
      inputSchema: z.object({
        customerId: z.string(),
      }),
      outputSchema: customerProfileSchema,
      execute: async ({ context }) => deps.gateway.getCustomerProfile(context.customerId),
    }),
    getPaymentHistory: createTool({
      id: "get-payment-history",
      description: "Fetch payment history for a merchant or individual customer.",
      inputSchema: z.object({
        merchantId: z.string(),
        customerId: z.string().optional(),
        days: z.number().int().positive().optional(),
      }),
      outputSchema: z.array(paymentRecordSchema),
      execute: async ({ context }) => deps.gateway.getPaymentHistory(context),
    }),
    createPaymentLink: createTool({
      id: "create-payment-link",
      description: "Create a payment link for a selected plan. Use only after choosing the most relevant plan.",
      inputSchema: z.object({
        merchantId: z.string(),
        planId: z.string(),
        customerId: z.string().optional(),
        discountCode: z.string().optional(),
      }),
      outputSchema: paymentLinkSchema,
      execute: async ({ context }) => deps.gateway.createPaymentLink(context),
    }),
    applyDiscount: createTool({
      id: "apply-discount",
      description: "Suggest or apply a discount for a customer and plan.",
      inputSchema: z.object({
        merchantId: z.string(),
        customerId: z.string().optional(),
        planId: z.string(),
        reason: z.string(),
      }),
      outputSchema: discountSchema,
      execute: async ({ context }) => deps.gateway.applyDiscount(context),
    }),
    simulateSubscriptionChange: createTool({
      id: "simulate-subscription-change",
      description: "Simulate upgrading or changing a subscription without charging the customer.",
      inputSchema: z.object({
        merchantId: z.string(),
        customerId: z.string(),
        targetPlanId: z.string(),
      }),
      outputSchema: subscriptionChangeSchema,
      execute: async ({ context }) => deps.gateway.simulateSubscriptionChange(context),
    }),
    getFailedPayments: createTool({
      id: "get-failed-payments",
      description: "Fetch failed payments for a merchant.",
      inputSchema: z.object({
        merchantId: z.string(),
        days: z.number().int().positive().optional(),
      }),
      outputSchema: z.array(paymentRecordSchema),
      execute: async ({ context }) => deps.gateway.getFailedPayments(context),
    }),
    getAbandonedCheckouts: createTool({
      id: "get-abandoned-checkouts",
      description: "Fetch abandoned checkout sessions for recovery campaigns.",
      inputSchema: z.object({
        merchantId: z.string(),
        days: z.number().int().positive().optional(),
      }),
      outputSchema: z.array(abandonedCheckoutSchema),
      execute: async ({ context }) => deps.gateway.getAbandonedCheckouts(context),
    }),
    analyzeRevenueTrends: createTool({
      id: "analyze-revenue-trends",
      description: "Analyze revenue trends, failure rate, and abandoned revenue for a merchant.",
      inputSchema: z.object({
        merchantId: z.string(),
        days: z.number().int().positive().optional(),
      }),
      outputSchema: revenueTrendSummarySchema,
      execute: async ({ context }) => {
        const comparisonWindowDays = (context.days ?? 7) * 2;
        const payments = await deps.gateway.getPaymentHistory({
          merchantId: context.merchantId,
          days: comparisonWindowDays,
        });
        const abandoned = await deps.gateway.getAbandonedCheckouts({
          merchantId: context.merchantId,
          days: context.days ?? 7,
        });

        return deps.analytics.summarizeRevenue(
          context.merchantId,
          payments,
          abandoned,
          context.days ?? 7,
        );
      },
    }),
    suggestUpsells: createTool({
      id: "suggest-upsells",
      description: "Identify customers who are good candidates for plan expansion or annual upgrades.",
      inputSchema: z.object({
        merchantId: z.string(),
      }),
      outputSchema: z.array(upsellOpportunitySchema),
      execute: async ({ context }) => deps.gateway.suggestUpsells(context.merchantId),
    }),
    sendRecoveryMessage: createTool({
      id: "send-recovery-message",
      description: "Queue a recovery message for an abandoned checkout. Use after identifying checkout ids.",
      inputSchema: z.object({
        merchantId: z.string(),
        checkoutId: z.string(),
        channel: z.enum(["email", "sms"]).default("email"),
      }),
      outputSchema: recoveryMessageSchema,
      execute: async ({ context }) => deps.gateway.sendRecoveryMessage(context),
    }),
    runCommerceWorkflow: createTool({
      id: "run-commerce-workflow",
      description: "Run a commerce planning workflow to recommend plans and discounts before linking or switching.",
      inputSchema: z.object({
        merchantId: z.string(),
        customerId: z.string().optional(),
        message: z.string(),
      }),
      outputSchema: z.object({
        recommendedPlans: z.array(planSchema),
        suggestedDiscount: discountSchema.optional(),
      }),
      execute: async ({ context }) => {
        const run = await workflowRefs.commerceWorkflow.createRunAsync();
        const result = await run.start({ inputData: context });
        return getWorkflowOutput<{
          recommendedPlans: Array<z.infer<typeof planSchema>>;
          suggestedDiscount?: z.infer<typeof discountSchema>;
        }>(result);
      },
    }),
    runMerchantInsightsWorkflow: createTool({
      id: "run-merchant-insights-workflow",
      description: "Run a merchant insights workflow to summarize revenue, failed payments, and upsell opportunities.",
      inputSchema: z.object({
        merchantId: z.string(),
        days: z.number().int().positive().optional(),
      }),
      outputSchema: z.object({
        revenueSummary: revenueTrendSummarySchema,
        failedPaymentSummary: failedPaymentSummarySchema,
        upsells: z.array(upsellOpportunitySchema),
      }),
      execute: async ({ context }) => {
        const run = await workflowRefs.merchantInsightsWorkflow.createRunAsync();
        const result = await run.start({
          inputData: {
            merchantId: context.merchantId,
            days: context.days ?? 7,
          },
        });
        return getWorkflowOutput<{
          revenueSummary: z.infer<typeof revenueTrendSummarySchema>;
          failedPaymentSummary: z.infer<typeof failedPaymentSummarySchema>;
          upsells: Array<z.infer<typeof upsellOpportunitySchema>>;
        }>(result);
      },
    }),
  };
}

/**
 * Revenue tool map type.
 */
export type RevenueToolMap = ReturnType<typeof createRevenueTools>;
