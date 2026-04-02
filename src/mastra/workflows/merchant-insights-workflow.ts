import { createStep, createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";

import type { MastraDependencies } from "../types.js";
import {
  abandonedCheckoutSchema,
  failedPaymentSummarySchema,
  paymentRecordSchema,
  revenueTrendSummarySchema,
  upsellOpportunitySchema,
} from "../schemas.js";

const merchantInsightsInputSchema = z.object({
  merchantId: z.string(),
  days: z.number().int().positive().default(7),
});

/**
 * Creates the merchant insights workflow used for analytics-heavy requests.
 *
 * @param deps Shared dependencies.
 * @returns Committed workflow instance.
 */
export function createMerchantInsightsWorkflow(deps: MastraDependencies) {
  const fetchMerchantMetricsStep = createStep({
    id: "merchant-fetch-metrics",
    inputSchema: merchantInsightsInputSchema,
    outputSchema: z.object({
      payments: z.array(paymentRecordSchema),
      failedPayments: z.array(paymentRecordSchema),
      abandonedCheckouts: z.array(abandonedCheckoutSchema),
      upsells: z.array(upsellOpportunitySchema),
    }),
    execute: async ({ inputData }) => {
      const comparisonWindowDays = inputData.days * 2;
      const [payments, failedPayments, abandonedCheckouts, upsells] = await Promise.all([
        deps.gateway.getPaymentHistory({
          merchantId: inputData.merchantId,
          days: comparisonWindowDays,
        }),
        deps.gateway.getFailedPayments({
          merchantId: inputData.merchantId,
          days: inputData.days,
        }),
        deps.gateway.getAbandonedCheckouts({
          merchantId: inputData.merchantId,
          days: inputData.days,
        }),
        deps.gateway.suggestUpsells(inputData.merchantId),
      ]);

      return {
        payments,
        failedPayments,
        abandonedCheckouts,
        upsells,
      };
    },
  });

  const summarizeMerchantMetricsStep = createStep({
    id: "merchant-summarize-metrics",
    inputSchema: z.object({
      payments: z.array(paymentRecordSchema),
      failedPayments: z.array(paymentRecordSchema),
      abandonedCheckouts: z.array(abandonedCheckoutSchema),
      upsells: z.array(upsellOpportunitySchema),
    }),
    outputSchema: z.object({
      revenueSummary: revenueTrendSummarySchema,
      failedPaymentSummary: failedPaymentSummarySchema,
      upsells: z.array(upsellOpportunitySchema),
    }),
    execute: async ({ inputData, getInitData }) => {
      const initData = getInitData<typeof merchantInsightsInputSchema>();

      return {
        revenueSummary: deps.analytics.summarizeRevenue(
          initData.merchantId,
          inputData.payments,
          inputData.abandonedCheckouts,
          initData.days,
        ),
        failedPaymentSummary: deps.analytics.summarizeFailedPayments(
          initData.merchantId,
          inputData.failedPayments,
        ),
        upsells: inputData.upsells,
      };
    },
  });

  return createWorkflow({
    id: "merchant-insights-workflow",
    description: "Builds merchant-facing revenue, failure, and upsell insights.",
    inputSchema: merchantInsightsInputSchema,
    outputSchema: z.object({
      revenueSummary: revenueTrendSummarySchema,
      failedPaymentSummary: failedPaymentSummarySchema,
      upsells: z.array(upsellOpportunitySchema),
    }),
  })
    .then(fetchMerchantMetricsStep)
    .then(summarizeMerchantMetricsStep)
    .commit();
}
