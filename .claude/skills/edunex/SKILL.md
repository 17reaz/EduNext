---
name: edunex
description: Work on the EduNex multi-tenant School ERP codebase. Use for feature work, routing, React/TypeScript, Supabase, database/RLS, UI, debugging, and repository maintenance.
---

# EduNex coding skill

Before coding, read `docs/AI_CONTEXT.md` and `docs/plan.md` at the repository root. For non-trivial work, create/update one canonical `specs/<feature>.md` plan (or `docs/plan.md` for cross-cutting work), get user approval before implementation, and record scope, acceptance criteria, DB/API impact and verification. For UI/component tasks, also read `docs/AI_UI_STANDARDS.md` and follow its mandatory human-readable code, parent-child composition, shadcn/ui and UX consistency rules. The context file contains the compact architecture, route map, security rules and token-saving workflow.

Follow that context strictly. Inspect only files needed for the task, make the smallest targeted changes, preserve existing behavior, and run relevant checks. Do not repeatedly load the full README or unrelated source files. Never expose service-role credentials or bypass tenant RLS/RBAC.
