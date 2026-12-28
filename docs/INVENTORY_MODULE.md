# Inventory module

The Inventory module is a school-scoped stock and fixed-asset workspace. It is separate from Material Distribution.

## Pages
- **Items & Stock** — item catalogue, SKU/barcode uniqueness, unit, category, reorder level, current on-hand balance and average cost.
- **Suppliers** — school supplier register and contact details.
- **Purchases** — purchase orders with multiple item lines, supplier, dates and automatically calculated subtotal. Orders begin as drafts.
- **Stock Operations** — append-only stock-in, stock-out and signed adjustments. Stock-out and negative adjustments are validated against the current balance in PostgreSQL.
- **Fixed Assets** — asset register, purchase cost, salvage value, useful life, depreciation method, location and book value.
- **Depreciation** — calculate a period entry, review it, then post it to the fixed-asset register.
- **Reports** — low-stock summary, purchase status counts and a current stock valuation snapshot.
- **Settings** — school defaults for unit, low-stock threshold, valuation display and purchase approval.

## Database
Existing `inventory.items` and `inventory.stock_movements` tables are extended in place. New tables:
- `inventory.suppliers`
- `inventory.purchases`
- `inventory.purchase_lines`
- `inventory.fixed_assets`
- `inventory.depreciation_entries`

All domain tables use `school_id`, composite tenant foreign keys where appropriate, and row-level security through the existing school permission resolver.

## Transaction rules
- Item name and barcode are unique within a school (case-insensitive).
- A purchase is created with one or more unique item lines.
- Receiving a purchase is transactional: all lines post as stock-in movements, weighted-average item cost is updated, and the purchase is marked received together.
- Received/cancelled purchase lines cannot be edited. A received purchase cannot be reopened or cancelled.
- Stock movements are immutable. Correct a movement with a new compensating entry.
- The database locks the item row and validates available quantity before stock-out or negative adjustment, preventing concurrent overselling.
- Depreciation entries are created as calculated and posted through the controlled posting function. Posting updates accumulated depreciation and cannot exceed the depreciable amount.

## Boundaries
- No negative stock is allowed.
- Partial purchase receipts are not currently supported; receiving posts all purchase lines at once.
- Weighted-average cost is updated on purchase receipts. Manual stock-in does not capture unit cost; use purchase receiving for costed stock additions.
- Depreciation posting updates the fixed-asset register; it does not yet create a journal voucher in Accounts.
- Inventory and Material Distribution remain separate modules.

## Security and permissions
RLS is enabled on all new tables. Permissions are school-scoped and are aligned to existing Inventory view/manage access without hardcoding role names. Stock ledger update/delete is revoked from authenticated users. Purchase receipt and depreciation posting RPCs perform explicit school-permission checks.
