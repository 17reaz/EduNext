# HR employee create dialog

- **Status:** In progress
- **Created:** 2026-12-29
- **Target branch:** `feat/hr-employee-create-dialog`

## Outcome
On the HR → Employees page, clicking **Add new** opens the existing employee-profile form in the shared modal surface, matching the Student create-form interaction.

## Scope
- Use the existing `FormSurface` shared modal and preserve the existing HR employee-profile fields and save API.
- Keep Add new behavior on other HR pages unchanged.
- Close by Escape, backdrop, close control, or successful save.
- Preserve active-school scoping, existing validation, and Supabase/RLS authorization.
- No database, RPC, migration, or permission changes.

## Acceptance criteria
- [x] Employees → Add new opens a modal instead of scrolling to an inline form.
- [x] Existing employee selection and HR profile fields remain intact.
- [x] Modal is responsive and can be dismissed using the shared FormSurface behavior.
- [x] Successful save closes the modal, refreshes the employee list, and shows success feedback.
- [ ] Typecheck, lint and production build verified.

## Verification and delivery
- **Checks:** Not run in this GitHub-only editing environment.
- **Commit:** Pending
- **Merge:** Pending
- **Deployment:** Not verified
