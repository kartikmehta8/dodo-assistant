import { createStep, createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";

import type { MastraDependencies } from "../types.js";
import { customerProfileSchema, discountSchema, planSchema } from "../schemas.js";

const commerceWorkflowInputSchema = z.object({
  merchantId: z.string(),
  customerId: z.string().optional(),
  message: z.string(),
});

/**
 * Creates the commerce workflow used for plan selection and offer preparation.
 *
 * @param deps Shared dependencies.
 * @returns Committed workflow instance.
 */
export function createCommerceWorkflow(deps: MastraDependencies) {
  const fetchCommerceContextStep = createStep({
    id: "commerce-fetch-context",
    inputSchema: commerceWorkflowInputSchema,
    outputSchema: z.object({
      plans: z.array(planSchema),
      customer: customerProfileSchema.optional(),
    }),
    execute: async ({ inputData }) => {
      const plans = await deps.gateway.getPlans(inputData.merchantId);
      const customer = inputData.customerId
        ? await deps.gateway.getCustomerProfile(inputData.customerId)
        : undefined;

      return {
        plans,
        customer,
      };
    },
  });

  const selectOfferStep = createStep({
    id: "commerce-select-offer",
    inputSchema: z.object({
      plans: z.array(planSchema),
      customer: customerProfileSchema.optional(),
    }),
    outputSchema: z.object({
      recommendedPlans: z.array(planSchema),
      suggestedDiscount: discountSchema.optional(),
    }),
    execute: async ({ inputData, getInitData }) => {
      const initData = getInitData<typeof commerceWorkflowInputSchema>();
      const classification = deps.classifier.classify(
        initData.message,
        initData.customerId ? "end-user" : "merchant",
        inputData.plans,
      );

      const recommendedPlans = deps.offerEngine.selectPlans(
        inputData.plans,
        classification,
        inputData.customer,
      );

      const suggestedDiscount = deps.offerEngine.suggestDiscount(
        inputData.customer,
        recommendedPlans[0],
        classification,
      );

      return {
        recommendedPlans,
        suggestedDiscount,
      };
    },
  });

  return createWorkflow({
    id: "commerce-workflow",
    description: "Prepares plan recommendations and discount suggestions for end-user commerce requests.",
    inputSchema: commerceWorkflowInputSchema,
    outputSchema: z.object({
      recommendedPlans: z.array(planSchema),
      suggestedDiscount: discountSchema.optional(),
    }),
  })
    .then(fetchCommerceContextStep)
    .then(selectOfferStep)
    .commit();
}
