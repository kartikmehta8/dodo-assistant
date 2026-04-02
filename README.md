# Dodo AI Assistant

![banner](./banner.png)

Production-minded starter for a conversational Dodo Payments assistant built with Mastra.ai, TypeScript, and a real Dodo API integration.

The app supports two personas:

- End users asking for upgrades, plans, discounts, payment links, and subscription changes.
- Merchants asking for payment operations, failed payments, product lookup, customer lookup, payment history, and operator-created payment links.

## What is included

- Mastra agent with tool orchestration
- Mastra workflows for commerce planning and merchant insights
- Strong TypeScript domain model and service layer
- Real Dodo Payments gateway integration
- Express API for testing
- Inquirer CLI for local use
- Structured logging with Pino
- Deterministic demo mode when AI credentials are not configured

## Quick start

1. Install dependencies.

```bash
npm install
```

2. Copy the environment file and update values if needed.

```bash
cp .env.example .env
```

3. Start the API or CLI.

```bash
npm run dev:api
```

```bash
npm run dev:cli
```

## Runtime modes

- `APP_RUNTIME_MODE=auto`: uses AI mode only when `OPENAI_API_KEY` is present.
- `APP_RUNTIME_MODE=demo`: runs fully without LLM calls.
- `APP_RUNTIME_MODE=ai`: forces Mastra agent mode.

## API usage

### Health check

```bash
curl http://localhost:3000/health
```

### Chat request

```bash
curl -X POST http://localhost:3000/api/chat \
  -H "content-type: application/json" \
  -d '{
    "actorType": "merchant",
    "message": "Show failed payments from the last 7 days."
  }'
```

## Main tools exposed to the agent

- `getPlans`
- `getCustomerProfile`
- `getPaymentHistory`
- `createPaymentLink`
- `applyDiscount`
- `simulateSubscriptionChange`
- `getFailedPayments`
- `getAbandonedCheckouts`
- `analyzeRevenueTrends`
- `suggestUpsells`
- `sendRecoveryMessage`
- `runCommerceWorkflow`
- `runMerchantInsightsWorkflow`

## Extending the project

- Extend the live adapter with more Dodo-backed subscription, discount, recovery, and analytics capabilities.
- Add persistence for chat sessions, tool traces, and workflow runs.
- Add tests around the intent classifier, offer engine, analytics service, and Dodo adapter contract.
