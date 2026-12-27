# EduNex — AI working context

Read this before changing code. This file is the compact source of truth for AI coding agents; do not repeatedly load the full README unless the task needs it.

## Product
EduNex is a multi-tenant School Management SaaS. Multiple schools share one Supabase/PostgreSQL database. School-owned records are tenant-scoped by `school_id`. Build incrementally; preserve existing behavior and avoid unrelated refactors.

## Current stack
- React 19 + TypeScript 6 + Vite 8 + Bun
- Tailwind CSS 4, shadcn/ui + Radix, lucide-react
- React Router 7, TanStack Query 5, Zod 4
- Supabase Auth, PostgreSQL 17, RLS, RPC, Edge Functions
- GitHub repository: `17reaz/EduNext`, branch: `main`

## App boundaries and routes
- `/`: public marketing landing page (`src/pages/landing-page.tsx`)
- `/schools`: intentionally public published-school directory
- `/login`, `/signup`: authentication
- `/app`: authenticated School ERP dashboard
- `/app/onboarding`, `/app/staff`, `/app/students`: ERP modules
- `/admin`: future Platform Super Admin portal placeholder
- `/school`: future Parent/Student portal placeholder
- `/dashboard` is an authenticated alias that renders the same dashboard as `/app`; `/onboarding`, `/staff`, `/students` redirect to their `/app/*` paths.
- Future host mapping: `app.edunex.com` = ERP, `admin.edunex.com` = platform admin, `school.edunex.com` = parent/student portal. Do not implement subdomain routing yet; path routing is current.

## Future institute menu and RBAC direction
- See `docs/FUTURE_MENU_RBAC.md` for the saved 18-module / 117-item reference menu and product decisions.
- The institute-level Super Admin (school Owner) is intended to see the complete institute menu.
- Other institute users should see only modules/actions allowed by their school-scoped RBAC role and permissions.
- The full future menu is currently displayed in the dashboard as a view-only preview; submenu labels are not functional routes.
- Do not implement permission filtering until the RBAC design is ready, and do not mistake visible menu items for authorization.
- Backend RPC/API checks and database RLS must enforce permissions independently of frontend navigation.

## Current access-control preview mode

- `src/config/access-control.ts` defines the suggested dynamic role templates and keeps navigation permission filtering disabled (`navigationMode: "preview"`, `enforceNavigationPermissions: false`).
- During this phase, the complete institute menu is visible in the dashboard; do not hide modules based on role yet. The current school Owner remains the legacy highest-privilege role for the existing backend.
- Do not add database roles, assign new permissions, or activate RBAC as part of ordinary module UI work. Enable RBAC only after the role metadata migration, generic invitations, permission matrix, RLS/RPC enforcement and tests are implemented.
- Menu visibility is not authorization. Existing backend permission checks and RLS remain authoritative.

## Dynamic RBAC direction
- Read `docs/RBAC_ARCHITECTURE.md` before changing roles, permissions, invitations or membership provisioning.
- Role names are configurable school data, not a frontend enum. Suggested starter templates: Super Admin, Principal, Teacher, Student, Parent/Guardian, Accountant and HR Manager; schools may add, rename, deactivate or omit roles.
- Keep users, school memberships, roles, permissions and their two junction relationships separate. A membership may have multiple roles; effective permissions are the union of active assigned roles.
- Never authorize using role display names such as `Owner`, `Admin` or `Staff`. Use stable role metadata/IDs and trusted permission checks. Current SQL and invitation UI still contain legacy hardcoded assumptions; remove them in a reviewed migration before enabling custom roles.
- A school membership is not an employee record. Student and Parent/Guardian accounts need explicit links to student/guardian records; generic invitations must not create `people.staff` for every role.
- Treat role templates as optional starting points, and enforce privilege boundaries, last-Super-Admin protection, tenant scoping and audit logs in backend code.

## AI UI and code-quality standards

- Read `docs/AI_UI_STANDARDS.md` before any UI/component work. It defines mandatory human-readable code, parent-child composition, shadcn/ui reuse, consistent ERP UX, accessibility and responsive behavior.

## Architecture
- Feature-first APIs live in `src/features/<feature>/`.
- Pages live in `src/pages/` for now.
- Shared components in `src/components/`; auth/session in `src/contexts/`; hooks in `src/hooks/`.
- RBAC helpers in `src/lib/rbac/`; Supabase client in `src/lib/supabase/`.
- Database migrations in `supabase/migrations/`; Edge Functions in `supabase/functions/`.
- Pages call feature APIs; do not scatter Supabase queries through unrelated UI components.

## Tenant security — non-negotiable
- Never expose Supabase service-role/secret keys in browser code or `VITE_*` variables.
- Never trust a client-supplied `school_id` without server-side membership and permission checks.
- RLS and trusted RPC/Edge Function checks are authoritative; React route/button guards are UX only.
- Every school-owned row must be scoped to the correct `school_id`.
- Existing generic tenant-member SELECT policies are known to be broader than final least-privilege RBAC. Do not expand them; flag this known hardening item when relevant.
- Public directory data must remain intentionally public and separate from private school records.

## Current implementation
Authentication, school onboarding, initial Owner/Admin/Staff RBAC, staff management/invitations, student management foundation and dashboard exist. Academics and assessment are still in progress. Attendance and school fee/expense workflows have an initial implementation. SaaS Billing has an initial implementation documented in `docs/SAAS_BILLING.md`; manual payment review is supported, but automated payment gateway settlement, storage quota enforcement and platform-wide module gating remain incomplete. Do not describe planned work as implemented.

## Planning source of truth

- Read `docs/plan.md` before non-trivial implementation work. It defines the plan-first workflow and required scope, acceptance criteria, database impact and API impact.
- Before coding a feature or related bug-fix batch, create/update one canonical `specs/<feature>.md` plan (or `docs/plan.md` for cross-cutting work), including acceptance criteria and DB/API impact. Do not keep competing plans in chat or duplicate documents.
- Get user approval before implementation. If scope or DB/API contracts materially change, update the plan and get approval again.
- Keep plan status and verification/delivery evidence current. Mark tests, migrations and deployments honestly; never claim unverified success.

## Working rules to save tokens and protect the codebase
1. Start from this file; read README only for deeper project/product details.
2. Inspect only the target file(s), relevant imports/callers and exact dependencies needed for the task.
3. Do not re-read the whole repository or dump large files into context.
4. Make the smallest coherent patch. Preserve existing logic, naming, styling and conventions.
5. Never replace a whole file when a targeted edit is sufficient.
6. Do not invent database tables, columns, RPCs, environment variables or permissions; inspect migrations/schema first.
7. For DB changes, add a focused timestamped migration; never rewrite an already-applied migration.
8. Keep types strict; handle loading, empty, error and success states.
9. Run `bun run typecheck`, `bun run lint`, and `bun run build` when available. Clearly report checks not run or failures.
10. Before pushing, inspect the latest `main` version and preserve concurrent changes. Use a clear commit message. Do not claim deployment unless verified.
11. In responses, summarize only changed files, behavior, tests and commit. Ask one concise question only if a required decision is genuinely unclear.

## Useful commands
```bash
bun install
bun run dev
bun run typecheck
bun run lint
bun run build
```

## Environment
Frontend variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`. Keep `.env.local` untracked. Never place server secrets in client environment variables.
