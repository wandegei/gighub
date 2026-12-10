# RukaPay integration — implementation notes

Status: sandbox preparation only. No live payment calls or database changes have been made.

## Verified provider contract
- Uganda mobile-money collections: MTN and Airtel, UGX.
- Collection mode: PARTNER_COLLECT_MNO.
- Sandbox: POST https://dev-api.rukapay.net/api/v1/gateway/process-transfer-sandbox
- Production: POST https://api.rukapay.net/api/v1/gateway/process-transfer
- Auth: x-api-key header; keep key server-side only.
- Collection requires HTTPS callbackUrl.
- partnerReference is required and documented as idempotent.
- Status lookup is available by RukaPay transaction ID or partnerReference.
- Sandbox requests must use the explicit -sandbox endpoints.

## Current Gighub findings
- Gighub Supabase project: cwvfozdugyzkzalbrhpo.
- Existing active functions include supabase-functions-new-flutterwave-payment and functions-flutterwave-webhook.
- Existing public.payments stores job_id, tx_ref, flw_tx_id, amount, status. Existing transactions and jobs are also used by the UI.
- JobDetail.jsx currently invokes the Flutterwave function and labels the payment action "Pay with Flutterwave".
- Existing payment initialization accepts amount/email/job_id from the browser and writes a pending payment before provider initialization. This must be replaced with server-side authentication, job ownership and amount lookup from the database.
- Existing webhook marks job funded and records transactions. The RukaPay callback must not be trusted as proof of payment by itself; fetch the transaction status from RukaPay using the server-side key and compare partnerReference, amount, currency and expected job before marking funded.

## Proposed safe flow
1. Authenticated client requests payment for a job.
2. Edge Function validates the JWT, confirms the caller is the job's client, reads agreed_amount from jobs, and checks job is eligible for funding.
3. Create a pending local payment with a cryptographically random unique partnerReference and provider='rukapay'.
4. Call the RukaPay sandbox collection endpoint with amount in UGX, phone number, MTN/AIRTEL, partnerReference, callbackUrl and minimal metadata.
5. Return a pending status to the client; do not treat the initial API response as settled funds.
6. Callback handler resolves partnerReference, queries RukaPay status server-to-server, verifies exact amount/currency/status, then idempotently marks the payment successful and job funded.
7. Reconciliation job/admin action can poll pending transactions by partnerReference and repair missed callbacks.

## Important safeguards
- Never put RukaPay keys in Vite/browser variables or source code.
- Never accept amount, currency, job owner or final status from the browser/callback as authoritative.
- Use unique partnerReference and idempotent database transitions.
- Preserve historical Flutterwave fields, payment rows and functions during migration.
- Do not release escrow merely because a payment is collected. Escrow custody, safeguarding, settlement and release authority must be agreed with RukaPay and reviewed separately.
- RukaPay docs describe collections crediting the partner wallet. Bank transfers are documented as payouts; do not infer bank-account collection support from that.
- RukaPay webhook page documents callback payload and SUCCESS/FAILED but does not describe a cryptographic callback signature in the reviewed section. Verify callbacks by querying provider status with the secret key before changing money state.

## Required before implementation
- RukaPay sandbox API key and partner authentication mode (API_KEY_ONLY or API_KEY_AND_TOKEN).
- Sandbox test phone numbers/outcomes and callback delivery expectations.
- Written confirmation of partner wallet settlement, fees, settlement timing, reversals/refunds, escrow custody and whether sub-merchant/marketplace flows are allowed.
- Agreed architecture: Gighub-owned payment initiation or BlindPay-owned payment orchestration. Avoid two competing payment ledgers.
