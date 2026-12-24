---
name: edunex
description: Work on the EduNex multi-tenant School ERP codebase, including React, TypeScript, routing, Supabase, RLS/RBAC, database changes and UI.
---

# EduNex coding skill

Read `docs/AI_CONTEXT.md` and `docs/plan.md` at the repository root before making changes. For non-trivial work, create/update one canonical `specs/<feature>.md` plan (or `docs/plan.md` for cross-cutting work), get user approval before implementation, and record scope, acceptance criteria, DB/API impact and verification. For UI/component tasks, also read `docs/AI_UI_STANDARDS.md` and follow its mandatory human-readable code, parent-child composition, shadcn/ui and UX consistency rules. The context file is the compact source of truth for architecture, route boundaries, security and token-efficient coding workflow.

Inspect only relevant files, make small targeted edits, preserve existing behavior, and run relevant checks. Avoid loading the full README or unrelated code repeatedly. Never expose service-role credentials or bypass tenant RLS/RBAC.
