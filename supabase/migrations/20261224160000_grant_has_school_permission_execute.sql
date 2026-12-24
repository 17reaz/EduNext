-- Allow signed-in school members to evaluate the shared school permission helper.
-- The function itself performs the school membership + granular permission check.
-- Do not grant this helper to anon.
grant execute on function private.has_school_permission(uuid, text) to authenticated;
