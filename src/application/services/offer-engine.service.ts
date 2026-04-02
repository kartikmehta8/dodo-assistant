import type { CustomerProfile, DiscountOffer, Plan } from "../../domain/entities/commerce.js";
import type { IntentClassification } from "../../domain/intents.js";

/**
 * Encapsulates plan recommendation and offer selection logic.
 */
export class OfferEngineService {
  /**
   * Selects the best plan matches for a customer and request.
   *
   * @param plans Available plans.
   * @param classification Classified intent.
   * @param customer Customer context, when available.
   * @returns Ranked plans.
   */
  public selectPlans(
    plans: Plan[],
    classification: IntentClassification,
    customer?: CustomerProfile,
  ): Plan[] {
    const currentPlanId = customer?.subscription?.planId;

    return [...plans]
      .sort((left, right) => this.scorePlan(right, classification, currentPlanId) - this.scorePlan(left, classification, currentPlanId))
      .slice(0, 3);
  }

  /**
   * Computes a suggested discount based on customer context.
   *
   * @param customer Customer context, when available.
   * @param selectedPlan Top selected plan.
   * @param classification Classified intent.
   * @returns Discount suggestion or undefined.
   */
  public suggestDiscount(
    customer: CustomerProfile | undefined,
    selectedPlan: Plan | undefined,
    classification: IntentClassification,
  ): DiscountOffer | undefined {
    if (!selectedPlan) {
      return undefined;
    }

    if (classification.entities.discountRequested) {
      return {
        code: "SAVE10",
        label: "10% off",
        percentageOff: 10,
        reason: "Requested directly in conversation.",
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString(),
        stackable: false,
      };
    }

    if (selectedPlan.billingCycle === "yearly") {
      return {
        code: "ANNUAL15",
        label: "15% annual savings",
        percentageOff: 15,
        reason: "Yearly plans convert better when savings are made explicit.",
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString(),
        stackable: false,
      };
    }

    if (customer && customer.lifetimeValueUsd > 1000) {
      return {
        code: "LOYALTY10",
        label: "10% loyalty offer",
        percentageOff: 10,
        reason: "High-value customer retention incentive.",
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 10).toISOString(),
        stackable: false,
      };
    }

    return undefined;
  }

  /**
   * Scores a plan against the active request.
   *
   * @param plan Candidate plan.
   * @param classification Classified intent.
   * @param currentPlanId Existing plan identifier.
   * @returns Numeric score.
   */
  private scorePlan(
    plan: Plan,
    classification: IntentClassification,
    currentPlanId?: string,
  ): number {
    let score = 0;

    if (classification.entities.planName?.toLowerCase().includes(plan.tier)) {
      score += 5;
    }

    if (classification.entities.billingCycle && plan.billingCycle === classification.entities.billingCycle) {
      score += 3;
    }

    if (classification.primaryIntent === "subscription_change" && currentPlanId && plan.id !== currentPlanId) {
      score += 2;
    }

    if (classification.primaryIntent === "payment_link" && plan.isPopular) {
      score += 1;
    }

    if (classification.primaryIntent === "show_plans" && plan.billingCycle === "yearly") {
      score += 1;
    }

    return score;
  }
}
