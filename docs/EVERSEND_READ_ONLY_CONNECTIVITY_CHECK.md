# Eversend read-only account check

Function: `eversend-account-check`

This function is intentionally read-only. It:
1. Authenticates with the Eversend Developers v1 token endpoint.
2. Calls GET /v1/wallets.
3. Returns only the provider HTTP status, wallet count and currency codes.
4. Never returns balances, tokens, credential values or raw provider payloads.
5. Never creates a collection, payout, quote or transfer.

## Required Supabase Edge Function secrets

Set these in the Gighub Supabase project (project ref: cwvfozdugyzkzalbrhpo), under Edge Functions secrets:

- `EVERSEND_CLIENT_ID`: the account's Client ID.
- `EVERSEND_CLIENT_SECRET`: the newly rotated Client Secret.
- `EVERSEND_DIAGNOSTIC_KEY`: generate a long random value (at least 32 random bytes); keep it private and use it only to call this diagnostic.
 
Do not put any of these in Vite `VITE_*` variables, frontend code, Android resources, GitHub or chat.

## Deployment gate

Do not deploy until the three secrets have been added to the Gighub Supabase project. Deploy with JWT verification disabled only because this endpoint authenticates using its own high-entropy diagnostic header; never expose the diagnostic key to browser code. Invoke it manually from a trusted server-side client or a secure API client, not from the Gighub app.

After a successful check, rotate or remove `EVERSEND_DIAGNOSTIC_KEY` and disable/delete this diagnostic function. This endpoint is for a one-time connectivity check, not a permanent user-facing API.

## Safety

This endpoint performs GET requests only. It does not use the Eversend webhook secret and does not move money. A successful wallet read confirms API connectivity, not collection/payout entitlement or escrow approval.
