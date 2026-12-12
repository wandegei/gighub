# Eversend account verification — 12 December 2026

## Evidence reviewed

The developer dashboard supplied by the account operator shows:
- Developers v1 page linking to the Eversend API Reference at https://eversend.readme.io/.
- API base URL https://api.eversend.co/v1.
- Client ID / Client Secret authentication.
- Webhook endpoint and signing-secret settings.
- IP whitelist configuration.

The business dashboard transaction history supplied for this account shows successful UGX mobile-money collections and a successful UGX payout, alongside some failed collection attempts. The wallet summary shows a UGX balance. This confirms that the business account has previously processed collections and payouts in UGX. It does not, by itself, prove which API calls or channels were used for those transactions, or that every payout rail is enabled for API use.

## API product selection

For the integration currently being prepared against this account, use the **Developers v1 / Eversend API Reference** contract:
- Base URL: https://api.eversend.co/v1
- Authentication: GET /auth/token using the account's clientId and clientSecret headers; use the returned bearer token.
- Uganda mobile-money collection: POST /collections/momo.
- Payout flow: POST /payouts/quotation followed by POST /payouts.
- Webhook verification: HMAC-SHA512 over the exact raw request body, compared with X-Eversend-Signature, using the account's webhook signing secret.

Relevant official references:
- API overview: https://eversend.readme.io/reference/api-overview
- Authentication: https://eversend.readme.io/reference/authentication-1
- Mobile-money collection: https://eversend.readme.io/reference/mobile-money-collection
- Webhooks: https://eversend.readme.io/reference/webhooks

The separate Eversend Platform pages (https://eversend.co/platform/apis) describe a different API product and must not be mixed into this account's Developers v1 implementation. In particular, do not mix the Platform API's rail-based payloads or test/live key format with the Developers v1 clientId/clientSecret flow.

## Security and environment status

- The dashboard credentials and webhook signing secret were pasted into a chat. Treat all three values as compromised and rotate them in the dashboard before any API test or production configuration. Never commit credentials to GitHub or put them in Vite/Android client variables.
- The dashboard screenshot does not show a sandbox selector or test credentials. Sandbox availability for this account is therefore **not yet confirmed**. Do not infer that historical successful transactions mean a sandbox exists.
- The existing webhook target was confirmed by the account operator as belonging to an old project that is no longer running. It can be replaced after a new HTTPS webhook endpoint is implemented, deployed and tested.
- The current webhook target uses plain HTTP and must not be reused for production.
- The displayed IP whitelist contains a server address. Do not assume that address is the current Gighub backend. Confirm the actual egress IP of the deployed server before changing the whitelist.

## Safe implementation sequence

1. Rotate the exposed Client Secret and webhook signing secret.
2. Confirm whether Eversend can issue test credentials or provide a test mode for this Developers v1 account. If no sandbox exists, request a written test procedure and do not use real customer money as a test.
3. Implement and deploy a new HTTPS webhook receiver; verify the raw-body HMAC-SHA512 signature and process events idempotently.
4. Confirm the exact collection and payout payloads, fees, limits, OTP/phone-verification requirements, supported Uganda payout methods and bank coverage against the account's enabled products.
5. Run non-financial authentication and read-only checks first. Do not initiate a real collection or payout without explicit authorization and a controlled test plan.
6. Only after the new webhook is live and verified, replace the obsolete webhook URL in the Eversend dashboard.

## Not yet done

- No API request has been made with this account's credentials.
- No collection or payout has been initiated.
- No webhook URL, signing secret, IP whitelist, wallet or transaction setting has been changed.
- No live credential has been stored in GitHub or deployed.
