# BlindPay and Gighub live payment readiness audit

Audit date: 2026-12-11

Status: read-only audit. No production database, credentials, or payment settings were changed.

## Executive findings

The live Supabase projects do not match the schemas described by their GitHub repositories. Do not deploy Eversend collection/payout code or enable real payments until the schema and authorization model are reconciled.

### Gighub Supabase project

Project: `cwvfozdugyzkzalbrhpo`

- The live project contains the expected marketplace tables, including `jobs`, `payments`, `wallets`, `transactions`, and `profiles`.
- The live `payments` table has legacy `flw_tx_id` and a status constraint limited to `pending`, `successful`, and `failed`.
- `payments` has RLS enabled but no policy was returned by the policy audit.
- `transactions` has an unrestricted `allow all` policy for role `public`.
- `orders` has an unrestricted `allow all` policy for role `public`.
- `jobs` can be updated by either party to the job; this needs a field-level/server-side workflow review so payment-sensitive status and amount fields cannot be self-approved.
- Existing Flutterwave Edge Functions remain active in the project. They are legacy and must not be used for the new Eversend flow.
- No database migrations were returned by Supabase migration history.
- Existing jobs table has two rows; payment/wallet/transaction tables reported zero rows at audit time.

### BlindPay Supabase project

Project: `jnsbqszlefvatxlaxnvm`

- The live project has only a small generic schema: `profiles`, `orders`, `wallets`, `transactions`, `disputes`, `notifications`, and `audit_logs`.
- The live `orders` table uses generic `user_id`, `amount`, and `status` fields; it does not match the richer `customer_name`, `total_amount`, `provider_chain`, `currency`, and escrow lifecycle fields described in the repository's `supabase/schema.sql`.
- The live `wallets` table has a single `balance` field and does not contain the repository's `locked_balance`, `total_received`, `total_sent`, `provider_type`, or currency model.
- The live `transactions` table does not match the repository's transaction schema.
- Live RLS includes broad `public` policies: unrestricted access to notifications, plus user-scoped order/transaction/wallet operations that still allow client inserts/updates. This is not an adequate escrow ledger authorization model.
- No BlindPay Edge Functions or database migrations were returned by the project audit.

## Repository-level risks found

The BlindPay repository README describes a fuller escrow system and atomic database functions, but the live Supabase project has not been brought to that schema. The repository's `OrderTimeline.jsx` currently performs wallet balance updates and transaction/order status writes from the browser instead of exclusively calling a trusted backend operation. This must be replaced before real money is involved.

The repository SQL includes a deposit-recording function explicitly labelled as a simulation placeholder. A simulated deposit must never be reachable by an ordinary authenticated customer in production.

## Eversend Platform API facts confirmed from current public Eversend material

The current Platform API pages describe a newer unified API, distinct from the older Merchant API reference:

- Payout endpoint: `POST /v1/payouts`.
- Uganda mobile money rail identifiers shown publicly: `mtn_momo` and `airtel_money`.
- Uganda payout coverage includes MTN MoMo, Airtel Money, and bank transfer.
- Mobile money recipient is represented as an international phone number.
- Public examples use `Authorization: Bearer sk_test_...` / `sk_live_...` credentials, not the legacy `clientId/clientSecret -> /v1/auth/token` flow.
- Payout lifecycle is asynchronous; the create response is not proof of settlement. Use signed webhooks and/or authenticated status lookup.
- Platform material describes idempotency keys, quotes, sandbox and production keys.
- Collections are described under `POST /v1/collections`, with lifecycle events and idempotency.

Official public references:
- https://eversend.co/platform/guides/integrate-mobile-money-payouts
- https://eversend.co/platform/coverage/uganda
- https://eversend.co/platform/rails/airtel-money
- https://eversend.co/infra/payouts
- https://eversend.co/infra/collections

## Remaining account-specific verification gates

Bwanika has confirmed that Peter's account has the new API enabled. Before implementing calls against Peter's account, confirm in the account's new API section (without sharing secrets in chat):

1. Whether the available credential is a Platform API `sk_test_` / `sk_live_` key, rather than legacy `clientId/clientSecret`.
2. Exact account-specific base URL and environment selection.
3. Exact request schema for Uganda collections, payout quotes, MTN, Airtel and Ugandan bank payouts.
4. Exact bank rail identifier and beneficiary/account validation request.
5. Exact idempotency header name and quote expiry/commit sequence.
6. Exact webhook registration and signature verification scheme for Platform API events.
7. Whether Peter's merchant account is approved for both collections and payouts on all three Uganda rails.

Do not paste API keys, client secrets, webhook secrets, OTPs, or full bank account details into GitHub or chat. Store credentials only in Supabase Edge Function secrets after the API contract is confirmed.

## Required remediation order

1. Reconcile the live BlindPay schema with the intended repository schema; do not assume the README SQL was deployed.
2. Replace browser-side financial writes with server-side, atomic ledger operations.
3. Add immutable payment, payout, and webhook event records with unique provider references and idempotency.
4. Remove broad RLS policies and define least-privilege policies for each user role; service-only financial state transitions must not be callable by ordinary users.
5. Build Eversend Platform API adapters using only the confirmed account contract.
6. Connect verified Eversend webhooks to BlindPay's ledger and reconcile ambiguous timeouts by provider reference before retrying.
7. Test in sandbox, including duplicate requests, invalid signatures, amount mismatches, failures, reversals, refunds and disputes.
8. Only then schedule a controlled production test with Peter's explicit approval.

## Actions not taken

- No production SQL or RLS policy was changed.
- No database migration was applied.
- No Edge Function was deployed.
- No Eversend API request was sent.
- No real collection or payout was initiated.
- No credentials or secrets were copied into source control.

## Detailed RLS findings from live policy inspection

### Gighub
- `public.orders`: policy `allow all`, role `public`, command `ALL`, predicate `true`. This allows unauthenticated and authenticated callers to read/write every row.
- `public.transactions`: same unrestricted `allow all` policy. This is a direct financial integrity risk.
- `public.services`: unrestricted `Allow all` policy exists in addition to read/insert policies.
- `public.payments`: RLS is enabled and no policy exists. Ordinary clients cannot access rows under RLS; trusted service-role functions can. Keep this server-only until a carefully scoped participant read policy is designed.
- `public.wallets`: authenticated users can create and read their own wallet rows; no client update policy was found. Wallet balance changes must remain server-side.
- `public.jobs`: clients can create jobs; both client and provider can update the full row. The current policy does not restrict which columns either party can change, so a user can potentially alter `agreed_amount` or `status` through direct table updates.
- `public.provider_categories`: policy named "Users manage their provider categories" has `USING true` and `WITH CHECK true`, so it is not scoped to the current user.
- Other non-payment policies (profiles, reviews, messages, conversations, verifications) need a separate product-wide review; this audit does not attempt to rewrite them.

### BlindPay
- `public.notifications`: unrestricted `Allow all access` policy for `public`.
- `public.orders`: users can insert, update and read rows where `user_id = auth.uid()`. Client-side updates to `status` and `amount` are still inappropriate for an escrow ledger.
- `public.transactions`: users can insert and read rows where `user_id = auth.uid()`. Client-created transaction records must not be treated as proof of funds or a ledger movement.
- `public.wallets`: users can insert and read their own wallet rows. There is no locked-balance field in the live table, and balance writes must not be client-controlled.
- `public.disputes`: users can insert and read their own disputes.
- The live schema contains no separate escrow ledger or immutable provider webhook-event table in the inspected tables.

## Immediate security remediation design (migration draft only)

1. Remove unrestricted Gighub `orders` and `transactions` policies. Replace with authenticated participant-only SELECT policies; all financial INSERT/UPDATE/DELETE operations should go through trusted Edge Functions until the ledger migration is complete.
2. Remove Gighub `services` unrestricted ALL policy and retain explicit public SELECT plus separately scoped authenticated write policies after auditing the service ownership columns.
3. Remove the broad Gighub `provider_categories` policy and replace it with a profile-owner predicate once the table's ownership key is verified.
4. Keep Gighub `payments` server-only until safe participant reads are implemented.
5. For BlindPay, remove unrestricted notification access and scope notifications to their owner.
6. Remove client INSERT/UPDATE policies from BlindPay financial `orders`, `transactions` and `wallets`. Replace them with read-only participant policies where the live columns support it; all state changes and ledger postings must be service-only.
7. Add an append-only ledger and webhook inbox with unique provider event IDs and idempotency keys. Use database transactions/RPCs to post paired ledger entries atomically.
8. Do not apply these changes blindly to production: first inventory every frontend query/mutation, write migration tests against a restored copy, and stage a rollback plan.

