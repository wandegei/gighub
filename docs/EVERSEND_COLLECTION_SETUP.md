# Eversend Developers v1 — account integration

Status: Peter's dashboard confirms that this account uses Developers v1 / Eversend API Reference v1.0. This corrects the earlier assumption that the dashboard credentials belonged to the newer Eversend Platform API.

## Confirmed from the dashboard

- API product: Developers v1.
- Base URL: https://api.eversend.co/v1.
- Authentication: Client ID + Client Secret exchanged for a bearer token.
- Webhook settings: endpoint URL + signing secret.
- IP whitelist setting is available.
- Account transaction history shows successful UGX mobile-money collections and a successful UGX payout. This confirms prior account activity, not every possible API entitlement.

## Documented API flows

### Authentication
GET https://api.eversend.co/v1/auth/token
Headers: clientId and clientSecret.
The response contains a token used as Authorization: Bearer <token>.

### Uganda mobile-money collection
POST https://api.eversend.co/v1/collections/momo
Required body fields: phone (international format), amount, country=UG, currency=UGX.
Optional fields include customer and transactionRef.
The OTP object is optional only under Eversend's documented account conditions. Confirm whether Peter's account requires phone verification or has been whitelisted before enabling collections.

### Payouts
First request a quote:
POST https://api.eversend.co/v1/payouts/quotation
Required fields include sourceWallet, amount, type (momo or bank), destinationCountry, destinationCurrency and amountType.
Then submit the returned quote token to POST https://api.eversend.co/v1/payouts with the beneficiary fields required for the selected payout type.
Mobile-money and bank payout bodies differ. Retrieve supported countries/banks and bank codes from Eversend; do not accept arbitrary bank codes from clients.

### Webhooks
- Configure the URL in Settings > Developers.
- Verify X-Eversend-Signature as HMAC-SHA512 of the exact raw request body using the webhook signing secret.
- Compare signatures in constant time.
- Reject invalid signatures.
- Process valid events idempotently and reconcile transactionRef / transactionId.
- Return a 2xx acknowledgement for valid events.

## Do not mix API products

The separate Eversend Platform API at https://eversend.co/platform/apis is a different API surface. Do not mix its key format, unified collection/payout endpoints, rail payloads or webhook rules with Peter's Developers v1 integration.

## Credentials and security

The Client Secret and webhook signing secret previously pasted in chat have been rotated, as confirmed by the account operator. Do not use the exposed values. Store the replacements only in Supabase Edge Function secrets:
- EVERSEND_CLIENT_ID
- EVERSEND_CLIENT_SECRET
- EVERSEND_WEBHOOK_SECRET

Never put credentials in Vite variables, frontend code, Android resources, GitHub, logs or chat.

## Status and safe next steps

- Dashboard product and API base URL confirmed.
- Prior successful UGX collection and payout activity observed.
- Credential rotation reported complete.
- Sandbox/test credentials have not been identified. Do not assume sandbox exists.
- The old webhook URL belongs to a discontinued project. Replace it only after the new HTTPS receiver is deployed and verified.
- No API request has been made using rotated credentials.
- No collection or payout has been initiated.
- No webhook setting, IP whitelist or database schema has been changed.

Next:
1. Add rotated credentials to Supabase Edge Function secrets.
2. Confirm sandbox/test availability and collection OTP requirements with Eversend.
3. Build a read-only authentication and wallet/transaction check first.
4. Implement an HTTPS webhook receiver with HMAC-SHA512 verification and durable idempotent event storage.
5. Review RLS and BlindPay's server-side escrow contract before mutating payment or balance state.
6. Test in an Eversend-approved non-production environment. If no sandbox exists, request an approved test procedure; do not use customer funds for developer testing.
7. Replace the obsolete webhook URL only after the new endpoint is live and verified.
8. Enable collections/payouts only after confirming fees, limits, supported Uganda routes, settlement, reversals and marketplace/escrow permission.
