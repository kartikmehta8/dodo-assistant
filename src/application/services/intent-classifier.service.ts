import type { IntentClassification } from "../../domain/intents.js";
import type { ActorType, Plan } from "../../domain/entities/commerce.js";

/**
 * Heuristic intent classifier for routing and workflow selection.
 */
export class IntentClassifierService {
  /**
   * @param message Raw user message.
   * @param actorType Declared actor type.
   * @param plans Available plan catalog.
   * @returns Structured intent classification.
   */
  public classify(message: string, actorType: ActorType, plans: Plan[]): IntentClassification {
    const normalized = message.toLowerCase();
    const matchedPlan = plans.find((plan) =>
      normalized.includes(plan.tier) ||
      normalized.includes(plan.name.toLowerCase()) ||
      normalized.includes(plan.id.replaceAll("_", " ")),
    );

    const billingCycle = normalized.includes("yearly")
      ? "yearly"
      : normalized.includes("monthly")
        ? "monthly"
        : undefined;

    const timeRangeDays = normalized.includes("this week") || normalized.includes("week")
      ? 7
      : normalized.includes("30 day") || normalized.includes("month")
        ? 30
        : undefined;

    const primaryIntent =
      /payment link|checkout link|buy link|create link/.test(normalized)
        ? "payment_link"
        : /upgrade|switch|change subscription|move me|downgrade/.test(normalized)
          ? "subscription_change"
          : /yearly plan|monthly plan|pricing|plans|show me.*plan/.test(normalized)
            ? "show_plans"
            : /discount|offer|coupon|promo|deal/.test(normalized)
              ? "discount_request"
              : /payment history|billing history|payments so far/.test(normalized)
                ? "payment_history"
                : /customer profile|my profile|my plan/.test(normalized)
                  ? "customer_profile"
                  : /revenue|drop|trend|sales performance|arr|mrr/.test(normalized)
                    ? "revenue_analysis"
                    : /failed payments|declined payments|payment failures/.test(normalized)
                      ? "failed_payments"
                      : /recover abandoned|abandoned checkout|recovery/.test(normalized)
                        ? "recover_abandoned"
                        : /upsell|upgrade candidates|who can be upsold|expansion/.test(normalized)
                          ? "suggest_upsells"
                          : "general_support";

    const confidence = primaryIntent === "general_support" ? 0.56 : 0.89;

    return {
      actorType,
      primaryIntent,
      confidence,
      reasoning: `Matched keywords for ${primaryIntent}${matchedPlan ? ` and resolved plan hint ${matchedPlan.name}` : ""}.`,
      entities: {
        planName: matchedPlan?.name,
        billingCycle,
        discountRequested: /discount|offer|coupon|promo/.test(normalized),
        timeRangeDays,
      },
    };
  }
}
