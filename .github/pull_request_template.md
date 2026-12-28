## Summary

<!-- Describe what changed and why. -->

## Type of change

- [ ] Feature
- [ ] Bug fix
- [ ] Hotfix
- [ ] Release
- [ ] Refactor
- [ ] Documentation
- [ ] Security

## Branch workflow

- Source branch: `feature/*`, `fix/*`, `hotfix/*`, or `release/*`
- Target branch: `develop` (integration), `main` (production), or `release/*` / `hotfix/*`
- [ ] Branch name follows `feature/*`, `fix/*`, `hotfix/*`, or `release/*`

## Checklist

- [ ] Changes are limited to the requested scope
- [ ] UI and code follow `docs/AI_UI_STANDARDS.md` where relevant
- [ ] Tenant isolation and backend authorization are preserved
- [ ] No secrets or service-role keys were added
- [ ] Loading, empty, error and success states are handled
- [ ] `bun run typecheck` passes
- [ ] `bun run lint` passes
- [ ] `bun run build` passes

## Database/security impact

<!-- List migrations, RLS/RPC/Edge Function changes, or write `None`. -->
