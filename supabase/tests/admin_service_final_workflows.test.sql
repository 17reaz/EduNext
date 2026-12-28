-- Admin Service final-workflow guardrails.
-- Run with: supabase test db
begin;
select plan(7);

select ok(
  (select relrowsecurity from pg_class where oid='admin_service.approval_events'::regclass)
  and (select relrowsecurity from pg_class where oid='admin_service.sla_alerts'::regclass),
  'Approval history and SLA alerts enforce row-level security'
);

select ok(
  has_function_privilege('authenticated','admin_service.decide_request_approval(uuid,uuid,text,text)','EXECUTE')
  and has_function_privilege('authenticated','public.get_admin_service_staff(uuid)','EXECUTE'),
  'Authenticated users can call permission-checked approval and staff RPCs'
);

select ok(
  not has_function_privilege('authenticated','admin_service.guard_request_staff()','EXECUTE')
  and not has_function_privilege('authenticated','admin_service.record_approver_assignment_event()','EXECUTE'),
  'Trigger-only request guard and audit functions cannot be called directly'
);

select ok(
  exists(select 1 from pg_trigger where tgrelid='admin_service.requests'::regclass and tgname='admin_service_request_staff_guard' and not tgisinternal)
  and exists(select 1 from pg_trigger where tgrelid='admin_service.requests'::regclass and tgname='admin_service_approver_assignment_event' and not tgisinternal),
  'School staff assignment validation and approver audit triggers are installed'
);

select ok(
  exists(select 1 from pg_constraint where conrelid='admin_service.approval_events'::regclass and contype='f')
  and exists(select 1 from pg_constraint where conrelid='admin_service.sla_alerts'::regclass and contype='f'),
  'Approval and SLA records have enforced relational integrity'
);

select ok(
  not has_table_privilege('authenticated','admin_service.approval_events','INSERT')
  and not has_table_privilege('authenticated','admin_service.sla_alerts','INSERT')
  and not has_column_privilege('authenticated','admin_service.sla_alerts','recipient_id','UPDATE'),
  'Approval events are append-only and SLA users can only acknowledge alerts'
);

select ok(
  exists(select 1 from pg_trigger where tgrelid='admin_service.requests'::regclass and tgname='admin_service_approval_transition_guard' and not tgisinternal),
  'Approval decisions are guarded against direct table updates'
);

select * from finish();
rollback;
