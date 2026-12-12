# Gighub provider payouts and BlindPay ledger contract

Status: design/implementation gate. This document does not authorise live transfers and does not claim that the current BlindPay project is ready to custody funds.

## Product requirements
- One Gighub app.
- Eversend is the external payment rail.
- BlindPay is the internal escrow orchestration and authoritative release ledger.
- Provider payout choices: Uganda mobile money (MTN or Airtel) as primary; Ugandan bank transfer as alternative.
- The provider chooses a saved/verified destination. The client must never supply arbitrary payout destination details at release time.
- A payout is initiated only after job completion is accepted and BlindPay confirms the escrow balance is releasable.

## Critical API-version gate
The Eversend developer portal now exposes more than one product/documentation surface:
1. Legacy Eversend API Reference v1.0 at eversend.readme.io uses clientId/clientSecret -> GET /v1/auth/token, /v1/payouts/quotation and POST /v1/payouts.
2. New Eversend Platform API pages describe a different payout model, rail identifiers such as mtn_momo and airtel_money, idempotency keys, sandbox-first onboarding and a different request/response shape.

Peter/Bwanika said to use the "new" API. The dashboard screenshot showed Client ID / Client Secret and a legacy webhook setting, but that alone does not establish which API product those credentials enable. Do not implement or deploy a production payout against the legacy /v1 endpoints until Eversend confirms in writing that Peter's account is provisioned for that API and it is the intended "new" API. Ask Bwanika/Eversend for the exact base URL, API version, auth method, sandbox/production environment, Uganda MTN/Airtel rail identifiers, bank rail identifiers, idempotency header and webhook signature specification for Peter's account.

## Legacy v1.0 API reference facts (only if Eversend confirms this is the selected product)
- Quote: POST https://api.eversend.co/v1/payouts/quotation.
- Quote body: sourceWallet, amount, type=momo|bank, destinationCountry=UG, destinationCurrency=UGX, amountType=SOURCE|DESTINATION; optional reason.
- Quote is priced and time-limited; persist the returned quote token server-side and never accept a client-supplied quote token as authoritative.
- Legacy non-beneficiary payout: POST https://api.eversend.co/v1/payouts. Mobile-money and bank variants have different recipient fields. Do not assume one payload fits both.
- Bank payout fields documented include token, phoneNumber, firstName, country, bankName, bankAccountName, bankCode, bankAccountNumber and optional transactionRef.
- Transaction lookup: GET https://api.eversend.co/v1/transactions with search, range, limit, page, from, to, type, currency and status filters.
- Legacy webhook signature: X-Eversend-Signature = HMAC-SHA512(raw request body, webhook signing secret). Verify raw bytes before JSON parsing, compare in constant time, and make event processing idempotent.
- Legacy webhook examples include transaction.payoutStatusUpdate and collection success/failure events. A webhook status is not trusted until signature and transaction reference are verified.

## New Platform API facts to confirm against Peter's account
Current public Eversend Platform material describes a unified payout API with rail-specific values such as mtn_momo and airtel_money, idempotency, quote-first pricing and signed webhook lifecycle events. Its newer material must not be mixed with legacy v1.0 endpoints or payloads. Ask Eversend for account-specific API spec / OpenAPI file and credentials for the exact product Peter selected.

## Canonical ledger and lifecycle
BlindPay must be the sole source of truth for escrow/release state. Gighub may keep a read model for UI, but must not maintain a second spendable balance.

Suggested payout state machine:
- draft: provider has selected a verified destination; no provider request sent.
- quoted: server obtained an Eversend quote; quote expiry and complete fee/amount breakdown stored.
- approved: BlindPay release approval succeeded for this job/order and exact amount/beneficiary.
- submitted: Eversend accepted one payout request; this is NOT proof of delivery.
- processing: provider indicates in progress.
- successful: verified signed webhook or authenticated transaction lookup confirms final delivery.
- failed: verified terminal failure; release remains recoverable according to reconciliation rules.
- reversed: provider confirms reversal; ledger posts a compensating entry, never edits history.

Transitions must be server-side only. Never accept amount, job status, escrow balance, provider identity, payout status, quote token or transaction status from the browser as authority.

## Required identifiers and idempotency
- Gighub job UUID.
- BlindPay order/escrow UUID and immutable release ID.
- Gighub payout UUID.
- Eversend transactionRef / transaction ID.
- Stable idempotency key generated and stored before calling Eversend.
- Webhook event ID or deterministic provider event fingerprint.
- Unique constraints preventing more than one active payout per release and duplicate event application.

## Recipient controls
- Recipient must be the assigned job provider.
- Store and verify MTN/Airtel number and bank beneficiary data under a dedicated provider payout profile with restricted access.
- Normalize Ugandan mobile numbers to +256 E.164 and validate network support using Eversend's current country/rail capability, not a hardcoded assumption.
- For bank payouts, retrieve Eversend's supported banks and bank codes; do not accept free-text bank codes from users.
- Require beneficiary confirmation and re-authentication/step-up approval for destination changes.
- Never log full bank account numbers, OTPs, access tokens or secrets.

## Server-to-server contract
Before implementing the cross-project call, agree and document:
- How Gighub authenticates to BlindPay (rotatable server-only secret or signed service token).
- BlindPay endpoint/RPC that creates a release intent for a completed job.
- BlindPay response fields: release_id, order_id, provider_user_id, amount, currency, release_state, idempotency_key.
- BlindPay operation to mark provider payout submitted and operation to post final success/failure/reversal.
- Exact authorization rule: only a designated admin/automated policy can approve release after completion/dispute checks.
- Reconciliation and manual-review process for ambiguous timeouts. A timeout after provider submission must be looked up by idempotency key/reference before any retry.

## Database changes required (migration proposal; not yet applied)
Gighub payments table is currently limited to pending/successful/failed and includes legacy flw_tx_id. Add provider-neutral collection references and timestamps only after reviewing every existing client query and RLS policy. Create a separate payouts table with:
- id UUID primary key
- job_id FK
- provider_user_id FK
- blindpay_order_id and blindpay_release_id
- provider = eversend
- rail = mtn_momo | airtel_money | bank
- currency = UGX
- amount_minor (integer UGX)
- fee_minor and destination_amount_minor
- recipient_profile_id (not raw arbitrary client payload)
- status state machine
- quote_reference and quote_expires_at
- provider_transaction_ref and provider_transaction_id
- idempotency_key unique
- approved_by and approved_at
- submitted_at, settled_at, failed_at, reversed_at
- safe provider response metadata with sensitive fields removed
Create a webhook_events table with unique provider event fingerprint, received_at, verified_at, processed_at, processing outcome and redacted payload metadata. Do not store signing secrets or raw credentials in these tables.

RLS:
- authenticated provider may read only their own payout status and masked destination.
- client may read only payout information for jobs they own, with recipient details masked.
- no authenticated client/provider INSERT/UPDATE/DELETE on payout state, provider IDs, quote tokens or webhook event tables.
- service role access only from Edge Functions. Do not use SECURITY DEFINER as a shortcut.

## Implementation order
1. Get written confirmation from Eversend/Bwanika of the exact new API product and credentials/environment for Peter.
2. Inspect BlindPay repository migrations, RLS, RPCs, and current escrow state transitions. Define its service-to-service contract.
3. Review Gighub RLS policies and all code reading/writing payments, jobs, wallets and transactions.
4. Prepare migration files in the development branch, review constraints and RLS, then apply only to development projects after explicit verification.
5. Implement quote endpoint (no transfer), payout submission endpoint guarded by BlindPay release approval, webhook verification/reconciliation, and transaction lookup recovery.
6. Add recipient payout profile UI and masked status UI.
7. Test with Eversend sandbox or an Eversend-approved test mode. If Peter insists on production credentials, code may be configured but do not send money until a controlled test is explicitly authorised.
8. Run negative tests: wrong user/job, incomplete job, open dispute, expired quote, duplicate submit, webhook bad signature, duplicate webhook, amount mismatch, unknown reference, timeout after submission, provider failure and reversal.

## Explicitly not done
- No payout request has been sent.
- No live collection or payout has been initiated.
- No database migration has been applied.
- No Supabase function has been deployed.
- No Eversend credentials or webhook secrets have been copied into GitHub or chat.
- No BlindPay ledger integration is claimed complete.
