# Discipline module implementation plan

Status: implemented and pushed; latest CI verification running.

## Scope
- Replace the generic JSON editor for Discipline with a purpose-built, school-scoped workflow.
- Incident reports: student, date, category, severity, location, description, action, owner, status and resolution.
- Weekly checks: bag, uniform, ID card and grooming outcomes, findings, follow-up and inspector.
- Parent communications: contact method/person, outcome, notes, linked incident and follow-up date.
- Overview: live counts and recent activity; each page has search, loading, empty, error and save feedback.
- Preserve the shared EduNex dashboard shell and existing navigation.

## Acceptance criteria
- All records are scoped to the selected school and student references are constrained to the same school.
- Status transitions are constrained in the database; unresolved incidents can be reviewed and resolved.
- Each workflow has a typed form rather than a raw JSON editor.
- RLS separates view/create/update/delete permissions by workflow; no membership-only CRUD.
- No fake data or nonfunctional actions.

## Database / API impact
- Extend `discipline.incidents` with severity, location, witnesses, reporter, resolution notes and timestamps.
- Add `discipline.student_inspections` and `discipline.parent_contacts` with school/student composite foreign keys.
- Add indexes, status/check constraints, grants and permission-aware RLS.
- Frontend uses Supabase schema clients; no privileged keys or cross-school client access.

## Security
- RLS remains authoritative; client-side school filters are defense in depth.
- Student and incident foreign keys include school_id to prevent cross-tenant references.
- Separate permission keys: `discipline.incident_reports`, `discipline.weekly_bag_uniform_check`, `discipline.parent_communications` plus `discipline.manage.manage`.

## Verification
- Apply migration and query table definitions, constraints, grants and RLS policies.
- Run repository CI (typecheck, lint, build) and inspect workflow result.
- Record migration, commit and CI evidence below.

## Delivery record
- Supabase migration applied: `20261224143000_discipline_module_workflows`.
- Dedicated Discipline page added and connected to dashboard navigation.
- Student reference SELECT policy added for Discipline-authorized staff.
- Supabase RLS verified enabled on all three Discipline tables; expected permission-aware policies are present.
- Initial CI exposed two Discipline lint issues; both were fixed. Latest CI run is in progress.
