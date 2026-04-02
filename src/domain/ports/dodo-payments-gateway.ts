import type {
  AbandonedCheckout,
  CustomerProfile,
  DiscountOffer,
  PaymentLink,
  PaymentRecord,
  Plan,
  RecoveryMessageResult,
  SubscriptionChangeResult,
  UpsellOpportunity,
} from "../entities/commerce.js";

/**
 * Defines the payment and revenue capabilities required by the app.
 */
export interface DodoPaymentsGateway {
  /**
   * Fetches the available plans for a merchant.
   *
   * @param merchantId Merchant identifier.
   * @returns A list of plans.
   */
  getPlans(merchantId: string): Promise<Plan[]>;

  /**
   * Fetches a customer profile.
   *
   * @param customerId Customer identifier.
   * @returns The matching customer profile.
   */
  getCustomerProfile(customerId: string): Promise<CustomerProfile>;

  /**
   * Fetches historical payment data.
   *
   * @param input Filter input.
   * @returns Payment records.
   */
  getPaymentHistory(input: {
    merchantId: string;
    customerId?: string;
    days?: number;
  }): Promise<PaymentRecord[]>;

  /**
   * Generates a payment link for a plan.
   *
   * @param input Payment link input.
   * @returns Generated payment link.
   */
  createPaymentLink(input: {
    merchantId: string;
    planId: string;
    customerId?: string;
    discountCode?: string;
  }): Promise<PaymentLink>;

  /**
   * Applies or suggests a discount for a customer and plan.
   *
   * @param input Discount input.
   * @returns Suggested discount.
   */
  applyDiscount(input: {
    merchantId: string;
    customerId?: string;
    planId: string;
    reason: string;
  }): Promise<DiscountOffer>;

  /**
   * Simulates a subscription change.
   *
   * @param input Subscription change input.
   * @returns Subscription change preview.
   */
  simulateSubscriptionChange(input: {
    merchantId: string;
    customerId: string;
    targetPlanId: string;
  }): Promise<SubscriptionChangeResult>;

  /**
   * Fetches failed payment records.
   *
   * @param input Filter input.
   * @returns Failed payment records.
   */
  getFailedPayments(input: {
    merchantId: string;
    days?: number;
  }): Promise<PaymentRecord[]>;

  /**
   * Fetches abandoned checkout records.
   *
   * @param input Filter input.
   * @returns Abandoned checkout records.
   */
  getAbandonedCheckouts(input: {
    merchantId: string;
    days?: number;
  }): Promise<AbandonedCheckout[]>;

  /**
   * Suggests customer upsell opportunities.
   *
   * @param merchantId Merchant identifier.
   * @returns Upsell opportunities.
   */
  suggestUpsells(merchantId: string): Promise<UpsellOpportunity[]>;

  /**
   * Queues a recovery message for an abandoned checkout.
   *
   * @param input Recovery input.
   * @returns Recovery result.
   */
  sendRecoveryMessage(input: {
    merchantId: string;
    checkoutId: string;
    channel: "email" | "sms";
  }): Promise<RecoveryMessageResult>;
}
