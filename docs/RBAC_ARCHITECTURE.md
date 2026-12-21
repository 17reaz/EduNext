# EduNex Dynamic RBAC Architecture

## Product decision

Roles are tenant-configurable data, not a fixed enum in application code. The initial suggested role templates are:

- Super Admin (school/institute owner)
- Principal
- Teacher
- Student
- Parent / Guardian
- Accountant
- HR Manager

These are starter templates only. A school may add custom roles, rename display names, deactivate roles, or maintain fewer/more roles. Do not assume every school uses every template.

## Core model

Keep these concepts separate:

1. **User** — one authenticated identity in Supabase Auth.
2. **School membership** — the user's relationship with a specific school.
3. **Role** — a named, school-scoped bundle of permissions.
4. **Permission** — a stable machine-readable capability such as `students.view`, `students.create`, `finance.payments.collect`.
5. **Role-permission assignment** — permissions granted to a role.
6. **Membership-role assignment** — one membership may have multiple roles.

The existing schema already has the core relationship tables:
- `identity.school_memberships`
- `identity.roles`
- `identity.membership_roles`
- `identity.permissions`
- `identity.role_permissions`

Keep these relationships as the foundation. Role names are labels and must never be used as authorization identifiers.

## Recommended role metadata

Extend `identity.roles` through a new migration (do not rewrite applied migrations) with stable metadata:

- `role_key`: nullable/stable machine key for seeded templates; unique per school when present. Examples: `school_owner`, `principal`, `teacher`, `accountant`. Custom roles can use generated keys.
- `is_super_admin`: explicit privileged-role flag; never infer this from `name = 'Owner'`.
- `is_system`: identifies protected system templates; it does not mean the role name is hardcoded in the frontend.
- `is_active`: allows safe deactivation without deleting historical assignments.
- `created_at`, `updated_at`, and optional `created_by` for administration/audit.

Use the immutable role UUID for joins and assignments. A rename changes only the display name. Role key changes should be restricted to controlled migrations/admin workflows.

## Authorization rules

- Resolve access from active membership + active assigned roles + role permissions.
- A user may have multiple roles in one school; effective permissions are the union of permissions granted by those roles.
- The Super Admin capability is represented by the protected `is_super_admin` attribute, not a role-name string.
- Only a Super Admin (or a specifically delegated role with `roles.manage`) can create/update/deactivate roles and change role-permission mappings.
- Prevent removal/deactivation of the last active Super Admin role assignment for a school.
- Prevent privilege escalation: a role manager cannot grant permissions they do not possess, unless they are the protected Super Admin.
- Never let a school administrator grant platform-level permissions.
- Permission checks must happen in trusted RPC/Edge Function code and RLS. Hiding a menu item is UX only.
- Do not rely on frontend-provided role names or permission arrays as authority.

## Role templates and tenant customization

Seed suggested templates when a school is created, but do not make them mandatory. The school owner may:
- keep only the roles they need;
- create roles such as Coordinator, Librarian, Receptionist or Transport Manager;
- rename non-protected roles;
- clone a role's permissions into a new custom role;
- deactivate unused roles;
- assign multiple roles to one membership.

Templates are starting configurations, not global assignments. Permission mappings are stored per school's role UUID so schools can customize them independently.

## Identity types: staff, student and guardian

A school membership is an application identity/access relationship; it is not synonymous with an employee record.

- Teacher, Principal, Accountant and HR Manager may link to a `people.staff` record where applicable.
- Student accounts must link to a student/person/enrollment record.
- Parent/Guardian accounts must link to one or more guardian records and authorized student relationships.
- A user can be a guardian at one school and an employee at another.
- Invitation/provisioning must therefore be role-aware and must not create an employee row for every invited account.
- Model student/guardian relationships explicitly and enforce family/student data access in backend policies.

Do not force every role through the current staff-invitation workflow. Build a generic membership invitation/provisioning foundation, then add staff/student/guardian profile linking as separate domain operations.

## Permission catalog and page registry

- Permission keys are stable machine identifiers; labels/descriptions can be edited separately.
- Module page config may declare its required permission key, but that key must also exist in the backend permission catalog before a feature is enabled.
- Prefer action-level permissions (view, create, update, delete, approve, export, publish) where needed.
- A route can require one or more permissions; sensitive actions need their own backend checks.
- Unknown/missing permissions must fail closed.
- Navigation can be filtered using the effective permission set after backend authorization is implemented.

## Suggested administration UI

Build a future **Settings → Access Control** area with:
1. Roles list (system/custom, active/inactive, member count).
2. Create role / clone role.
3. Role details and permission matrix grouped by module.
4. Membership assignment with multi-role selection.
5. Permission catalog (read-only for school admins initially).
6. Audit history for role and permission changes.

## Migration and rollout plan

1. Add role metadata columns and backfill current Owner as `is_super_admin = true`; keep Admin and Staff as ordinary role templates.
2. Replace every authorization check that compares `roles.name` with checks against role metadata/permissions.
3. Replace hardcoded Admin/Staff role-name allowlists in invitation/provisioning with validated role UUIDs scoped to the selected school.
4. Introduce generic membership invitation/provisioning; do not automatically create staff records for Student/Guardian accounts.
5. Add role CRUD and permission assignment RPCs with strict anti-escalation checks and audit logs.
6. Add UI for role templates, custom roles, multiple role assignment and permission matrix.
7. Add automated tests for cross-tenant isolation, multiple roles, inactive roles, role rename, last-super-admin protection and privilege escalation.

## Current implementation status

- The existing junction-table model supports multiple roles per school membership.
- Current code and SQL still contain hardcoded Owner/Admin/Staff assumptions (including role-name checks and the staff invite dropdown). These are legacy implementation constraints, not the target design.
- This document defines the target architecture. Do not claim the dynamic role manager, generic invitations, student/guardian identity linking or all security controls are implemented until their migrations, RPCs, UI and tests are completed.


## Current preview behavior (December 2026)

- `src/config/access-control.ts` is the frontend rollout switch. `navigationMode: "preview"` and `enforceNavigationPermissions: false` intentionally keep the complete institute menu visible while the product is being built.
- The dashboard uses `getVisibleSchoolModules()`; permission-based navigation filtering is not active yet. The starter role templates in that file are suggestions only, not a fixed role enum and not an authorization source.
- The current school Owner is the existing highest-privilege school role in the legacy backend. Treat that as the temporary institute Super Admin experience; do not rename or migrate existing database roles as part of this preview-only change.
- Do not create or assign new roles/permissions, and do not enable navigation filtering until the dynamic RBAC migration, generic membership provisioning, permission matrix UI, RLS/RPC checks and tests are ready.
- Important: showing a menu item does not grant access to its data or actions. Existing trusted RPC and RLS checks remain in force.
