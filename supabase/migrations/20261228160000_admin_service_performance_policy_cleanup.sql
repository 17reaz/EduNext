-- Index Admin Service foreign keys and remove redundant permissive request policies.
begin;

create index if not exists admin_service_approval_events_actor_idx
  on admin_service.approval_events(actor_id);
create index if not exists admin_service_approval_events_approver_idx
  on admin_service.approval_events(approver_id);
create index if not exists admin_service_collections_collector_idx
  on admin_service.collections(collected_by);
create index if not exists admin_service_collections_reverser_idx
  on admin_service.collections(reversed_by);
create index if not exists admin_service_request_events_actor_idx
  on admin_service.request_events(actor_id);
create index if not exists admin_service_requests_school_service_idx
  on admin_service.requests(school_id,service_id);
create index if not exists admin_service_requests_approved_by_idx
  on admin_service.requests(approved_by);
create index if not exists admin_service_requests_approver_id_idx
  on admin_service.requests(approver_id);
create index if not exists admin_service_school_settings_updated_by_idx
  on admin_service.school_settings(updated_by);
create index if not exists admin_service_service_catalogue_created_by_idx
  on admin_service.service_catalogue(created_by);
create index if not exists admin_service_sla_alerts_recipient_idx
  on admin_service.sla_alerts(recipient_id);

-- These policies were exact duplicates of the permission-based policies.
-- Keep admin_service_requests_select because it also permits collection viewers.
drop policy if exists permission_delete on admin_service.requests;
drop policy if exists permission_insert on admin_service.requests;
drop policy if exists permission_update on admin_service.requests;
drop policy if exists tenant_member_select on admin_service.requests;

commit;
