# Accounts module completion

## Scope delivered

The Accounts module is built on the existing `finance` schema and remains school-scoped.

- Existing fee categories, class fee structures, student invoices, payments, payment allocations and expenses remain in place.
- Double-entry accounting foundation: fiscal years, chart of accounts, journal headers/lines, bank accounts and statement lines.
- Default 16-account school chart and current fiscal year; new schools receive defaults from a database trigger.
- Draft voucher creation validates active same-school accounts, open fiscal period and equal debit/credit totals.
- Voucher posting rechecks balance and period state. Posted headers/lines are immutable; corrections use a new voucher.
- New invoices, completed payments and expenses create corresponding journal entries automatically.
- Bank account setup masks account numbers and posts opening balances against Opening Balance Equity in the same transaction.
- Bank reconciliation only matches a statement line to a journal line from its linked ledger account with the exact signed amount.
- Fiscal year ranges cannot overlap. Closing is blocked while draft vouchers remain.
- Group invoicing creates one invoice per selected student (up to 500) in a single transaction.
- Fee concessions require review; approval reduces the unpaid invoice balance and posts the income/receivable adjustment.
- Trial balance, income and expenditure summaries, and CSV export.
- Finance table RLS and dynamic role grants; no fixed role names are used as the authorization source.

## Navigation

- Overview
- Fee setup
- Invoices
- Payment collections
- Fee concessions
- Group invoices
- Expenses & disbursements
- Chart of Accounts
- Vouchers
- Bank & Cash
- Reconciliation
- Reports
- Settings

## Remaining work

- Multi-line voucher editor and voucher print layouts.
- Bank statement CSV import and richer matching suggestions.
- Supplier payable register and payment scheduling.
- Journal integration for payroll and inventory depreciation.
- Period-filtered statements, closing balances and retained-earnings roll-forward.
- Full browser acceptance tests for accountant and school administrator permissions.

## Verification

Supabase migrations were applied to project `yabxfipentvmsrdjqbfg`. The database schema, RLS flags, default account provisioning and trigger/function presence were inspected. A successful latest TypeScript build, browser acceptance run and production deployment have not yet been verified.
