-- RLS policies call this SECURITY DEFINER helper for tenant-scoped authorization.
-- Grant only the execution right required by authenticated API requests.
grant execute on function private.has_school_table_permission(uuid, text, text, text) to authenticated;
