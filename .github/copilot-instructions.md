# GitHub Copilot instructions

## Repository issue triage

When asked to audit this repository or create issues from a code review, report only actionable, evidence-backed findings in these categories:

- Confirmed bugs or incorrect behavior.
- Missing or insufficient input validation.
- Security risks, including authentication, authorization, tenant isolation, and Supabase Row Level Security (RLS) gaps.
- Demonstrable performance bottlenecks.
- Dead or unreachable code with evidence that it is unused.

Do not create issues for personal style preferences, subjective UI opinions, cosmetic formatting, speculative risks, or refactoring preferences without a concrete maintenance or reliability impact.

### Required workflow

1. Inspect the relevant implementation and configuration. Verify each suspected finding against the actual code and its call sites before reporting it.
2. Search the repository's existing **open issues** before creating anything. Compare the underlying root cause and affected behavior, not just the title. If an equivalent issue already exists, do not create a duplicate; reference the existing issue in the audit summary.
3. Create an issue only when the finding is specific, reproducible or directly evidenced, and actionable. If evidence is insufficient, report it as an unconfirmed observation outside the issue tracker.
4. Do not modify application code, configuration, migrations, or tests as part of an issue-audit task. Issue creation is documentation only.
5. Apply labels to every issue created by Copilot:
   - Always include `ai-triage`.
   - Include exactly the most relevant category label: `bug`, `security`, `performance`, or `tech-debt`.
   - Include exactly one priority label: `priority:high`, `priority:medium`, or `priority:low`.
6. If a required label is missing from the repository, report that clearly; do not silently substitute a different label.

### Required issue format

Every issue body must contain all four sections below:

## Location
- File: `path/to/file`
- Symbol: `FunctionName` or `ComponentName` (include line numbers when available)

## Problem
Describe the concrete defect or risk and the evidence supporting it. Avoid assumptions.

## Impact
- Severity: `critical`, `high`, `medium`, or `low`
- Explain the specific effect on users, data integrity, availability, security, or maintainability.

## Suggested Fix
Give concise implementation direction only. Do not include a patch or directly edit code while performing issue triage.

### Severity and priority guidance

- `critical`: active, broadly exploitable security exposure, major data loss/corruption, or production-wide outage.
- `high`: serious security boundary failure, significant data exposure, or a major user-facing feature failure.
- `medium`: limited but meaningful functional, validation, or performance defect.
- `low`: contained dead code or lower-impact technical debt with a clear maintenance cost.

Choose the matching priority label based on the same impact assessment. Do not inflate severity. Use `priority:high` for critical/high, `priority:medium` for medium, and `priority:low` for low.

### Final audit summary

After the audit, summarize created issue links, existing duplicate issue links, and any observations intentionally not filed. Never claim an issue was created unless GitHub confirms it.
