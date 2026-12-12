# Production RLS Findings — 2026-12-12

This document records a read-only inspection of the live Gighub and BlindPay Supabase projects. No database schema, policy, data, function, or secret was changed during this inspection.

## Gighub project

Project: `cwvfozdugyzkzalbrhpo`

All inspected tables have RLS enabled, but several permissive policies defeat the intended protections:

| Table | Policy | Risk |
|---|---|---|
| `orders` | `allow all`, ALL, public, USING true | Anonymous/public users can read and mutate all order rows. |
| `transactions` | `allow all`, ALL, public, USING true | Public users can read and mutate financial transaction rows. |
| `services` | `Allow all`, ALL, public, USING true | Public users can create, alter, and delete service listings. |
| `provider_categories` | authenticated ALL with USING/WITH CHECK true | Any signed-in user can manage any provider's category rows. |
| `jobs` | participant UPDATE with no WITH CHECK | Participants can update the row without a restrictive post-update check; status and agreed amount are not protected by column-level rules. |
| `profiles` | Admin full access checks JWT `role` claim | Authorization must not rely on user-editable metadata claims. Review trusted app metadata or a server-controlled role source. |

Additional observations:
- `payments` has RLS enabled but no policy was returned; ordinary client access is therefore blocked. Keep payment writes server-side.
- `wallets` currently has owner-scoped SELECT/INSERT policies and no client UPDATE policy in the inspected policy list. Keep all balance mutations server-side.
- `payments.status` is constrained to the legacy values `pending`, `successful`, and `failed`; `flw_tx_id` remains a legacy Flutterwave column. Do not deploy a new provider integration by assuming these columns are a complete payment contract.

## BlindPay project

Project: `jnsbqszlefvatxlaxnvm`

- `notifications` has an ALL policy for public with an unrestricted predicate.
- `orders` and `transactions` allow users to insert their own rows directly from a client. This is not acceptable for authoritative escrow/payment state.
- `orders` UPDATE is owner-scoped but has no WITH CHECK expression; users may be able to reassign ownership through an update.
- `wallets` allows user-owned inserts. Wallet creation should be controlled by trusted backend logic where it represents a financial account.
- `disputes` has user-scoped insert/read policies; review whether users should be able to set arbitrary dispute status fields.

## Required implementation direction

1. Do not apply broad policy changes until frontend reads/writes and expected public catalogue access have been inventoried.
2. Move order funding, payment status, escrow locking/release/refund, wallet balance, and transaction creation to server-only functions or database routines with narrowly scoped grants.
3. Verify provider webhooks cryptographically using the exact Eversend account/API contract. Never treat a successful API submission or redirect as settled funds.
4. Make financial transitions idempotent and record immutable provider references and an audit trail.
5. Add participant-scoped SELECT policies and carefully scoped non-financial updates. Use explicit `TO authenticated` and ownership predicates; include both USING and WITH CHECK for UPDATE.
6. Do not use user-editable JWT metadata as an admin authorization source.
7. Prepare migrations on a development project/branch, run security advisors and integration tests, then schedule reviewed production rollout with backups.

## Explicitly not done

- No production RLS policy was changed.
- No live payment or payout was attempted.
- No provider credentials or secrets were read into this document.
- No claim is made that either system is currently safe for live escrow.
