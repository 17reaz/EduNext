# EduNex SaaS Billing

## Separation from school accounts

Platform subscription billing is separate from a school's own student fee collection and expense accounting. The SaaS billing data lives in the `platform` schema.

## Current data model

- `platform.subscription_plans`: configurable plan catalogue. The `features` JSONB shape is:
  - `limits.students`: maximum student records; `0` means unlimited.
  - `limits.staff`: maximum staff records; `0` means unlimited.
  - `limits.storage_mb`: planned storage quota; `0` means unlimited.
  - `modules`: list of enabled module keys, or `["*"]` for all modules.
- `platform.subscriptions`: one historical row per subscription period. Renewals create a new row and mark the previous row `superseded`.
- `platform.billing_transactions`: school-submitted renewal requests and their payment review state.
- `platform.platform_admins`: explicit allow-list of EduNex platform administrator Auth user IDs.

## Default trial

The migration seeds a `Free Trial` plan with unlimited student/staff/storage limits and all modules enabled. Existing schools without a subscription receive this trial plan with no expiry (grandfathered). New schools receive a 30-day trial subscription automatically.

## Payment workflow

1. A school member opens **ACL & System → SaaS Subscription**.
2. They select an active plan, choose a valid term (1/3/6/12 months depending on plan cycle), and submit payment method/reference.
3. `platform.request_renewal` verifies school membership, active plan and billing term, then creates a pending billing transaction using the plan price.
4. A platform administrator reviews the payment in `/admin`.
5. `platform.approve_billing_transaction` atomically marks the transaction paid and creates a dated subscription with a 7-day grace period. Rejection records the reviewer and reason.
6. Every approval/rejection is written to `platform.audit_logs`.

This first release supports manual payment verification (bank transfer, mobile banking, cash, card or other). It does not claim automated bKash/Nagad/card gateway settlement.

## First platform administrator bootstrap

Platform-wide privileges are deliberately separate from school Owner roles. A school Owner must not automatically gain access to every customer school.

1. Sign in with the trusted EduNex platform owner account.
2. Open `/admin`; the page displays the signed-in Auth user UUID and a bootstrap SQL statement.
3. Verify that UUID in Supabase **Authentication → Users**.
4. Run the statement in the Supabase SQL Editor. It inserts that user into `platform.platform_admins`.
5. Refresh `/admin`.

Do not add ordinary school owners or staff to this allow-list.

## Server-side enforcement

The migration adds restrictive RLS insert policies for `people.students` and `people.staff`. They call `private.can_create_school_resource`, so the current subscription must be valid and the configured record limit must not be exceeded. A value of zero means unlimited.

The school billing screen displays student/staff usage and subscription expiry. Storage usage is not yet measured/enforced, and plan module keys are stored as entitlements but are not yet enforced across every module's RLS policies. Subscription expiry currently blocks new student/staff inserts after expiry/grace; it does not yet disable all existing read/update access across the entire ERP. Do not describe this release as a complete platform-wide lockout.

## Operational notes

- Prices are stored in BDT. Monthly plans are priced per month, quarterly plans per 3-month cycle and yearly plans per 12-month cycle.
- Allowed renewal terms: 1, 3, 6, 12 months; quarterly plans require multiples of 3; yearly plans require 12 months.
- Manual review is required before the new subscription becomes active.
- Never put Supabase service-role credentials in the browser.
