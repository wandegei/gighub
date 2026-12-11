# Eversend production collection setup (development branch)

This documents the production API contract selected for Gighub. The Edge Function is committed to the development branch only; it has not been deployed or called against Peter's live Eversend account.

## Server-side secrets
Set these only in the Gighub Supabase project's Edge Function secrets:
- EVERSEND_CLIENT_ID
- EVERSEND_CLIENT_SECRET
- APP_ALLOWED_ORIGIN (the exact trusted Gighub web origin)

Supabase supplies SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY to Edge Functions. Never put Eversend credentials in Vite variables, browser code, Android assets, GitHub, screenshots or chat.

## Authentication
- GET https://api.eversend.co/v1/auth/token
- Headers: clientId and clientSecret
- Documented success response: { "status": 200, "token": "<JWT>" }
- Use the returned token as Authorization: Bearer <JWT> for subsequent requests.

## Uganda mobile-money collection
- POST https://api.eversend.co/v1/collections/momo
- Required body: phone (international format), amount (UGX integer), country="UG", currency="UGX".
- Always supply a unique transactionRef generated server-side.
- customer is optional.
- otp is optional only if Eversend has whitelisted the merchant account for collection without OTP. Otherwise implement the Get Collection OTP flow.
- Eversend's documentation describes the endpoint for Uganda, Kenya, Rwanda and Ghana. Merchant-specific MTN/Airtel routing and enablement still require confirmation.

## Current Edge Function contract
Deploy as eversend-create-collection with JWT verification enabled only after code review and secrets are configured.

POST body:
```json
{ "job_id": "<Gighub job UUID>", "phone": "+2567XXXXXXXX" }
```

The function validates the caller, verifies that the caller owns the job, reads the agreed amount from the database, inserts a pending payment and submits the collection request. A successful HTTP response from Eversend is treated as request acceptance only, not proof that the customer paid. The function must never mark a job funded or credit a wallet.

## Webhook and reconciliation requirements
- Configure an HTTPS webhook endpoint. Peter's currently displayed webhook endpoint uses HTTP and is not suitable for production notifications.
- Verify X-Eversend-Signature as HMAC-SHA512 over the exact raw request body using the Eversend webhook signing secret.
- Use constant-time signature comparison.
- Match the unique transactionRef to the pending payment.
- Make webhook processing idempotent and reconcile event status with Eversend transaction lookup where required.
- Only a verified successful collection event may advance the canonical BlindPay escrow ledger. Gighub job status must follow the authorised server-to-server BlindPay result.

## Production release blockers
- Confirm Peter's account has Uganda MTN and Airtel collections enabled.
- Confirm whether Peter's account is whitelisted to omit collection OTP; otherwise implement OTP.
- Confirm Eversend merchant settlement, fees, limits, reversals/refunds and permission for marketplace/escrow collections.
- Implement and test webhook verification and BlindPay reconciliation.
- Add provider-neutral payment references and idempotency protections. Existing payments table retains a legacy flw_tx_id field and only pending/successful/failed statuses.
- Never initiate a live collection during development. A controlled live test requires Peter's explicit approval and a designated test amount/phone after all release gates are satisfied.

## Important
No production request has been sent by this development work. No secrets have been set, no function deployed, and no live transaction initiated.
