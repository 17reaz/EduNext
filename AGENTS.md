# Instructions for AI coding agents

For EduNex-specific architecture and development rules, read `docs/AI_CONTEXT.md` and `docs/plan.md` first. Before non-trivial implementation, create or update one canonical `specs/<feature>.md` (or `docs/plan.md` for cross-cutting work), get user approval, and record scope, acceptance criteria, DB/API impact and verification. For UI/component work, also read `docs/AI_UI_STANDARDS.md`. Use the `edunex` skill in `.agents/skills/edunex/SKILL.md` when available.

Keep context small: inspect only files relevant to the requested change, avoid full-repository dumps, make targeted edits, preserve existing behavior, and report checks honestly. Security and tenant-isolation rules in `docs/AI_CONTEXT.md` are mandatory.
