# Gighub Android + Eversend implementation plan

## Agreed product direction
- Ship one Gighub Android application.
- BlindPay remains an internal backend payment/escrow orchestration service; end users do not install a separate BlindPay app.
- Eversend is the proposed external payment provider, subject to merchant API approval and confirmation of collection, payout, settlement, and escrow-compatible arrangements.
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
- README explicitly describes the current code as an orchestration prototype/foundation, not a connected live payment processor.
- Schema includes a deposit-recording RPC described as a simulation placeholder to be replaced by provider webhook processing.
- BlindPay has a separate Supabase project/configuration. No production Eversend integration has been verified in the repository.

## Target architecture
1. Gighub Android app (Capacitor wrapper around the existing React app).
2. Gighub Supabase project handles Gighub authentication, jobs, participants and payment initiation requests.
3. Server-side functions validate the authenticated user, job ownership, canonical amount, currency and idempotency before creating a pending payment.
4. BlindPay owns the authoritative escrow/payment ledger and state transitions, with a clearly defined service-to-service integration from Gighub.
5. Eversend is called only from trusted server-side functions. API credentials never enter client-exposed Vite environment variables or the Android bundle.
6. Provider webhooks/notifications are verified and reconciled server-side before BlindPay records a deposit as confirmed.
7. Payout/release occurs only after authorised job completion and provider/merchant permissions are confirmed.

## Work sequence
1. Confirm Eversend merchant API onboarding, sandbox credentials, IP allowlisting, supported Uganda collection/payout methods, webhook signing, fees, settlement timing, reversals/refunds and marketplace/escrow restrictions.
2. Map Gighub user/job IDs to BlindPay order/customer references; agree one authoritative ledger and avoid duplicate balances.
3. Add Capacitor to Gighub, configure Android app ID/name/icons/splash/status/navigation and deep links; preserve responsive web deployment.
4. Build Android debug/internal-test package and verify login, signup, navigation, file uploads, camera/permissions if needed, push notifications strategy and payment return/deep-link behavior.
5. Implement Eversend sandbox collection and payout flows server-side, plus webhook verification, idempotency, status polling and reconciliation.
6. Replace unsafe browser-side wallet/payment state changes with server-authorised operations.
7. Run end-to-end sandbox tests, security review, then prepare Play Store listing and signed Android App Bundle.

## Release gates
- No real-money payments until Eversend approves the business and confirms the proposed flow in writing.
- No claim of legal escrow/custody based solely on an internal BlindPay ledger.
- No production wallet balance updates from the browser.
- No provider secret in client-side code.
- No Google Play production submission until Android testing, privacy disclosures, account ownership, signing and policy checks are complete.

## Current blockers
- Eversend merchant API credentials and sandbox access have not been supplied/verified.
- Need confirmation of Eversend's Ugandan MTN/Airtel collection and payout coverage for this merchant.
- Need confirmation of the legal business/merchant account that will contract with Eversend.
- Need agree the service-to-service contract between Gighub and BlindPay and which project owns the canonical payment ledger.