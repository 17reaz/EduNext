# Client and server state management

EduNex uses **Zustand** for client-only UI state and **TanStack React Query** for
remote/server state. The two tools have intentionally separate responsibilities.

## Responsibilities

| Concern | Owner | Examples |
| --- | --- | --- |
| Remote data | TanStack Query | Students, attendance, fees, exams, staff, reports |
| Remote mutations | TanStack Query | Create/update/delete, approve/reject, publish |
| Transient UI | Zustand | Sidebar, command palette, selected UI module, dialogs |
| Authentication | Existing AuthProvider | Supabase session and authenticated user |
| Form editing | Local component/form state | Unsaved input and validation state |

Never copy query results into Zustand. Never use Zustand as a replacement for
Supabase RLS or server-side authorization.

## TanStack Query conventions

- Use the shared `queryClient` from `src/lib/query-client.ts`.
- Use a feature-owned query-key factory, e.g.
  `["students", schoolId, "list", filters]`.
- Include the tenant/school ID in every school-scoped query key.
- Keep Supabase/API calls in the feature's API/service layer.
- Keep `useQuery` / `useMutation` orchestration in feature hooks.
- Invalidate the narrowest affected keys after successful mutations.
- Pass an AbortSignal to supported requests and honor it in the API layer.
- Do not fetch protected data before the active school and user context are ready.
- Handle loading, empty, error, and success states in the consuming page.

## Zustand conventions

- Use small selectors: `useAppStore((state) => state.sidebarOpen)`.
- Keep only serializable, client-owned UI state in stores.
- Do not store Supabase sessions, permissions, or remote records in Zustand.
- Avoid persisting school-sensitive state to local storage unless a feature
  explicitly requires it and documents its reset/security behavior.

## Incremental module migration

1. Establish the shared provider, query client, and UI store.
2. Migrate one module at a time: API functions, query keys, hooks, then pages.
3. Preserve existing business rules, RLS behavior, and public interfaces.
4. Add query/mutation tests and verify tenant isolation for each migrated module.
5. Remove old fetching/state patterns only after all consumers are migrated.

A module is not considered migrated merely because its page imports
`useQuery`; its API boundary, cache keys, mutation invalidation, and states must
also follow these conventions.
