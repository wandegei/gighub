# Gighub mobile store release readiness

Status: release planning and source audit. This document does not claim that Android or iOS builds are ready for store submission.

## Current repository audit (2026-12-12)

### Mobile foundation
- The app is a React + Vite web application.
- `capacitor.config.ts` exists with app ID `ug.co.gighubtechnologies.gighub`, app name `Gighub`, and web output directory `dist`.
- The default `package.json` does not declare `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, or `@capacitor/ios`, and has no Capacitor platform scripts.
- No Android Gradle project or iOS Xcode project is present in the repository.
- `index.html` references `/manifest.json`, while `public/site.webmanifest` still contains the old display names `MyWebSite` and `MySite`. The root `manifest.json` has Gighub branding, but icon references need to be reconciled with actual public assets.
- Native app icons, splash assets, signing configuration, deep links, and native lifecycle integration are not yet verified.

### Product, identity and policy
- The login screen describes the product as “Mikono Gigs”, while the mobile app configuration and domain branding use “Gighub”. The privacy policy and terms also refer to “Mikono Skills”. Product naming and legal-entity/operator details must be made consistent.
- The current privacy policy is a short generic template. It does not identify the operator/data controller, contact details consistently, purposes/legal bases, retention, recipients/processors, international transfers, security incident process, or a sufficiently clear data-subject request process.
- The current terms claim payments are held in escrow until work completion, but the live financial architecture is not yet ready to provide that promise. Do not publish this claim as a live feature until the complete payment and release path is proven.
- Account deletion is not yet evidenced as a user-accessible end-to-end flow. The data deletion process must preserve legally required financial/audit records while removing or anonymising eligible personal data.
- The app includes jobs, provider listings, messages, reviews and user content. Reporting, blocking, moderation, abuse response and content-removal workflows need verification before submission.
- Public support details and the public privacy policy URL need owner verification and a production availability check.

### Critical application/security findings
- The inspected `src/lib/AuthContext.jsx` does not provide `isLoadingPublicSettings` or `authError`, although `src/App.jsx` reads those values. The current top-level routing/authentication contract is inconsistent and must be repaired and tested before release.
- `src/pages/JobDetail.jsx` on the default branch contains browser-side wallet balance changes, job status transitions, transaction inserts and a “Payment released to provider” success message. Draft PR #7 removes the legacy Flutterwave call and disables browser-side funding/release actions on a separate feature branch. It is not merged or build-tested; remaining job lifecycle transitions still need server-side authorisation.
- `src/pages/JobDetail.jsx` also contains a legacy Flutterwave payment invocation. This conflicts with the agreed Eversend/BlindPay architecture and must be removed or formally isolated before release.
- `src/pages/DashboardOrders.jsx` directly updates order approvals/rejections and creates orders from the browser. Authoritative workflow transitions must be validated server-side; database RLS must not be treated as a substitute for business-state validation.
- `src/pages/AdminDashboard.jsx` performs admin checks in the browser and writes user/service moderation fields directly. Server-side authorisation and audited moderation operations must be verified independently.
- The Gighub production schema previously audited has broad RLS policies on several tables. Policy tightening requires mapping every real access pattern and testing with separate customer, provider and admin identities; do not apply blanket policies or repo schema wholesale.
- BlindPay's live schema was previously found to be materially different from its repository schema. Do not apply the repository schema wholesale to production.
- BlindPay repository SQL contains a deposit-simulation RPC that can mark an order funded without a real provider settlement. It must never be exposed to ordinary authenticated users or used in production as a real payment confirmation. Review function grants and replace the simulation with verified provider reconciliation.
- The current Eversend webhook inbox PR is draft-only. Its SQL is not applied, its Edge Function is not deployed, and its signature contract still needs confirmation against the account's actual Eversend Developers v1 configuration. The reported webhook secret has not been independently verified by the connector.
- Gighub wallet deposit and withdrawal controls are currently fail-closed. That is intentional; do not enable them until BlindPay ledger, Eversend reconciliation, idempotency and payout controls are complete.

## Work required before store submission

### 1. Repair and verify product journeys
- Establish one canonical profile, role and identity model across Gighub and BlindPay.
- Verify sign-up, email confirmation, login, logout, password recovery, session expiry, profile completion and account deletion.
- Test client and provider onboarding, job posting, discovery/search, proposals/orders, messaging, file upload/download, notifications, reviews, disputes, support and moderation.
- Verify role permissions server-side; direct URL access must not bypass customer/provider/admin boundaries.
- Verify empty states, loading/error states, offline/poor-network recovery, pagination and duplicate-submit handling.
- Verify that private work files and identity/KYC documents use private storage, short-lived authorised access and least-privilege policies.

### 2. Capacitor/native projects
- Pin compatible Capacitor package versions and update the lockfile using the package manager.
- Add Android and iOS platforms and commit generated native projects.
- Configure Android application ID and iOS bundle identifier consistently.
- Configure app icons, launch/splash assets, status bar, safe areas, keyboard behavior, deep links, universal/app links and app URL handling.
- Verify authentication redirects, file uploads, notifications (if used), camera/location permissions (only if required), and external links in native WebViews.
- Build Android App Bundle (AAB) and iOS archive on supported native build environments.
- Test on physical Android and iPhone devices and supported OS versions.

### 3. Payments and escrow release gate
- Keep Eversend collection and payout operations disabled until the account's exact API product, endpoint contract, webhook contract, approved test process, Uganda payment rails, fees, limits and settlement/reversal behavior are confirmed.
- Complete BlindPay's authoritative double-entry ledger and release workflow before enabling deposits, escrow funding, or payouts.
- Verify webhook signatures, idempotency, authenticated transaction lookup/reconciliation, duplicate and replay handling, failure/reversal handling, and audit trails.
- Require verified beneficiary ownership, approved job completion, dispute/freeze checks, sufficient escrow and idempotent payout execution.
- Never mark a job funded or a provider paid based solely on a browser response, provider acceptance response, or an unverified webhook.
- Do not run live-money tests without explicit approval and a provider-approved controlled test process.

### 4. Privacy, compliance and store policy
- Publish an accurate, product-specific privacy policy and terms on the Gighub domain, reviewed by the responsible operator/legal adviser.
- Complete Google Play Data safety and Apple App Privacy disclosures based on actual SDK/network behavior and processor contracts.
- Provide account deletion initiation inside the app and a public web deletion route where required; define retention exceptions and user confirmation.
- Complete store title, descriptions, category, age rating, screenshots, feature graphic, app icon and review instructions.
- Verify user-generated-content moderation, reporting/blocking, abuse response, support availability and content rules.
- Review marketplace/payment wording, consumer disclosures, tax/fee information and local legal obligations for the Uganda launch market.

### 5. Release verification
- Run lint, typecheck, unit/integration/security tests, production web build, Android debug/release builds, and iOS archive validation.
- Test on physical Android and iPhone devices, including login/logout, navigation, app resume, offline/poor network, deep links, keyboard, file uploads and payment-disabled states.
- Complete internal testing, store review, staged rollout, crash monitoring and incident-response readiness before public release.

## Safety and deployment status
- No production Supabase schema, data, or secrets were changed by this audit.
- No production Vercel deployment was made.
- No live Eversend collection, payout, or wallet transfer was initiated.
- No Apple or Google store submission was made.
- Native project generation and package installation are not yet complete.
- Findings above are source-level audit findings; they still require automated tests and controlled role-based verification before being considered fully remediated.
- No CI workflow was visible in the repository root audit, and no lint/build result has been obtained for the draft changes. Add automated CI and require green checks before merging release/security PRs.
- Draft PR #7: https://github.com/wandegei/gighub/pull/7 (fail-closed removal of legacy Flutterwave and browser-side wallet funding/release).
