# Role-based access control

- Permission keys are stable strings, for example `staff.view`, `staff.create`, and `staff.invite`, and `roles.assign`.
- Roles are scoped to a school through `identity.roles.school_id`.
- Membership-to-role assignment is stored in `identity.membership_roles`.
- Permission grants are stored in `identity.role_permissions`.
- The Owner role is the school-level super role. Admin permissions are explicitly granted; Staff receives read-only staff directory access.
- Frontend checks use `useSchoolPermissions` / `PermissionGate`.
- Supabase RPCs and Edge Functions repeat the permission checks. Never rely on hidden buttons for authorization.
- Service-role operations are restricted to Edge Functions; the service-role key must never be sent to the browser.
