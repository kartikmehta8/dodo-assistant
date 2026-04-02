/**
 * Represents failed payment diagnostics.
 */
export interface FailedPaymentSummary {
  merchantId: string;
  totalFailedPayments: number;
  totalAffectedCustomers: number;
  topFailureReasons: Array<{
    reason: string;
    count: number;
  }>;
  lastFailureAt?: string;
}

/**
 * Represents a revenue trend summary for a time window.
 */
export interface RevenueTrendSummary {
  merchantId: string;
  windowLabel: string;
  currentRevenueUsd: number;
  previousRevenueUsd: number;
  changeUsd: number;
  changePercentage: number;
  successfulPayments: number;
  failedPayments: number;
  abandonedRevenueUsd: number;
  insight: string;
}
