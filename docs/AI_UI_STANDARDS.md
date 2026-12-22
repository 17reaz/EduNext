# EduNex UI and component engineering standards

These rules apply to every AI-assisted UI change. The goal is a consistent, polished, accessible ERP experience and code that another developer can understand and maintain.

## 1. Component hierarchy and parent-child ownership

- Build UI as a clear composition: App/route → page → feature section → reusable component → primitive.
- A page owns page-level orchestration, selected workspace context and composition. Feature sections own one coherent area. Small reusable components own focused presentation or interaction.
- Keep parent components responsible for passing explicit, typed props and callbacks. Keep child components focused; do not let deeply nested children reach into unrelated page state or duplicate data fetching.
- Keep data access and business rules in feature APIs/hooks, not inside generic visual components.
- Split a component when it has multiple unrelated responsibilities, repeated markup, complex conditional branches, or becomes difficult to scan. Avoid both giant page components and unnecessary one-line wrapper components.
- Prefer composition and children/slots over large components with many boolean flags. Use explicit names such as StudentForm, StudentTable, StaffFilters and PageHeader.
- Keep files and functions readable. Use descriptive names, small functions, early returns where helpful, consistent formatting, and comments only for non-obvious decisions. Avoid cryptic abbreviations, deeply nested ternaries, giant JSX blocks and clever one-liners.

## 2. shadcn/ui is the default UI system

- Use the existing shadcn/ui components from the project's shared UI component directory for buttons, inputs, labels, selects, dialogs, sheets, dropdowns, tabs, tables, cards, badges, alerts, skeletons, tooltips and other standard controls.
- Before creating a new control, inspect and reuse the existing shared component. Do not install another UI library or build a parallel design system for a normal feature.
- Use Radix-based shadcn patterns and lucide-react icons consistently. Icons must have accessible labels when they are the only visible control content.
- Use Tailwind utility classes and existing CSS variables/design tokens. Do not introduce arbitrary colors, random shadows, inconsistent radii, one-off typography scales or hard-coded theme colors when a shared token exists.
- If a required shadcn component is missing, add it using the repository's established shadcn conventions and dependencies; do not copy a different project's implementation blindly.

## 3. Consistent ERP UX

- Preserve the shared authenticated dashboard shell: sidebar, top bar, page toolbar, content width, spacing and responsive behavior. Feature pages must render inside the shell rather than creating a second app-like header/sidebar.
- Use consistent page structure: page title and short description, primary action, optional filters/search, then the main content area.
- Prefer compact, clean, professional data-dense layouts appropriate for a school ERP. Keep column alignment, action placement, button sizes, spacing and heading hierarchy consistent across modules.
- Use the same interaction pattern for similar tasks across Student, Staff, Attendance, Academics and Finance modules.
- Every data-driven view must handle loading, empty, error and success states. Prefer shared Skeleton, Empty State, Alert and Toast patterns already in the project.
- Forms need visible labels, sensible grouping, validation messages, disabled/submitting states and clear success/error feedback. Use existing Zod/form conventions where present.
- Destructive actions require a confirmation dialog. Use Dialog for focused confirmations and Sheet for contextual create/edit flows when that matches existing patterns.
- Tables/lists need useful empty states, responsive behavior, clear row actions and predictable sorting/filtering. Do not add fake data or nonfunctional buttons.
- Ensure keyboard navigation, visible focus, semantic HTML, accessible names, adequate contrast and usable touch targets. Never rely on color alone to communicate status.
- Support mobile and desktop. Avoid horizontal overflow; for dense tables use the project's established responsive table strategy.

## 4. Design consistency and reuse

- Before coding, inspect one or two nearby, well-implemented pages/components and follow their patterns.
- Reuse existing shared components and hooks. If the same UI pattern is needed in multiple modules, extract a shared component only after confirming the use cases are genuinely the same.
- Do not duplicate the dashboard shell, page header, form field, empty state, modal or table patterns inside feature pages.
- Keep component APIs small, typed and explicit. Avoid passing entire database rows when a child only needs a few fields.
- Keep domain-specific wording and formatting in the feature layer; keep generic components domain-agnostic.

## 5. UX and behavior preservation

- Understand the current user flow before changing it. Preserve working behavior, permissions, route/query state, tenant context and existing visual conventions.
- Buttons, links, filters, tabs, pagination and menu items must do what their labels promise. Do not ship placeholder interactions disguised as working controls.
- Do not remove a feature or simplify a workflow just to make the UI easier to implement. If a requested change affects an established flow, update all relevant parent/child states and error paths.
- Keep form state predictable. Avoid uncontrolled duplication of the same state in parent and child components.
- Never bypass Supabase RLS, tenant scoping or backend authorization to make a UI flow appear to work.

## 6. Completion checklist for UI changes

- [ ] Existing dashboard shell and navigation remain intact.
- [ ] Parent/child component responsibilities are clear and props are typed.
- [ ] Existing shadcn/ui components and design tokens are reused.
- [ ] Loading, empty, error and success states are covered where relevant.
- [ ] Forms and destructive actions have proper validation/confirmation.
- [ ] Mobile layout, keyboard use and accessible labels are considered.
- [ ] No fake controls, duplicated shell or unrelated refactor was introduced.
- [ ] Relevant typecheck, lint and build commands were run, or the reason they were not run is stated.
