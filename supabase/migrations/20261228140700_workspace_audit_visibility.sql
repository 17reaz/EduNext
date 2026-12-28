-- Allow the school audit-trail permission to read the school-wide workspace event stream.
-- Event rows remain immutable and client writes remain blocked by grants/RLS.

drop policy if exists module_workspace_events_select on operations.module_workspace_events;

create policy module_workspace_events_select
  on operations.module_workspace_events
  for select
  to authenticated
  using (private.has_school_permission(school_id, 'acl-system.audit_trail.view'));
