# Transport Module — Dedicated Operations

- **Status:** Implemented on feature branch; verification and migration application pending.
- **Created:** 2026-12-29
- **Target branch:** `main`
- **Working branch:** `feat/complete-transport-module`

## Outcome
Replace the generic Transport prototype pages with a dedicated school-scoped transport workspace that manages routes/stops, fleet vehicles, student passenger assignments, fuel consumption, maintenance, reports and school-level settings.

## Scope and decisions
- Preserve existing `transport.routes` and `transport.vehicles` tables and their existing records.
- Add dedicated `route_stops`, `passenger_assignments`, `fuel_logs`, `maintenance_records` and `transport_settings` tables.
- Reuse the existing school student identity through `people.students`; do not create duplicate student or patron records.
- Enforce one active passenger assignment per student; validate every route, stop, student and vehicle against the same school in the database.
- Fuel total is database-generated from litres × unit price; reports derive from persisted records.
- GPS/live vehicle tracking, route optimization, parent notifications, transport fee invoicing/collection automation and external telematics are out of scope for this delivery.

## Acceptance criteria
- [x] Routes and ordered stops can be created, edited and deleted.
- [x] Fleet vehicles can be managed with capacity and status.
- [x] Student passenger assignments link an existing student, route and optional stop.
- [x] Duplicate active assignments for one student are prevented by a database constraint.
- [x] Fuel logs calculate total spend and retain odometer/supplier/receipt details.
- [x] Maintenance records retain service, cost and next-service details.
- [x] Reports summarize fleet utilization, passenger counts, fuel and maintenance costs and support CSV export.
- [x] Settings are stored per school.
- [x] Tenant relationship checks, RLS policies and granular permission records are included.
- [x] Development progress page updated with delivered scope and remaining release evidence.
- [ ] Apply migration to target Supabase project and verify policies.
- [ ] Typecheck, lint, production build, focused tests and browser acceptance pass.

## Database changes
Forward-only migration: `20261229120000_transport_operations.sql`.
Existing routes/vehicles are not dropped or rewritten. New operational tables use `school_id`, authenticated grants, RLS, page-specific permissions and same-school relationship validation triggers.

## Verification
Not run in this GitHub-only editing environment. Migration application and production deployment are not claimed.
