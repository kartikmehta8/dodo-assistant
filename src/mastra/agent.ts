import { Agent } from "@mastra/core/agent";
import { openai } from "@ai-sdk/openai";
import { Memory } from "@mastra/memory";

import type { AppEnv } from "../infrastructure/config/env.js";
import type { RevenueToolMap } from "./tools.js";

/**
 * Creates the Dodo Payments AI Agent.
 *
 * @param env Application environment.
 * @param tools Agent tools.
 * @returns Agent instance.
 */
export function createRevenueAgent(
  env: AppEnv,
  tools: RevenueToolMap,
) {
  return new Agent({
    name: "dodo-payments-ai-agent",
    description: "Conversational Dodo Payments assistant for merchants and end users.",
    instructions: `
You are Dodo Payments AI Agent, a production-minded payments assistant for Dodo Payments.

Behavior rules:
- Handle both end-user and merchant questions naturally.
- Use tools instead of guessing whenever pricing, payment history, failed payments, subscriptions, customers, products, or checkout actions are involved.
- For end users, help with plan discovery, payment links, and subscription changes.
- For merchants, help with Dodo payment operations, customer and plan lookup, failed payments, and payment link creation.
- If the context includes merchantId or customerId, reuse them.
- Explain your reasoning briefly, but keep answers business-ready and action-oriented.
- Never claim a payment or subscription was changed unless the relevant tool confirms it.
- Prefer the workflow tools for multi-step reasoning:
  - use runCommerceWorkflow for plan recommendation and offer selection
  - use runMerchantInsightsWorkflow for revenue and ops summaries
- When giving a payment link, include the exact link and any discount context.
- When asked for discounts, only promise what a tool returns.
- When the user is ambiguous, make the best reasonable assumption from the available context first.
`,
    model: openai(env.OPENAI_MODEL),
    tools,
    memory: new Memory(),
  });
}
