import type { Logger } from "pino";
import { v4 as uuid } from "uuid";

import type { ChatArtifacts, ChatRequest, ChatResponse, ExecutionEvent } from "../../domain/contracts/chat.js";
import type { CustomerProfile, Plan, RecoveryMessageResult } from "../../domain/entities/commerce.js";
import type { DodoPaymentsGateway } from "../../domain/ports/dodo-payments-gateway.js";
import type { IntentClassifierService } from "./intent-classifier.service.js";
import type { OfferEngineService } from "./offer-engine.service.js";
import type { RevenueAnalyticsService } from "./revenue-analytics.service.js";
import type { AppEnv } from "../../infrastructure/config/env.js";
import type { DeterministicResponseService } from "./deterministic-response.service.js";
import type { DodoMerchantResolver } from "../../infrastructure/dodo/dodo-merchant-resolver.js";
import { AppError } from "../../shared/errors.js";

/**
 * Coordinates chat requests between deterministic logic and the Mastra agent.
 */
export class RevenueAgentService {
  /**
   * @param env Application environment.
   * @param logger Shared logger.
   * @param gateway Payment gateway adapter.
   * @param classifier Intent classifier.
   * @param offerEngine Plan and offer logic.
   * @param analytics Revenue analytics service.
   * @param deterministicResponder Demo-mode response composer.
   * @param merchantResolver Merchant id resolver.
   * @param agent Mastra agent instance.
   * @returns RevenueAgentService instance.
   */
  public constructor(
    private readonly env: AppEnv,
    private readonly logger: Logger,
    private readonly gateway: DodoPaymentsGateway,
    private readonly classifier: IntentClassifierService,
    private readonly offerEngine: OfferEngineService,
    private readonly analytics: RevenueAnalyticsService,
    private readonly deterministicResponder: DeterministicResponseService,
    private readonly merchantResolver: DodoMerchantResolver,
    private readonly agent: {
      generate(...input: unknown[]): Promise<{ text: string }>;
    },
  ) {}

  /**
   * Handles a natural-language chat request.
   *
   * @param request Chat request.
   * @returns Structured chat response.
   */
  public async chat(request: ChatRequest): Promise<ChatResponse> {
    const threadId = request.threadId ?? uuid();
    const merchantId = await this.merchantResolver.resolveMerchantId(request.merchantId);
    const plans = await this.gateway.getPlans(merchantId);
    const customer = request.customerId
      ? await this.gateway.getCustomerProfile(request.customerId)
      : undefined;
    const classification = this.classifier.classify(request.message, request.actorType, plans);

    this.logger.info(
      {
        threadId,
        actorType: request.actorType,
        merchantId,
        customerId: request.customerId,
        intent: classification.primaryIntent,
        mode: this.env.runtimeMode,
      },
      "processing chat request",
    );

    if (this.env.runtimeMode === "demo") {
      return this.handleDemoMode({
        threadId,
        request,
        merchantId,
        customer,
        plans,
        classification,
      });
    }

    return this.handleAiMode({
      threadId,
      request,
      merchantId,
      customer,
      plans,
      classification,
    });
  }

  /**
   * Handles deterministic local demo mode.
   *
   * @param input Processing context.
   * @returns Chat response.
   */
  private async handleDemoMode(input: {
    threadId: string;
    request: ChatRequest;
    merchantId: string;
    customer?: CustomerProfile;
    plans: Plan[];
    classification: ReturnType<IntentClassifierService["classify"]>;
  }): Promise<ChatResponse> {
    const events: ExecutionEvent[] = [];
    const artifacts: ChatArtifacts = {};
    const recoveryMessages: RecoveryMessageResult[] = [];
    const selectedPlans = this.offerEngine.selectPlans(
      input.plans,
      input.classification,
      input.customer,
    );
    const primaryPlan = selectedPlans[0];

    switch (input.classification.primaryIntent) {
      case "show_plans":
        artifacts.recommendedPlans = selectedPlans;
        break;
      case "payment_link":
        artifacts.recommendedPlans = selectedPlans;
        if (primaryPlan) {
          artifacts.discount = this.offerEngine.suggestDiscount(
            input.customer,
            primaryPlan,
            input.classification,
          );
          artifacts.paymentLink = await this.gateway.createPaymentLink({
            merchantId: input.merchantId,
            planId: primaryPlan.id,
            customerId: input.request.customerId,
            discountCode: artifacts.discount?.code,
          });
          events.push({
            type: "tool",
            name: "createPaymentLink",
            status: "completed",
            summary: `Generated payment link for ${primaryPlan.name}.`,
          });
        }
        break;
      case "subscription_change":
        artifacts.recommendedPlans = selectedPlans;
        if (!input.request.customerId || !primaryPlan) {
          throw new AppError("A customer id and target plan are required for subscription changes.", 400);
        }
        artifacts.subscriptionChange = await this.gateway.simulateSubscriptionChange({
          merchantId: input.merchantId,
          customerId: input.request.customerId,
          targetPlanId: primaryPlan.id,
        });
        events.push({
          type: "tool",
          name: "simulateSubscriptionChange",
          status: "completed",
          summary: `Simulated move to ${primaryPlan.name}.`,
        });
        break;
      case "discount_request":
        if (primaryPlan) {
          artifacts.discount =
            this.offerEngine.suggestDiscount(input.customer, primaryPlan, input.classification) ??
            (await this.gateway.applyDiscount({
              merchantId: input.merchantId,
              customerId: input.request.customerId,
              planId: primaryPlan.id,
              reason: "Direct discount request",
            }));
          events.push({
            type: "tool",
            name: "applyDiscount",
            status: "completed",
            summary: `Prepared discount ${artifacts.discount.code}.`,
          });
        }
        break;
      case "revenue_analysis": {
        const comparisonWindowDays = (input.classification.entities.timeRangeDays ?? 7) * 2;
        const payments = await this.gateway.getPaymentHistory({
          merchantId: input.merchantId,
          days: comparisonWindowDays,
        });
        const failedPayments = await this.gateway.getFailedPayments({
          merchantId: input.merchantId,
          days: input.classification.entities.timeRangeDays ?? 7,
        });
        const abandoned = await this.gateway.getAbandonedCheckouts({
          merchantId: input.merchantId,
          days: input.classification.entities.timeRangeDays ?? 7,
        });
        artifacts.revenueSummary = this.analytics.summarizeRevenue(
          input.merchantId,
          payments,
          abandoned,
          input.classification.entities.timeRangeDays ?? 7,
        );
        artifacts.failedPayments = this.analytics.summarizeFailedPayments(
          input.merchantId,
          failedPayments,
        );
        events.push({
          type: "workflow",
          name: "merchantInsights",
          status: "completed",
          summary: "Calculated merchant revenue and failure summaries.",
        });
        break;
      }
      case "failed_payments": {
        const failedPayments = await this.gateway.getFailedPayments({
          merchantId: input.merchantId,
          days: input.classification.entities.timeRangeDays ?? 7,
        });
        artifacts.failedPayments = this.analytics.summarizeFailedPayments(
          input.merchantId,
          failedPayments,
        );
        break;
      }
      case "recover_abandoned": {
        const abandoned = await this.gateway.getAbandonedCheckouts({
          merchantId: input.merchantId,
          days: input.classification.entities.timeRangeDays ?? 7,
        });
        for (const checkout of abandoned.slice(0, 3)) {
          recoveryMessages.push(
            await this.gateway.sendRecoveryMessage({
              merchantId: input.merchantId,
              checkoutId: checkout.id,
              channel: "email",
            }),
          );
        }
        events.push({
          type: "tool",
          name: "sendRecoveryMessage",
          status: "completed",
          summary: `Queued ${recoveryMessages.length} recovery messages.`,
        });
        break;
      }
      case "suggest_upsells":
        artifacts.upsells = await this.gateway.suggestUpsells(input.merchantId);
        break;
      case "customer_profile":
        break;
      default:
        break;
    }

    return {
      threadId: input.threadId,
      mode: "demo",
      answer: this.deterministicResponder.render({
        request: input.request,
        classification: input.classification,
        plans: input.plans,
        selectedPlans,
        customer: input.customer,
        artifacts,
        recoveryMessages,
      }),
      classification: input.classification,
      events,
      artifacts,
    };
  }

  /**
   * Handles Mastra AI mode.
   *
   * @param input Processing context.
   * @returns Chat response.
   */
  private async handleAiMode(input: {
    threadId: string;
    request: ChatRequest;
    merchantId: string;
    customer?: CustomerProfile;
    plans: Plan[];
    classification: ReturnType<IntentClassifierService["classify"]>;
  }): Promise<ChatResponse> {
    const contextMessage = this.buildSystemContext(input);
    const messages = [
      {
        role: "system",
        content: contextMessage,
      },
      ...(input.request.history ?? []),
      {
        role: "user",
        content: input.request.message,
      },
    ];
    const agentWithVNext = this.agent as {
      generateVNext?: (input: typeof messages) => Promise<{ text: string }>;
      generate: (...input: unknown[]) => Promise<{ text: string }>;
    };
    const response = agentWithVNext.generateVNext
      ? await agentWithVNext.generateVNext(messages)
      : await agentWithVNext.generate(messages);

    return {
      threadId: input.threadId,
      mode: "ai",
      answer: response.text,
      classification: input.classification,
      events: [],
      artifacts: {},
    };
  }

  /**
   * Builds the system context string passed to the Mastra agent.
   *
   * @param input Processing context.
   * @returns Context string.
   */
  private buildSystemContext(input: {
    request: ChatRequest;
    merchantId: string;
    customer?: CustomerProfile;
    plans: Plan[];
    classification: ReturnType<IntentClassifierService["classify"]>;
  }): string {
    return [
      `Actor type: ${input.request.actorType}`,
      `Merchant id: ${input.merchantId}`,
      `Customer id: ${input.request.customerId ?? "not provided"}`,
      `Detected intent: ${input.classification.primaryIntent}`,
      `Intent reasoning: ${input.classification.reasoning}`,
      `Resolved billing cycle hint: ${input.classification.entities.billingCycle ?? "none"}`,
      `Resolved plan hint: ${input.classification.entities.planName ?? "none"}`,
      `Customer summary: ${
        input.customer
          ? `${input.customer.name} on ${input.customer.subscription?.planId ?? "no active plan"}`
          : "no customer loaded"
      }`,
      `Available plans: ${input.plans.map((plan) => `${plan.id}=${plan.name} ($${plan.priceUsd}/${plan.billingCycle})`).join("; ")}`,
      "Use tools for any factual response or action related to plans, payments, links, discounts, analytics, or recoveries.",
    ].join("\n");
  }
}
