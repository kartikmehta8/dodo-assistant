import type { FailedPaymentSummary, RevenueTrendSummary } from "../../domain/entities/analytics.js";
import type { AbandonedCheckout, PaymentRecord } from "../../domain/entities/commerce.js";

/**
 * Builds merchant analytics summaries from payment and checkout data.
 */
export class RevenueAnalyticsService {
  /**
   * Computes a merchant revenue trend summary.
   *
   * @param merchantId Merchant identifier.
   * @param payments Payment history.
   * @param abandonedCheckouts Abandoned checkouts.
   * @param windowDays Window size in days.
   * @returns Revenue trend summary.
   */
  public summarizeRevenue(
    merchantId: string,
    payments: PaymentRecord[],
    abandonedCheckouts: AbandonedCheckout[],
    windowDays = 7,
  ): RevenueTrendSummary {
    const now = Date.now();
    const currentWindowStart = now - windowDays * 24 * 60 * 60 * 1000;
    const previousWindowStart = currentWindowStart - windowDays * 24 * 60 * 60 * 1000;

    const currentWindow = payments.filter((payment) => new Date(payment.createdAt).getTime() >= currentWindowStart);
    const previousWindow = payments.filter((payment) => {
      const timestamp = new Date(payment.createdAt).getTime();
      return timestamp >= previousWindowStart && timestamp < currentWindowStart;
    });

    const currentRevenueUsd = this.sumSuccessful(currentWindow);
    const previousRevenueUsd = this.sumSuccessful(previousWindow);
    const changeUsd = currentRevenueUsd - previousRevenueUsd;
    const changePercentage = previousRevenueUsd === 0 ? 100 : (changeUsd / previousRevenueUsd) * 100;
    const failedPayments = currentWindow.filter((payment) => payment.status === "failed").length;
    const successfulPayments = currentWindow.filter((payment) => payment.status === "succeeded").length;
    const abandonedRevenueUsd = abandonedCheckouts.reduce((total, item) => total + item.amountUsd, 0);

    const insight =
      changeUsd < 0
        ? `Revenue is down ${Math.abs(changePercentage).toFixed(1)}% week-over-week. Failed payments and abandoned checkout value are the two largest recovery levers.`
        : `Revenue is up ${changePercentage.toFixed(1)}% week-over-week. Strongest performance came from successful higher-tier renewals.`;

    return {
      merchantId,
      windowLabel: `${windowDays} day window`,
      currentRevenueUsd,
      previousRevenueUsd,
      changeUsd,
      changePercentage,
      successfulPayments,
      failedPayments,
      abandonedRevenueUsd,
      insight,
    };
  }

  /**
   * Computes a failed payment summary.
   *
   * @param merchantId Merchant identifier.
   * @param failedPayments Failed payment records.
   * @returns Failed payment summary.
   */
  public summarizeFailedPayments(
    merchantId: string,
    failedPayments: PaymentRecord[],
  ): FailedPaymentSummary {
    const reasons = new Map<string, number>();

    for (const payment of failedPayments) {
      const key = payment.failureReason ?? "unknown";
      reasons.set(key, (reasons.get(key) ?? 0) + 1);
    }

    return {
      merchantId,
      totalFailedPayments: failedPayments.length,
      totalAffectedCustomers: new Set(failedPayments.map((payment) => payment.customerId)).size,
      topFailureReasons: [...reasons.entries()]
        .map(([reason, count]) => ({ reason, count }))
        .sort((left, right) => right.count - left.count),
      lastFailureAt: failedPayments[0]?.createdAt,
    };
  }

  /**
   * Sums successful payments only.
   *
   * @param payments Payment records.
   * @returns Revenue total.
   */
  private sumSuccessful(payments: PaymentRecord[]): number {
    return payments
      .filter((payment) => payment.status === "succeeded")
      .reduce((total, payment) => total + payment.amountUsd, 0);
  }
}
