# Eversend collection function (development branch)

This is a first-stage, server-side collection request for Gighub. It is intentionally not deployed and does not mark jobs funded.

## Required Supabase Edge Function secrets

Set these only in the Gighub Supabase project's Edge Function secrets:
- `EVERSEND_CLIENT_ID`
- `EVERSEND_CLIENT_SECRET`
- `APP_ALLOWED_ORIGIN` (the exact trusted Gighub web origin)

Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Never put Eversend credentials in Vite variables, browser code, Android assets, GitHub, or chat.

## Endpoint

Deploy as `eversend-create-collection` with JWT verification enabled.

POST body:
```json
{ "job_id": "<Gighub job UUID>", "phone": "+2567XXXXXXXX" }
```

The function:
1. Validates the caller's Supabase access token.
2. Loads the job from the database and verifies the caller is its client.
3. Uses the agreed amount from the database (never a client-supplied amount).
4. Creates a pending row in the existing `payments` table.
5. Authenticates to Eversend and requests a Uganda UGX mobile-money collection.
6. Returns a pending response only. It does not alter the job status or wallet balances.

## Important release blockers

- Confirm that the merchant account has the legacy Merchant API collection product enabled and the exact MTN/Airtel routing behavior. The public reference documents the Uganda mobile-money collection endpoint, but it does not establish merchant-specific enablement.
- Obtain sandbox credentials or a written test procedure before making provider calls. Do not point test traffic at production credentials.
- The existing `payments.flw_tx_id` column is legacy-named and is deliberately not reused. A migration adding provider-neutral references and webhook idempotency is needed before full reconciliation.
- Implement the Eversend HMAC-SHA512 webhook and BlindPay service-to-service ledger update before changing a Gighub job to `funded`.
- No payout/release endpoint is included. Never release funds from a browser action.
- The current Eversend documentation describes `GET /v1/auth/token` with `clientId` and `clientSecret`, and `POST /v1/collections/momo`. Confirm the exact response contract with Eversend before production.

## Test policy

Do not deploy or call this function against the live merchant account until sandbox credentials and merchant approval are confirmed. Never test with a real customer phone number or real funds.
