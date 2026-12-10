# RukaPay sandbox smoke test

This is an isolated integration smoke test. It does not write to `payments`, `transactions`, `wallets`, or `jobs`, and it never calls a production RukaPay endpoint.

## Functions

- `rukapay-sandbox-collection`: requires a signed-in Supabase user, validates the UGX amount, Ugandan phone number and MNO, then calls only RukaPay's documented sandbox collection endpoint.
- `rukapay-sandbox-webhook`: receives the sandbox callback and re-queries transaction status from RukaPay using the server-side API key. It deliberately does not update application or wallet state.

## Required Supabase Edge Function secrets

Set these only in the Gighub Supabase project (never in Vite variables or frontend source):

- `RUKAPAY_SANDBOX_API_KEY` — sandbox key supplied by RukaPay.
- `RUKAPAY_PARTNER_BEARER_TOKEN` — optional; set only if RukaPay confirms the account uses `API_KEY_AND_TOKEN`.
- `APP_ORIGIN` — optional frontend origin for CORS.

The callback URL is built from `SUPABASE_URL` and points to the deployed `rukapay-sandbox-webhook` function.

## Deploy and test after RukaPay issues credentials

1. Confirm RukaPay's partner authentication mode and obtain the sandbox key.
2. Set the secrets above in the Gighub Supabase project.
3. Deploy both functions with JWT verification enabled for the collection function and disabled for the provider callback only.
4. Invoke `rukapay-sandbox-collection` from an authenticated Gighub session with:
   ```json
   {
     "amount": 50000,
     "phoneNumber": "256700000000",
     "mnoProvider": "MTN",
     "narration": "Gighub sandbox test"
   }
   ```
5. Confirm RukaPay returns a transaction identifier/reference and delivers a callback.
6. Confirm the callback handler can query the provider's status by partnerReference.

## Safety boundary

This smoke test is not the production checkout or escrow implementation. It does not mark jobs funded, credit wallets, release funds, or write to application payment tables. The next phase requires a separate sandbox payment record and an agreed source of truth between Gighub and BlindPay. Do not switch to production URLs or live credentials in these functions.
