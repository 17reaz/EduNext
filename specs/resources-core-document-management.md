# Resources Module — Core Document Management Plan

## Status
- Planning only; awaiting user approval.
- Implementation must not begin until this plan is approved.

## Goal
Replace the Resources module's scaffolded Documents and Settings experience with a secure, school-scoped document management feature using the repository's existing React, TypeScript, Supabase, UI, and authorization conventions.

## In Scope
1. **Document library**
   - Upload, list, preview (where supported), download, rename/edit metadata, and delete documents.
   - Search and filter by name, folder, category, and file type.
   - Show readable metadata: file name/type/size, category, folder, uploader, and timestamps.
2. **Folders and categories**
   - Create, rename, and delete folders; support nested folders if existing app patterns and data model allow it safely.
   - Create, rename, and delete school-scoped categories.
   - Prevent deleting non-empty folders/categories unless contents are safely reassigned or removed with explicit confirmation.
3. **Secure storage and tenant isolation**
   - Use a private Supabase Storage bucket.
   - Persist metadata in school-scoped tables.
   - Enforce school isolation in database RLS and storage object policies; never trust client-supplied school IDs.
   - Integrate with existing dynamic permission helpers and existing authorization patterns; do not hardcode role names.
4. **Validation and settings**
   - Validate file size, MIME type, and extension on the client and server/database boundary where feasible.
   - Provide Resources settings for allowed file types and maximum upload size, using safe defaults and permission checks.
5. **UX**
   - Responsive Documents and Settings pages consistent with existing EduNex UI.
   - Loading, empty, error, and success states; confirmation for destructive actions.
   - No raw UUIDs in user-facing tables or forms.
6. **Quality and rollout**
   - Add focused unit/integration tests for document operations, validation, permissions, and tenant isolation.
   - Update the existing Development progress page with verified implementation status.
   - Record migrations and checks actually run; do not claim unverified tests or deployment.

## Explicitly Out of Scope
- Document sharing or per-user share links.
- Version history / revision management.
- Recycle bin / restore workflow.
- Advanced reporting and analytics.
- Separate activity/audit-log module.
- OCR, e-signatures, collaboration, external integrations, or bulk workflow automation.

## Technical Investigation Before Coding
- Inspect current Resources routes/components, school-module registry, Supabase client/API conventions, storage helpers, RLS permission functions, dynamic permissions, and Development page data source.
- Reuse existing patterns where suitable; avoid introducing a second authorization or storage abstraction.
- Confirm current schema and migration naming/order before adding migrations.
- Define exact table columns, constraints, indexes, bucket settings, RLS policies, storage path convention, and permission keys in implementation notes before writing migrations.
- Ensure tenant identity is derived from authenticated membership/context and validated server-side, not accepted as an unrestricted client parameter.

## Acceptance Criteria
- A permitted user can upload a valid document and see it in the correct school's library.
- A permitted user can preview/download and update document metadata.
- A permitted user can organize documents into folders and categories.
- Invalid or oversized files are rejected with clear feedback.
- Users cannot read, mutate, or download another school's documents or storage objects, including by guessing IDs or paths.
- Unauthorized users cannot perform restricted operations.
- Empty/loading/error states and responsive layouts work on Documents and Settings.
- Tests cover validation, CRUD, permissions, and cross-tenant isolation.
- Development progress reflects only verified completion.
- Changes are delivered on a feature branch and merged to main only after review/checks pass.

## Risks / Decisions
- Exact permission keys and storage limits must follow existing EduNex conventions discovered during implementation; defaults will be documented before migration.
- Preview support depends on browser-safe MIME types; unsupported formats will offer download instead.
- Nested folders will be implemented only if compatible with existing schema/query patterns without weakening RLS; otherwise use a flat folder structure for the first release.
