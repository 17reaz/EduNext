# EduNex Module Architecture

## Source of truth

- `src/config/school-modules.ts` defines all 18 school modules and 117 child pages in one typed navigation/page registry.
- Each child page has a stable module slug, page slug, page kind, route and future permission key.
- The dashboard reads the same registry for navigation. Do not duplicate menu definitions inside page components.

## Page rendering

- `src/components/modules/module-page-view.tsx` is the reusable parent-aware page blueprint.
- Every module now has `api/`, `components/`, `hooks/`, `pages/`, `schemas/` and `types/` scaffold folders under `src/features/<module>/`; `.gitkeep` files preserve the empty folders until real code is added.
- A module page receives its parent module and child page configuration. Shared heading, metrics, toolbar, filter, create action and empty table patterns are reused.
- The current screens are UI blueprints only. Placeholder metrics and empty states are intentional; they do not imply connected business data or working CRUD.
- Existing implemented Student and Staff pages remain separate feature pages and should be connected to the matching menu entries rather than replaced by placeholders.

## Feature-first folder convention

```text
src/
  config/
    school-modules.ts
  components/
    layout/       # application shell, sidebar, header
    modules/      # reusable module page composition
    data/         # tables, filters, pagination, empty states
    forms/        # shared form fields and form layouts
  features/
    <module>/
      api/        # Supabase queries and RPC adapters
      components/ # module-specific UI
      hooks/      # module-specific state/query hooks
      pages/      # module-specific page implementations
      schemas/    # Zod validation schemas
      types/      # domain types
      index.ts
  pages/          # public/auth/onboarding and top-level route pages
```

## Page kinds

- `overview`: module landing and summary.
- `list`: searchable/filterable records table.
- `form`: create/request workflow.
- `report`: reporting and data-check workspace.
- `settings`: module configuration.
- `workspace`: focused operational page using the shared workspace layout.

## RBAC contract

Every page config carries a future `<module>.<page>.view` permission key. Navigation visibility is not authorization. Enforce permissions in trusted RPC/API functions and RLS before connecting real data. The current all-visible menu is a development preview only.

## Implementation boundary

This step creates the navigation registry, 108 module subfolders and consistent UI blueprints for all 117 entries. It does not create 117 independent business implementations, database tables, RPCs or permissions. Those should be delivered module-by-module with tests and least-privilege access.
