import DodoPayments from "dodopayments";

import type { AppEnv } from "../config/env.js";
import { ConfigurationError, ExternalServiceError } from "../../shared/errors.js";

/**
 * Resolves the effective Dodo business id for the current API key.
 */
export class DodoMerchantResolver {
  private readonly client: DodoPayments;
  private cachedMerchantId: string | undefined;

  /**
   * @param env Application environment.
   * @returns DodoMerchantResolver instance.
   */
  public constructor(private readonly env: AppEnv) {
    if (!env.DODO_PAYMENTS_API_KEY) {
      throw new ConfigurationError("DODO_PAYMENTS_API_KEY is required.");
    }

    this.client = new DodoPayments({
      bearerToken: env.DODO_PAYMENTS_API_KEY,
      environment: env.DODO_ENVIRONMENT,
      timeout: 20_000,
      maxRetries: 1,
    });
  }

  /**
   * Resolves the merchant id to use for the current request.
   *
   * @param requestedMerchantId Explicit merchant id supplied by the caller.
   * @returns Effective merchant id.
   */
  public async resolveMerchantId(requestedMerchantId?: string): Promise<string> {
    if (requestedMerchantId) {
      return requestedMerchantId;
    }

    if (this.cachedMerchantId) {
      return this.cachedMerchantId;
    }

    const resolvedFromApiKey = await this.resolveFromApiKey();
    if (!resolvedFromApiKey) {
      throw new ExternalServiceError("Unable to resolve Dodo business_id from the configured API key.");
    }

    this.cachedMerchantId = resolvedFromApiKey;
    return this.cachedMerchantId;
  }

  /**
   * Attempts to discover the business id using safe read endpoints.
   *
   * @returns Resolved business id when available.
   */
  private async resolveFromApiKey(): Promise<string | undefined> {
    const attempts = [
      async () => {
        const brands = await this.client.brands.list();
        return brands.items[0]?.business_id;
      },
      async () => {
        for await (const customer of this.client.customers.list({ page_size: 1 })) {
          return customer.business_id;
        }
        return undefined;
      },
      async () => {
        for await (const product of this.client.products.list({ page_size: 1 })) {
          return product.business_id;
        }
        return undefined;
      },
    ];

    for (const attempt of attempts) {
      try {
        const businessId = await attempt();

        if (businessId) {
          return businessId;
        }
      } catch {
        continue;
      }
    }

    return undefined;
  }
}
