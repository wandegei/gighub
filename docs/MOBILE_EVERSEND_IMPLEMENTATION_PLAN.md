# Gighub Android + Eversend implementation plan

## Agreed product direction
- Ship one Gighub Android application.
- BlindPay remains an internal backend payment/escrow orchestration service; end users do not install a separate BlindPay app.
- Eversend is the selected production payment provider, subject to merchant confirmation of enabled products, settlement, marketplace use and payout permissions.
- Provider withdrawals: Uganda mobile money (MTN/Airtel) as the primary route, with bank transfer as an alternative.
- Do not introduce RukaPay or Flutterwave into the new implementation.

## Repository audit (11 December 2026)
### Gighub
- Repository: wandegei/gighub
- Stack: React 18, Vite 6, React Router 6, Supabase JS.
- Existing marketplace features include public pages, login/signup, jobs, provider profiles, messaging, notifications, dashboard, wallet and job detail.
- No Capacitor dependency/configuration or Android project exists on main.
- Existing PWA manifest is branded with legacy Mikono values and needs Gighub metadata.
- Current wallet and job detail code contains browser-side wallet balance updates and direct transaction/job status writes. These must not be used as the production payment/escrow authority.
- Main still contains a legacy Flutterwave function; it must not be merged into or used by the new payment flow. Preserve historical records for audit; retire old payment initiation paths deliberately after reviewing production usage.

### BlindPay
- Repository: gighubtechnologies/blindpay
- Stack: React 18, Vite 6, Supabase JS.
- Has orders, wallets, transactions, escrow-master wallet model, approvals, disputes, KYC and audit logs.
- README describes the current code as an orchestration prototype/foundation, not a connected live payment processor.
- Its current public schema has orders, wallets and transactions, but no verified Gighub-job mapping or Eversend settlement reconciliation contract.
- BlindPay has a separate Supabase project/configuration. No production Eversend integration has been verified.

## Confirmed Eversend production API details
- Token: GET https://api.eversend.co/v1/auth/token with clientId and clientSecret headers; documented success response contains status and token.
- Uganda mobile money collection: POST https://api.eversend.co/v1/collections/momo. Required body fields: phone, amount, country=UG, currency=UGX. transactionRef is optional but should always be supplied by Gighub. The otp object is optional only when the merchant account is whitelisted for phone verification bypass.
- Collection fees: POST https://api.eversend.co/v1/collections/fees with method=momo or bank, currency=UGX and amount.
- Payout quotation: POST https://api.eversend.co/v1/payouts/quotation with sourceWallet, amount, type=momo|bank, destinationCountry=UG, destinationCurrency=UGX and amountType=SOURCE|DESTINATION.
- Non-beneficiary mobile-money payout: POST https://api.eversend.co/v1/payouts with quotation token, phoneNumber, firstName, lastName, country=UG and transactionRef.
- Non-beneficiary bank payout: POST https://api.eversend.co/v1/payouts with quotation token and recipient bank fields (bankName, bankAccountName, bankCode, bankAccountNumber, country, phoneNumber, firstName and transactionRef as specified by the endpoint docs).
- Transaction lookup: GET https://api.eversend.co/v1/transactions; use the documented filters and the unique transaction reference for reconciliation.
- Webhooks: Eversend documents X-Eversend-Signature as HMAC-SHA512 of the raw request body using the webhook signing secret. Verify using constant-time comparison and make webhook processing idempotent.
- Eversend requires HTTPS for API requests. Peter's currently configured webhook URL uses HTTP and must be replaced with a secure HTTPS endpoint before relying on notifications.

## Target architecture
1. Gighub Android app (Capacitor wrapper around the existing React app).
2. Gighub Supabase project handles Gighub authentication, jobs, participants and payment initiation requests.
3. Server-side functions validate the authenticated user, job ownership, canonical amount, currency and idempotency before creating a pending payment.
4. BlindPay owns the authoritative escrow/payment ledger and state transitions, with a clearly defined authenticated service-to-service integration from Gighub. Do not duplicate spendable balances between projects.
5. Eversend is called only from trusted server-side functions. API credentials never enter client-exposed Vite environment variables or the Android bundle.
6. Provider webhooks are verified against the raw body and reconciled to the matching Eversend transaction reference before BlindPay records a deposit or payout as confirmed.
7. Provider payout is available only after the job is marked completed through an authorised workflow and BlindPay confirms that the escrowed amount is releasable. The browser cannot release funds or set payout status.

## Work sequence
1. Confirm Eversend merchant account is enabled for Uganda mobile-money collections and payouts to MTN/Airtel, and confirm bank payout availability, merchant limits, fees, settlement timing, OTP whitelist status, refunds/reversals, and marketplace/escrow restrictions.
2. Map Gighub user/job IDs to BlindPay order/customer references; agree one authoritative ledger and an authenticated service-to-service contract.
3. Add provider-neutral payment/payout references, idempotency keys and webhook event records through reviewed migrations. Preserve legacy Flutterwave columns/data for audit.
4. Implement Eversend token handling, fee quote, collection, payout quote, mobile-money payout, bank payout, transaction status lookup and signed webhook handler as server-side functions.
5. Add an explicit administrative release approval and prevent duplicate payout execution; store payout state as pending until verified webhook or transaction lookup confirms success.
6. Replace unsafe browser-side wallet/payment state changes with server-authorised operations.
7. Add Capacitor to Gighub, configure Android app ID/name/icons/splash/status/navigation and deep links; preserve responsive web deployment.
8. Build Android debug/internal-test package and verify login, signup, navigation, file uploads, camera/permissions if needed, push notifications strategy and payment return/deep-link behavior.
9. Run end-to-end controlled tests and security review. Only then consider real-money production traffic and Play Store release.

## Release gates
- Production API integration code may be prepared, but do not trigger a real collection or payout during development.
- No real-money payments until Eversend approves the business and confirms the proposed marketplace/escrow flow in writing.
- No claim of legal escrow/custody based solely on an internal BlindPay ledger.
- No production wallet balance updates from the browser.
- No provider secret in client-side code or GitHub.
- No Google Play production submission until Android testing, privacy disclosures, account ownership, signing and policy checks are complete.

## Current blockers
- Eversend's documentation confirms endpoint shapes, but Peter's account's enabled Uganda MTN/Airtel payout routes, bank route, transaction limits, OTP whitelist and marketplace/escrow approval still need confirmation.
- Need confirm the exact merchant settlement/wallet source currency and available balance policy for payouts.
- Peter's existing webhook endpoint is plain HTTP; a trusted HTTPS endpoint is required.
- Need agree the service-to-service contract and canonical escrow ledger between Gighub and BlindPay before implementing release.
- Existing Gighub payments table only has a limited pending/successful/failed status and legacy flw_tx_id; schema hardening is required for payout lifecycle and webhook idempotency.

## Eversend API product/version — corrected after dashboard review

Peter's dashboard explicitly shows Developers v1, base URL https://api.eversend.co/v1, Client ID / Client Secret authentication and the matching Developers webhook settings. The account transaction history supplied by the account operator shows prior successful UGX mobile-money collections and a UGX payout. The integration target for this account is therefore the documented Developers v1 contract, not the separate Eversend Platform API. Do not mix Platform API key formats, unified routes, rail payloads or webhook rules into this integration.

Official Developers v1 references:
- API overview: https://eversend.readme.io/reference/api-overview
- Authentication: https://eversend.readme.io/reference/authentication-1
- Mobile-money collection: https://eversend.readme.io/reference/mobile-money-collection
- Payout quotation: https://eversend.readme.io/reference/create-payout-quotation
- Webhooks: https://eversend.readme.io/reference/webhooks

The credentials previously pasted in chat have been rotated, according to the account operator. Store replacement values only as Supabase Edge Function secrets. Sandbox/test credentials have not been identified; confirm whether test mode exists and whether the account requires OTP phone verification for collections. Exact enabled Uganda routes, bank coverage, limits, fees, settlement timing, refunds/reversals and marketplace/escrow permission still require confirmation.

