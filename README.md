# EduNex

**EduNex** is a multi-tenant School Management SaaS platform. The goal is to let multiple schools use one application and one shared PostgreSQL database while keeping each school's data isolated by tenant.

> **Project status:** Active foundation development. Authentication, school onboarding, tenant-aware database foundations, initial RBAC, staff management, student management foundations, and the first dashboard are implemented. Academics, attendance, finance, assessment, and school settings are planned/foundation areas—not yet complete production modules.

---

## Contents

- [Product vision](#product-vision)
- [Technology stack](#technology-stack)
- [System architecture](#system-architecture)
- [Multi-tenant database design](#multi-tenant-database-design)
- [Authentication and authorization](#authentication-and-authorization)
- [Implemented features](#implemented-features)
- [Project structure](#project-structure)
- [Local development setup](#local-development-setup)
- [Development workflow](#development-workflow)
- [Database and Supabase workflow](#database-and-supabase-workflow)
- [Security rules](#security-rules)
- [Development roadmap](#development-roadmap)
- [Useful commands](#useful-commands)

---

## Product vision

EduNex is intended to provide a single platform for schools to manage their daily academic and administrative operations.

### Long-term product modules

| Module | Scope | Current state |
|---|---|---|
| Public school directory | Publicly published school profiles | Frontend foundation |
| Authentication | Sign up, login, session handling | Implemented |
| School onboarding | Create a school workspace | Implemented |
| Dashboard | School overview and key statistics | Initial implementation |
| RBAC | Roles and permission-based access | Initial implementation |
| Staff management | Staff directory, create staff, invite members | Initial implementation |
| Student management | Student directory and create student | Initial implementation |
| Academics | Academic sessions, classes, sections, subjects | Database / folder foundation |
| Attendance | Daily attendance records and reports | Database / folder foundation |
| Finance | Fee structures, invoices, payments, expenses | Database / folder foundation |
| Assessment | Exams, subject mapping, marks and results | Database / folder foundation |
| School settings | School profile and configuration | Foundation |

The product should grow module by module. A feature is not considered complete merely because its database table or navigation item exists; it also needs authorization, validation, user experience, and testing.

---

## Application entry points and portal strategy

The application is currently path-based so the product can later be separated across subdomains without changing the business modules.

| Current path | Purpose | Future host mapping |
|---|---|---|
| `/` | Public EduNex marketing website | `edunex.com` |
| `/schools` | Public published-school directory | `edunex.com/schools` |
| `/app` | School ERP dashboard and workspace | `app.edunex.com` |
| `/app/staff`, `/app/students` | ERP modules | `app.edunex.com/*` |
| `/admin` | Platform Super Admin placeholder | `admin.edunex.com` |
| `/school` | Parent / Student Portal placeholder | `school.edunex.com` |

The `/admin` and `/school` routes are placeholders only; their authentication, authorization and workflows have not been implemented. The old `/dashboard`, `/onboarding`, `/staff` and `/students` paths redirect to their new `/app/*` equivalents.

When subdomains are introduced, map each hostname to the appropriate application entry point at the hosting/reverse-proxy layer. Do not assume that changing the hostname alone provides authorization or tenant isolation.

---

## AI coding-agent instructions

Repository-specific, token-efficient instructions are available for both Claude Code and Codex / ChatGPT coding agents:

- `CLAUDE.md` and `.claude/skills/edunex/SKILL.md`
- `AGENTS.md` and `.agents/skills/edunex/SKILL.md`
- Shared compact project context: `docs/AI_CONTEXT.md`

Agents should read the compact context first, inspect only relevant files, make targeted changes and avoid repeatedly loading the entire README or unrelated source files. The shared context documents architecture, routes, security rules, development workflow and commands.

---

## Technology stack

### Frontend

| Technology | Responsibility |
|---|---|
| React 19 | Component-based user interface |
| TypeScript 6 | Static typing |
| Vite 8 | Development server and production bundler |
| Tailwind CSS 4 | Utility-first styling |
| shadcn/ui + Radix UI | Accessible UI primitives and components |
| React Router 7 | Client-side routing |
| TanStack Query 5 | Server-state and query lifecycle foundation |
| lucide-react | Icons |
| Zod 4 | Schema validation foundation |
| Inter Variable | Application typography |

### Backend and infrastructure

| Technology | Responsibility |
|---|---|
| Supabase | Backend platform |
| PostgreSQL 17 | Relational database |
| Supabase Auth | User identity and authentication |
| Row Level Security (RLS) | Database-level access control |
| PostgreSQL functions / RPC | Secure business operations |
| Supabase Edge Functions | Server-side workflows, such as member invitations |
| GitHub | Source control and collaboration |
| Bun | JavaScript runtime and package manager |
| Vercel | Intended frontend hosting / deployment target |

### Important environment values

The frontend reads these Vite environment variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Use the Supabase **publishable** key in the browser. Never put a Supabase `service_role` key, secret key, database password, or other server credential in a `VITE_*` variable or commit it to Git.

---

## System architecture

EduNex uses a shared-database, multi-tenant architecture.

```text
                         Users
                           |
                    React + TypeScript
                       (Vite SPA)
                           |
                    Supabase JS Client
                           |
                 Supabase Auth / JWT
                           |
             PostgreSQL RPC + RLS Policies
                           |
        +------------------+------------------+
        |                  |                  |
    core schema       identity schema    business schemas
        |                  |                  |
      schools          profiles          academics
  school_settings     memberships          people
                       roles              operations
                    permissions             finance
                                          assessment
                                           platform
```

### Request lifecycle

1. A user signs in through Supabase Auth.
2. Supabase issues a user session/JWT.
3. The frontend loads the user's school memberships and permissions.
4. The user selects or enters a school workspace.
5. Frontend feature APIs call Supabase tables or RPC functions.
6. PostgreSQL validates the authenticated identity, tenant membership, and required permission.
7. RLS policies restrict database access to authorized rows.

**Security principle:** hiding a button or route in React is not authorization. The database and server-side functions must enforce every sensitive operation.

---

## Multi-tenant database design

All schools share the same PostgreSQL database. School-owned records are scoped by `school_id`.

### Database schemas

| Schema | Responsibility | Representative tables |
|---|---|---|
| `core` | School workspace and configuration | `schools`, `school_settings` |
| `identity` | Profiles, memberships, roles and permissions | `profiles`, `school_memberships`, `roles`, `membership_roles`, `permissions`, `role_permissions` |
| `academics` | Academic structure | `academic_sessions`, `classes`, `sections`, `subjects`, `class_subjects` |
| `people` | Students, guardians and staff | `students`, `student_enrollments`, `guardians`, `student_guardians`, `staff` |
| `operations` | School operations | `attendance_records` |
| `finance` | Fees and financial records | `fee_categories`, `fee_structures`, `fee_invoices`, `invoice_items`, `payments`, `payment_allocations`, `expenses` |
| `assessment` | Exams and results | `exams`, `exam_subjects`, `marks` |
| `platform` | SaaS-level records | `subscriptions`, `billing_transactions`, `audit_logs` |

### Tenant isolation rules

- A school-owned record must have a `school_id`.
- A user can belong to multiple schools through `identity.school_memberships`.
- A membership is active only when its status allows access.
- Every school-scoped read and write must validate tenant membership and the relevant permission.
- Never trust a `school_id` sent by the browser without checking the caller's membership and authorization.
- Use database foreign keys and appropriate indexes for tenant relationships.
- Avoid exposing private schemas or private school records through anonymous/public access.

### Public school directory

The public landing page reads published entries from `public.school_directory` (queried in the frontend as `school_directory`) and filters `is_published = true`.

This directory is intended for deliberately public school profile data only. It must remain separate from private operational records in `core.schools`. Before enabling public access, verify that the table exists and that its grants/RLS expose only the fields and rows intended for public display.

---

## Authentication and authorization

### Authentication

- Supabase Auth manages user identity and sessions.
- The `on_auth_user_created` trigger calls `private.handle_new_user()` to create a profile in `identity.profiles`.
- Protected application routes use the authentication context and `ProtectedRoute`.
- School onboarding creates a workspace and connects the current user to it.

### Current role model

| Role | Intended access |
|---|---|
| Owner | Full control within their school; can assign roles |
| Admin | Dashboard, staff viewing, staff creation and staff invitations; student permissions are being introduced |
| Staff | Staff directory viewing; additional permissions should be granted explicitly |

The current role/permission foundations include keys such as:

- `dashboard.view`
- `staff.view`
- `staff.create`
- `staff.invite`
- `students.view`
- `students.create`
- `roles.assign`

Owner access is handled as a school-level super role by the permission helper. Admin and Staff access comes from explicit role-permission mappings.

### Authorization flow

- `src/lib/rbac/permissions.ts` — permission key definitions.
- `src/hooks/use-school-permissions.ts` — loads the current user's permissions for a school.
- `src/components/rbac/permission-gate.tsx` — conditionally renders UI based on permissions.
- PostgreSQL helper `private.has_school_permission(...)` — server-side permission check.
- Public RPC functions check the required permission before performing sensitive work.

The frontend permission hook and PermissionGate improve the user experience. They do not replace RLS or server-side permission checks.

### Staff invitation workflow

The current invitation foundation uses the Edge Function:

`supabase/functions/invite-school-member/index.ts`

High-level flow:

1. The signed-in caller requests an invitation.
2. The Edge Function validates the caller's JWT and school permissions.
3. Admin invitations additionally require role-assignment permission.
4. Supabase Auth sends the invitation.
5. A service-role-only database function provisions the invited school membership, role, profile and staff record.

The invitation flow still needs end-to-end testing with real invitation emails. Handling users who already have an Auth account in a different school also needs a dedicated, tested path.

---

## Implemented features

### Public directory and authentication

- Public marketing landing page at `/` and published-school directory at `/schools`.
- Login and sign-up routes.
- Supabase Auth context.
- Protected application routes.

### School onboarding

- Create a school workspace.
- Create default school settings.
- Add the creator as an active school member.
- Bootstrap Owner, Admin and Staff roles.
- Create initial role-permission mappings.
- Retrieve the current user's school memberships through `get_my_schools()`.

### Dashboard

- School workspace switcher.
- Overview statistics for students, staff, classes, sections and today's attendance.
- Navigation foundation for school modules.
- Permission-based dashboard access.

### Staff management

- View school staff.
- Create a staff record.
- Invite a school member by email.
- Permission-based actions and role assignment boundaries.

### Student management

- Student directory foundation.
- Create student form and API.
- Student view/create permission keys and database RPC foundations.

---

## Project structure

The application follows a **feature-first** organization. Each business domain owns its API/service layer and, as it grows, its pages, components, hooks and types.

```text
EduNext/
├── public/
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── auth/
│   │   └── rbac/
│   ├── contexts/
│   ├── features/
│   │   ├── auth/
│   │   ├── schools/
│   │   ├── staff/
│   │   ├── students/
│   │   ├── academics/
│   │   ├── attendance/
│   │   ├── finance/
│   │   ├── assessment/
│   │   └── settings/
│   ├── hooks/
│   ├── lib/
│   │   ├── rbac/
│   │   └── supabase/
│   ├── pages/
│   │   ├── landing-page.tsx
│   │   ├── auth-page.tsx
│   │   ├── school-onboarding-page.tsx
│   │   ├── dashboard-page.tsx
│   │   ├── staff-page.tsx
│   │   └── students-page.tsx
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── docs/
│   └── AI_CONTEXT.md
├── .agents/skills/edunex/SKILL.md
├── .claude/skills/edunex/SKILL.md
├── AGENTS.md
├── CLAUDE.md
├── supabase/
│   ├── functions/
│   │   └── invite-school-member/
│   ├── migrations/
│   └── seed.sql
├── .env.local                 # local only; never commit
├── .gitignore
├── package.json
└── README.md
```

### Where should new code go?

| If you are adding... | Put it in... |
|---|---|
| A domain-specific API call | `src/features/<feature>/<feature>-api.ts` |
| A domain-specific type | The owning feature folder |
| A feature page | `src/pages/` initially; move into the feature as it grows |
| Reusable UI shared by modules | `src/components/` |
| Authentication/session logic | `src/contexts/` and `src/features/auth/` |
| Permission definitions and shared RBAC logic | `src/lib/rbac/`, `src/hooks/` |
| Supabase client setup | `src/lib/supabase/` |
| Database schema or policy change | A new SQL file in `supabase/migrations/` |
| Server-side privileged workflow | `supabase/functions/<function-name>/` |

**Feature boundary rule:** one feature should not reach into another feature's internal implementation. Expose a small API from the owning feature instead.

---

## Local development setup

### Requirements

- Git
- Bun (project package manager/runtime)
- A Supabase project
- Node.js-compatible environment for Vite tooling (Bun is used for the commands below)

### 1. Clone the repository

```bash
git clone https://github.com/17reaz/EduNext.git
cd EduNext
```

### 2. Install dependencies

```bash
bun install
```

### 3. Configure environment variables

Create a local `.env.local` file in the project root:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

Use values from the correct Supabase project. Do not commit `.env.local`.

### 4. Start the development server

```bash
bun run dev
```

Vite prints the local URL in the terminal (usually `http://localhost:5173`).

### 5. Check before pushing

```bash
bun run typecheck
bun run lint
bun run build
```

All three checks should pass before a change is treated as verified. If a check has not been run, report it as unverified.

---

## Development workflow

EduNex should be developed incrementally, one business feature at a time.

### Standard feature development process

1. **Understand the requirement** — define the user, school context, workflow and acceptance criteria.
2. **Check permissions first** — identify who can view, create, update, delete, approve or export.
3. **Design the database** — define relationships, tenant ownership, constraints, indexes and RLS policies.
4. **Create a migration** — add a new timestamped SQL migration; do not silently rewrite a migration already applied to a shared database.
5. **Implement secure backend operations** — use RLS and permission-checking RPCs/Edge Functions for sensitive actions.
6. **Implement the feature API** — keep Supabase calls in the owning feature's API/service layer.
7. **Build the UI** — pages and components should consume the feature API and display loading, empty, error and success states.
8. **Test authorization** — test Owner, Admin, Staff, users from another school, and unauthenticated access where relevant.
9. **Run quality checks** — typecheck, lint and production build.
10. **Commit and push** — use a clear commit message and review the GitHub diff.
11. **Verify deployment** — check the hosting build and test the deployed workflow; a Git push alone does not mean deployment succeeded.

### Suggested commit style

```text
feat(students): add student creation workflow
fix(rbac): prevent unauthorized staff invitation
docs: update project architecture
refactor(staff): move queries into feature API
```

---

## Database and Supabase workflow

### Current Supabase project

- Project name: `EduNext`
- Project reference: `yabxfipentvmsrdjqbfg`
- Region: `eu-west-1`
- Database: PostgreSQL 17

Keep credentials out of this README and out of source control.

### Migration conventions

Use a timestamped, descriptive name:

```text
supabase/migrations/
  YYYYMMDDHHMMSS_add_student_guardian_relationship.sql
```

A migration should be:

- Small and focused on one logical change.
- Safe to review before execution.
- Tenant-aware.
- Explicit about grants, RLS policies and function execution permissions.
- Compatible with existing data, or accompanied by a documented migration plan.

After applying a migration, verify the resulting tables, functions, grants and policies in Supabase. Keep the SQL migration in Git so the project history remains reviewable.

### Database function conventions

For privileged business operations:

- Derive the caller from `auth.uid()`; do not trust a browser-supplied user ID.
- Validate active school membership.
- Validate the exact permission required for the operation.
- Use a fixed/controlled `search_path` for SECURITY DEFINER functions.
- Revoke default execution access where appropriate and grant only to intended roles.
- Return only the data the caller needs.
- Handle uniqueness and validation errors clearly.

---

## Security rules

Security is a core part of the SaaS architecture.

1. **Tenant isolation:** every school-owned record must be scoped to the correct school.
2. **RLS first:** enable and test RLS for tenant-owned tables.
3. **Server-side RBAC:** verify permissions in database functions and policies, not only React.
4. **Least privilege:** grant only the schema/table/function access required by each database role.
5. **No service-role key in frontend:** privileged credentials belong only in secure server-side environments.
6. **Public data separation:** public school directory data must be deliberately published and must not expose private school records.
7. **Input validation:** validate data at both the UI boundary and trusted backend boundary.
8. **Auditability:** sensitive actions should eventually create audit log records.
9. **Cross-tenant tests:** verify that a member of School A cannot read or change School B's data.
10. **Invitation safety:** test expired, repeated, invalid and already-registered-user invitation scenarios.

### Known security hardening item

The current database foundation includes generic tenant-member SELECT policies on multiple schemas. These policies are broader than a complete per-module RBAC model: an active member may be able to read more records inside their own school than their UI role is intended to show. **Do not treat the current RBAC foundation as a finished production security audit.** Before production use, review each table's SELECT policy and replace broad access with least-privilege, permission-aware policies where needed. Also verify public directory grants/RLS independently.

---

## Development roadmap

The following is the intended order, not a claim that these items are already complete.

### Phase 1 — Platform foundation
- [x] React + TypeScript + Vite application
- [x] Supabase client and environment configuration
- [x] Authentication context and protected routes
- [x] School onboarding foundation
- [x] Shared database / tenant model foundation

### Phase 2 — Access control and core people
- [x] Initial Owner / Admin / Staff role model
- [x] Permission definitions and permission hook
- [x] Staff directory and create workflow foundation
- [x] Staff invitation Edge Function foundation
- [x] Student directory and create workflow foundation
- [ ] Complete cross-tenant and per-table RLS review
- [ ] End-to-end tests for invitations and role boundaries
- [ ] Complete automated frontend test coverage

### Phase 3 — Academic operations
- [ ] Academic session management
- [ ] Class, section and subject management
- [ ] Student enrollment and guardian relationships
- [ ] Timetable and academic calendar

### Phase 4 — Daily operations
- [ ] Attendance entry and correction
- [ ] Attendance reports
- [ ] Staff attendance and leave workflows

### Phase 5 — Finance and assessment
- [ ] Fee categories and fee structures
- [ ] Invoices, payments and payment allocation
- [ ] Expense tracking and financial reports
- [ ] Exam setup, marks entry and result reports

### Phase 6 — SaaS operations and production readiness
- [ ] School subscription plans and billing
- [ ] Audit log coverage
- [ ] Notifications and communication
- [ ] Automated tests and CI checks
- [ ] Production monitoring, backups and recovery procedures
- [ ] Performance testing with multiple school tenants

---

## Useful commands

| Command | Purpose |
|---|---|
| `bun install` | Install dependencies |
| `bun run dev` | Start local development |
| `bun run typecheck` | TypeScript check |
| `bun run lint` | Run ESLint |
| `bun run build` | Create production build |
| `bun run preview` | Preview production build locally |
| `bun run format` | Format TypeScript / TSX files |

---

## Project links

- **GitHub:** https://github.com/17reaz/EduNext
- **Supabase Dashboard:** https://supabase.com/dashboard/project/yabxfipentvmsrdjqbfg

---

## Development principle

Build EduNex as a secure, maintainable, multi-tenant SaaS—not as a collection of disconnected CRUD screens.

Every feature should follow the same path:

**Requirement → Data model → Tenant isolation → RBAC → Secure API → UI → Tests → Deployment**

That consistency will make it easier to add modules, onboard more schools, and maintain the platform as it grows.
