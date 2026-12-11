# Eversend collection integration — legacy draft, not deployable

Status: superseded on 2026-12-11. Keep this file only as a record of the earlier Merchant API investigation.

**Do not deploy or call the accompanying `eversend-create-collection` function.** It uses the older Merchant API authentication flow (`clientId/clientSecret -> GET /v1/auth/token`) and the older `POST /v1/collections/momo` request shape. Peter/Bwanika have confirmed that Peter's account is intended to use the newer Eversend Platform API.

## Why this draft is superseded

The current public Eversend Platform material shows a different credential pattern (examples use `Bearer sk_test_...` / `Bearer sk_live_...`) and a unified `POST /v1/collections` endpoint. Do not combine those Platform API calls with the legacy token-generation endpoint or legacy collection payload.

The Platform API's public material confirms:
- Collections endpoint: `POST /v1/collections`.
- Collection lifecycle: `created -> pending -> received -> settled`, with signed webhooks and idempotency.
- Sandbox and production credentials are supported.
- Uganda is listed among the markets served by Eversend Platform.

Public references:
- https://eversend.co/infra/collections
- https://eversend.co/platform/apis
- https://eversend.co/platform/coverage/uganda
- https://eversend.co/platform/guides/integrate-mobile-money-payouts

## Do not use these legacy settings for the new integration

The following items belong to the old draft only:
- `EVERSEND_CLIENT_ID`
- `EVERSEND_CLIENT_SECRET`
- `GET https://api.eversend.co/v1/auth/token`
- `POST https://api.eversend.co/v1/collections/momo`

They are not evidence that the new Platform API is enabled or correctly configured.

## New Platform API implementation gate

Before coding account-specific requests, verify from Peter's new API section:
1. Credential type and environment (test vs live). Never share the key value in chat or source control.
2. Exact Platform API base URL and authorization scheme.
3. Exact Uganda collection request body and supported collection methods (MTN/Airtel).
4. Idempotency header name and duplicate-request behavior.
5. Webhook setup endpoint, event names, signature header/algorithm and raw-body verification procedure.
6. Collection settlement timing, fees, refunds/reversals and marketplace/escrow permission.

The public documentation provides the endpoint family and lifecycle, but the exact collection request fields and signature verification details must come from the account's current Platform API reference or Eversend support. Do not infer them from the legacy Merchant API.

## Financial safety requirements

- Keep all provider keys in Supabase Edge Function secrets, never in Vite `VITE_*` variables or the Android app.
- Create a unique payment intent and idempotency key before the provider request.
- If a request times out after submission, reconcile by the same idempotency key/provider reference before retrying. Never mark an ambiguous timeout as safely failed and create a second charge.
- Treat API acceptance as pending. Only a verified final collection event or authenticated status lookup may confirm funds.
- BlindPay must record the authoritative escrow ledger entry. Gighub must not independently credit a spendable balance.
- Do not deploy or initiate a live payment until schema/RLS reconciliation, webhook verification, sandbox tests and Peter's explicit production-test approval are complete.

## Current status

The legacy function is committed only to the `mobile/eversend-foundation` development branch. It has not been deployed or called against Peter's account. No new Platform API function has been implemented or deployed yet.
