import type { ChatArtifacts, ChatRequest } from "../../domain/contracts/chat.js";
import type { IntentClassification } from "../../domain/intents.js";
import type { CustomerProfile, Plan, RecoveryMessageResult } from "../../domain/entities/commerce.js";

/**
 * Generates deterministic natural-language responses for local demo mode.
 */
export class DeterministicResponseService {
  /**
   * Builds a final response without an LLM.
   *
   * @param input Response input.
   * @returns Natural-language response.
   */
  public render(input: {
    request: ChatRequest;
    classification: IntentClassification;
    plans: Plan[];
    selectedPlans: Plan[];
    customer?: CustomerProfile;
    artifacts: ChatArtifacts;
    recoveryMessages?: RecoveryMessageResult[];
  }): string {
    const topPlan = input.selectedPlans[0];

    switch (input.classification.primaryIntent) {
      case "show_plans":
        return `I’d recommend ${topPlan?.name ?? "the Pro plan"} first. Top options: ${input.selectedPlans
          .map((plan) => `${plan.name} at $${plan.priceUsd}/${plan.billingCycle}`)
          .join(", ")}.`;
      case "payment_link":
        return `I picked ${topPlan?.name ?? "the best matching plan"} and generated a payment link: ${input.artifacts.paymentLink?.url}.${input.artifacts.discount ? ` I also attached ${input.artifacts.discount.label} with code ${input.artifacts.discount.code}.` : ""}`;
      case "subscription_change":
        return `I mapped this to ${topPlan?.name ?? "the target plan"} and simulated the subscription change. Effective time: ${input.artifacts.subscriptionChange?.effectiveAt}. Estimated proration: $${input.artifacts.subscriptionChange?.prorationPreviewUsd}.`;
      case "discount_request":
        return input.artifacts.discount
          ? `Yes. The best offer here is ${input.artifacts.discount.label} with code ${input.artifacts.discount.code}. Reason: ${input.artifacts.discount.reason}`
          : "There is no stronger discount available from the current rules, but yearly billing still gives the best effective savings.";
      case "customer_profile":
        return input.customer?.subscription
          ? `${input.customer.name} is currently on ${input.customer.subscription.planId} with ${input.customer.subscription.seats} seats and a ${input.customer.subscription.status} subscription state.`
          : "I could not find an active subscription on this profile.";
      case "payment_history":
        return `${input.customer?.name ?? "This customer"} has ${input.plans.length > 0 ? "active pricing options and recent payment history available through the API route." : "payment history available through the API route."}`;
      case "revenue_analysis":
        return input.artifacts.revenueSummary
          ? `Revenue in the ${input.artifacts.revenueSummary.windowLabel} is $${input.artifacts.revenueSummary.currentRevenueUsd}, versus $${input.artifacts.revenueSummary.previousRevenueUsd} previously. ${input.artifacts.revenueSummary.insight}`
          : "I could not compute the revenue summary.";
      case "failed_payments":
        return input.artifacts.failedPayments
          ? `There were ${input.artifacts.failedPayments.totalFailedPayments} failed payments across ${input.artifacts.failedPayments.totalAffectedCustomers} customers. Top reasons: ${input.artifacts.failedPayments.topFailureReasons
              .map((item) => `${item.reason} (${item.count})`)
              .join(", ")}.`
          : "I could not summarize failed payments.";
      case "recover_abandoned":
        return input.recoveryMessages && input.recoveryMessages.length > 0
          ? `Queued ${input.recoveryMessages.length} recovery messages. First preview: ${input.recoveryMessages[0]?.preview ?? "No preview available."}`
          : "I identified abandoned checkouts, but no messages were queued.";
      case "suggest_upsells":
        return input.artifacts.upsells?.length
          ? `Top upsell targets: ${input.artifacts.upsells
              .slice(0, 3)
              .map((item) => `${item.customerName} -> ${item.suggestedPlanId} (${item.reason})`)
              .join("; ")}.`
          : "There are no strong upsell candidates right now.";
      default:
        return "I can help with plans, payment links, discounts, subscription changes, failed payments, abandoned checkout recovery, and revenue analysis.";
    }
  }
}
