import { DodoPayments } from "dodopayments";

import type { AppEnv } from "../config/env.js";
import type { DodoPaymentsGateway } from "../../domain/ports/dodo-payments-gateway.js";
import type {
  AbandonedCheckout,
  CustomerProfile,
  DiscountOffer,
  PaymentLink,
  PaymentRecord,
  RecoveryMessageResult,
  SubscriptionChangeResult,
  UpsellOpportunity,
  Plan,
} from "../../domain/entities/commerce.js";
import { ConfigurationError, ExternalServiceError } from "../../shared/errors.js";

/**
 * Dodo Payments adapter backed only by real API calls.
 */
export class RealDodoPaymentsGateway implements DodoPaymentsGateway {
  private readonly client: DodoPayments;

  /**
   * @param env Application environment.
   * @returns RealDodoPaymentsGateway instance.
   */
  public constructor(private readonly env: AppEnv) {
    if (!env.DODO_PAYMENTS_API_KEY) {
      throw new ConfigurationError("DODO_PAYMENTS_API_KEY is required.");
    }

    this.client = new DodoPayments({
      bearerToken: env.DODO_PAYMENTS_API_KEY,
      environment: env.DODO_ENVIRONMENT,
    });
  }

  /**
   * @param merchantId Merchant identifier.
   * @returns Plan catalog.
   */
  public async getPlans(merchantId: string): Promise<Plan[]> {
    try {
      const plans: Plan[] = [];

      for await (const product of this.client.products.list({ page_size: 25 })) {
        plans.push(this.mapProductToPlan(product, merchantId));
      }

      return plans;
    } catch (error) {
      throw new ExternalServiceError(
        `Dodo product lookup failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * @param customerId Customer identifier.
   * @returns Customer profile.
   */
  public async getCustomerProfile(customerId: string): Promise<CustomerProfile> {
    try {
      const customer = await this.client.customers.retrieve(customerId);
      return {
        id: customer.customer_id,
        merchantId: customer.business_id,
        name: customer.name,
        email: customer.email,
        segment: "self-serve",
        countryCode: "US",
        lifetimeValueUsd: 0,
        lastActiveAt: customer.created_at,
        tags: ["dodo-live"],
      };
    } catch (error) {
      throw new ExternalServiceError(
        `Dodo customer lookup failed for ${customerId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * @param input Payment history input.
   * @returns Payment history.
   */
  public async getPaymentHistory(input: {
    merchantId: string;
    customerId?: string;
    days?: number;
  }): Promise<PaymentRecord[]> {
    try {
      const threshold = new Date();
      threshold.setDate(threshold.getDate() - (input.days ?? 30));
      const payments: PaymentRecord[] = [];

      for await (const payment of this.client.payments.list({ page_size: 100 })) {
        const createdAt = new Date(payment.created_at);
        const matchesDate = createdAt >= threshold;
        const matchesCustomer = input.customerId
          ? payment.customer.customer_id === input.customerId
          : true;

        if (!matchesDate || !matchesCustomer) {
          continue;
        }

        payments.push({
          id: payment.payment_id,
          merchantId: input.merchantId,
          customerId: payment.customer.customer_id,
          amountUsd: payment.total_amount / 100,
          currency: payment.currency,
          status: this.mapPaymentStatus(payment.status),
          createdAt: payment.created_at,
        });
      }

      return payments;
    } catch (error) {
      throw new ExternalServiceError(
        `Dodo payment history lookup failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * @param input Payment link input.
   * @returns Payment link.
   */
  public async createPaymentLink(input: {
    merchantId: string;
    planId: string;
    customerId?: string;
    discountCode?: string;
  }): Promise<PaymentLink> {
    const plans = await this.getPlans(input.merchantId);
    const plan = plans.find((item) => item.id === input.planId);

    if (!plan?.dodoProductId) {
      throw new ExternalServiceError(`Could not resolve Dodo product id for plan ${input.planId}.`);
    }

    try {
      const session = await (this.client as any).checkoutSessions.create({
        product_cart: [
          {
            product_id: plan.dodoProductId,
            quantity: 1,
          },
        ],
        customer: input.customerId
          ? {
              customer_id: input.customerId,
            }
          : undefined,
        discount_code: input.discountCode,
      });

      return {
        id: session.session_id ?? session.checkoutSessionId ?? session.id,
        merchantId: input.merchantId,
        planId: input.planId,
        customerId: input.customerId,
        url: session.checkout_url ?? session.paymentLink ?? session.url,
        mode: "live",
      };
    } catch (error) {
      throw new ExternalServiceError(
        `Dodo checkout session creation failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * @param input Discount input.
   * @returns Discount offer.
   */
  public async applyDiscount(_input: {
    merchantId: string;
    customerId?: string;
    planId: string;
    reason: string;
  }): Promise<DiscountOffer> {
    throw new ExternalServiceError("applyDiscount is not backed by a live Dodo API implementation in this starter yet.");
  }

  /**
   * @param input Subscription change input.
   * @returns Change preview.
   */
  public async simulateSubscriptionChange(_input: {
    merchantId: string;
    customerId: string;
    targetPlanId: string;
  }): Promise<SubscriptionChangeResult> {
    throw new ExternalServiceError("simulateSubscriptionChange is not backed by a live Dodo API implementation in this starter yet.");
  }

  /**
   * @param input Failed payment filter.
   * @returns Failed payments.
   */
  public async getFailedPayments(input: {
    merchantId: string;
    days?: number;
  }): Promise<PaymentRecord[]> {
    const payments = await this.getPaymentHistory({
      merchantId: input.merchantId,
      days: input.days ?? 7,
    });

    return payments.filter((payment) => payment.status === "failed");
  }

  /**
   * @param input Abandoned checkout filter.
   * @returns Abandoned checkouts.
   */
  public async getAbandonedCheckouts(_input: {
    merchantId: string;
    days?: number;
  }): Promise<AbandonedCheckout[]> {
    throw new ExternalServiceError("getAbandonedCheckouts is not backed by a live Dodo API implementation in this starter yet.");
  }

  /**
   * @param merchantId Merchant identifier.
   * @returns Upsell opportunities.
   */
  public async suggestUpsells(_merchantId: string): Promise<UpsellOpportunity[]> {
    throw new ExternalServiceError("suggestUpsells is not backed by a live Dodo API implementation in this starter yet.");
  }

  /**
   * @param input Recovery input.
   * @returns Recovery result.
   */
  public async sendRecoveryMessage(_input: {
    merchantId: string;
    checkoutId: string;
    channel: "email" | "sms";
  }): Promise<RecoveryMessageResult> {
    throw new ExternalServiceError("sendRecoveryMessage is not backed by a live Dodo API implementation in this starter yet.");
  }

  /**
   * Maps a Dodo product into the app's plan shape.
   *
   * @param product Dodo product list response.
   * @param merchantId Merchant identifier.
   * @returns Normalized plan.
   */
  private mapProductToPlan(product: any, merchantId: string): Plan {
    const name = product.name ?? product.product_id;
    const normalizedName = String(name).toLowerCase();
    const recurring = product.price_detail?.type === "recurring_price";
    const billingCycle =
      recurring && (product.price_detail?.payment_frequency_interval === "year" ||
      product.price_detail?.subscription_period_interval === "year" ||
      product.price_detail?.payment_frequency_count === 12)
        ? "yearly"
        : recurring
          ? "monthly"
          : "custom";
    const tier =
      normalizedName.includes("enterprise")
        ? "enterprise"
        : normalizedName.includes("scale")
          ? "scale"
          : normalizedName.includes("pro")
            ? "pro"
            : "starter";

    return {
      id: product.product_id,
      merchantId,
      name,
      tier,
      description: product.description ?? "Imported from Dodo Payments product catalog.",
      billingCycle,
      priceUsd: typeof product.price === "number" ? product.price / 100 : 0,
      seatsIncluded: Number(product.metadata?.seats_included ?? 1),
      features: product.description ? [product.description] : ["Dodo-managed product"],
      dodoProductId: product.product_id,
    };
  }

  /**
   * Maps Dodo payment intent status values into the app status enum.
   *
   * @param status Dodo payment status.
   * @returns Normalized payment status.
   */
  private mapPaymentStatus(status: string | null | undefined): PaymentRecord["status"] {
    switch (status) {
      case "succeeded":
        return "succeeded";
      case "cancelled":
        return "abandoned";
      case "failed":
      case "requires_customer_action":
      case "requires_merchant_action":
      case "requires_payment_method":
        return "failed";
      default:
        return "failed";
    }
  }
}
