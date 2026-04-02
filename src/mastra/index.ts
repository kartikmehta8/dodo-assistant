import { Mastra } from "@mastra/core";

import type { AppEnv } from "../infrastructure/config/env.js";
import type { MastraDependencies } from "./types.js";
import { createRevenueAgent } from "./agent.js";
import { createRevenueTools } from "./tools.js";
import { createCommerceWorkflow } from "./workflows/commerce-workflow.js";
import { createMerchantInsightsWorkflow } from "./workflows/merchant-insights-workflow.js";

/**
 * Creates the Mastra runtime, agent, tools, and workflows.
 *
 * @param env Application environment.
 * @param deps Shared dependencies.
 * @returns Mastra runtime bundle.
 */
export function createMastraRuntime(env: AppEnv, deps: MastraDependencies) {
  const commerceWorkflow = createCommerceWorkflow(deps);
  const merchantInsightsWorkflow = createMerchantInsightsWorkflow(deps);
  const tools = createRevenueTools(deps, {
    commerceWorkflow,
    merchantInsightsWorkflow,
  });
  const agent = createRevenueAgent(env, tools);
  const mastra = new Mastra({
    agents: {
      revenueAgent: agent,
    },
    workflows: {
      commerceWorkflow,
      merchantInsightsWorkflow,
    },
  });

  return {
    mastra,
    agent,
    tools,
    workflows: {
      commerceWorkflow,
      merchantInsightsWorkflow,
    },
  };
}
