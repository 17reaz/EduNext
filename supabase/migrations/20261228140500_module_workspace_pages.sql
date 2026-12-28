-- Operational persistence for the remaining module workspace pages.
-- Forward-only: existing domain tables and records are intentionally untouched.

create table if not exists operations.module_workspace_records (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  module_key text not null check (module_key in (
    'acl-system','inventory','library','transport','accounts',
    'communications','material-distribution','alumni','resources'
  )),
  page_key text not null,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  status text not null default 'active' check (char_length(status) between 1 and 40),
  summary text,
  record_data jsonb not null default '{}'::jsonb check (jsonb_typeof(record_data) = 'object'),
  created_by uuid default auth.uid(),
  updated_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint module_workspace_page_key_check check (
    (module_key = 'acl-system' and page_key in ('audit-trail','institutions','print-template-catalog','payment-gateways','attendance-connections','critical-alerts','feature-announcements','bank-logs'))
    or (module_key = 'inventory' and page_key in ('purchases','fixed-assets','depreciation','reports'))
    or (module_key = 'library' and page_key in ('browse-books','patrons','overdue','reports'))
    or (module_key = 'transport' and page_key in ('fuel','maintenance','reports'))
    or (module_key = 'accounts' and page_key in ('vouchers','reports'))
    or (module_key = 'communications' and page_key in ('templates','newsletters'))
    or (module_key = 'material-distribution' and page_key = 'reports')
    or (module_key = 'alumni' and page_key = 'applications')
    or (module_key = 'resources' and page_key = 'documents')
  )
);

create index if not exists module_workspace_records_tenant_page_created_idx
  on operations.module_workspace_records (school_id, module_key, page_key, created_at desc)
  where archived_at is null;
create index if not exists module_workspace_records_tenant_status_idx
  on operations.module_workspace_records (school_id, module_key, page_key, status)
  where archived_at is null;

create table if not exists operations.module_workspace_settings (
  school_id uuid not null references core.schools(id) on delete cascade,
  module_key text not null check (module_key in (
    'acl-system','inventory','library','transport','accounts',
    'communications','material-distribution','resources'
  )),
  page_key text not null default 'settings' check (page_key = 'settings'),
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  primary key (school_id, module_key, page_key)
);

create table if not exists operations.module_workspace_events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  module_key text not null,
  page_key text not null,
  record_id uuid not null,
  operation text not null check (operation in ('INSERT','UPDATE','DELETE')),
  actor_id uuid,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index if not exists module_workspace_events_tenant_page_created_idx
  on operations.module_workspace_events (school_id, module_key, page_key, created_at desc);

alter table operations.module_workspace_records enable row level security;
alter table operations.module_workspace_settings enable row level security;
alter table operations.module_workspace_events enable row level security;

grant usage on schema operations to authenticated;
grant select, insert, update, delete on operations.module_workspace_records to authenticated;
grant select, insert, update on operations.module_workspace_settings to authenticated;
grant select on operations.module_workspace_events to authenticated;

drop policy if exists module_workspace_records_select on operations.module_workspace_records;
create policy module_workspace_records_select on operations.module_workspace_records
  for select to authenticated
  using (private.has_school_permission(
    school_id, module_key || '.' || replace(page_key, '-', '_') || '.view'
  ));

drop policy if exists module_workspace_records_insert on operations.module_workspace_records;
create policy module_workspace_records_insert on operations.module_workspace_records
  for insert to authenticated
  with check (private.has_school_permission(
    school_id, module_key || '.' || replace(page_key, '-', '_') || '.create'
  ));

drop policy if exists module_workspace_records_update on operations.module_workspace_records;
create policy module_workspace_records_update on operations.module_workspace_records
  for update to authenticated
  using (private.has_school_permission(
    school_id, module_key || '.' || replace(page_key, '-', '_') || '.update'
  ))
  with check (private.has_school_permission(
    school_id, module_key || '.' || replace(page_key, '-', '_') || '.update'
  ));

drop policy if exists module_workspace_records_delete on operations.module_workspace_records;
create policy module_workspace_records_delete on operations.module_workspace_records
  for delete to authenticated
  using (private.has_school_permission(
    school_id, module_key || '.' || replace(page_key, '-', '_') || '.delete'
  ));

drop policy if exists module_workspace_settings_select on operations.module_workspace_settings;
create policy module_workspace_settings_select on operations.module_workspace_settings
  for select to authenticated
  using (private.has_school_permission(school_id, module_key || '.settings.view'));

drop policy if exists module_workspace_settings_insert on operations.module_workspace_settings;
create policy module_workspace_settings_insert on operations.module_workspace_settings
  for insert to authenticated
  with check (private.has_school_permission(school_id, module_key || '.settings.update'));

drop policy if exists module_workspace_settings_update on operations.module_workspace_settings;
create policy module_workspace_settings_update on operations.module_workspace_settings
  for update to authenticated
  using (private.has_school_permission(school_id, module_key || '.settings.update'))
  with check (private.has_school_permission(school_id, module_key || '.settings.update'));

drop policy if exists module_workspace_events_select on operations.module_workspace_events;
create policy module_workspace_events_select on operations.module_workspace_events
  for select to authenticated
  using (private.has_school_permission(
    school_id, module_key || '.' || replace(page_key, '-', '_') || '.view'
  ));

-- Audit rows are inserted only by the trigger; clients receive SELECT only.
create or replace function private.capture_module_workspace_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_row jsonb;
begin
  if auth.uid() is null then
    raise exception 'Authenticated actor required';
  end if;

  if tg_op = 'DELETE' then
    v_row := to_jsonb(old);
  else
    v_row := to_jsonb(new);
  end if;

  insert into operations.module_workspace_events (
    school_id, module_key, page_key, record_id, operation,
    actor_id, old_data, new_data
  ) values (
    (v_row ->> 'school_id')::uuid,
    v_row ->> 'module_key',
    v_row ->> 'page_key',
    (v_row ->> 'id')::uuid,
    tg_op,
    auth.uid(),
    case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) else null end,
    case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) else null end
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$function$;

revoke all on function private.capture_module_workspace_event() from public, anon, authenticated;

drop trigger if exists module_workspace_records_audit on operations.module_workspace_records;
create trigger module_workspace_records_audit
  after insert or update or delete on operations.module_workspace_records
  for each row execute function private.capture_module_workspace_event();

create or replace function operations.touch_module_workspace_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$function$;

drop trigger if exists module_workspace_records_touch on operations.module_workspace_records;
create trigger module_workspace_records_touch
  before update on operations.module_workspace_records
  for each row execute function operations.touch_module_workspace_updated_at();

drop trigger if exists module_workspace_settings_touch on operations.module_workspace_settings;
create trigger module_workspace_settings_touch
  before update on operations.module_workspace_settings
  for each row execute function operations.touch_module_workspace_updated_at();

-- Register granular permissions for the new pages. Existing Owner/Admin behavior is preserved.
with pages(module_key, page_key, page_title) as (
  values
    ('acl-system','audit-trail','Audit Trail'),
    ('acl-system','institutions','Institutions'),
    ('acl-system','print-template-catalog','Print template catalog'),
    ('acl-system','payment-gateways','Payment gateways'),
    ('acl-system','attendance-connections','Attendance connections'),
    ('acl-system','critical-alerts','Critical alerts'),
    ('acl-system','feature-announcements','Feature announcements'),
    ('acl-system','bank-logs','Bank logs'),
    ('inventory','purchases','Purchases'),
    ('inventory','fixed-assets','Fixed assets'),
    ('inventory','depreciation','Depreciation'),
    ('inventory','reports','Reports'),
    ('library','browse-books','Browse books'),
    ('library','patrons','Patrons'),
    ('library','overdue','Overdue'),
    ('library','reports','Reports'),
    ('transport','fuel','Fuel'),
    ('transport','maintenance','Maintenance'),
    ('transport','reports','Reports'),
    ('accounts','vouchers','Vouchers'),
    ('accounts','reports','Reports'),
    ('communications','templates','Templates'),
    ('communications','newsletters','Newsletters'),
    ('material-distribution','reports','Reports'),
    ('alumni','applications','Applications'),
    ('resources','documents','Documents')
), actions(action_key, action_label) as (
  values ('view','View'),('create','Create'),('update','Update'),('delete','Delete')
)
insert into identity.permissions(permission_key, description)
select p.module_key || '.' || replace(p.page_key, '-', '_') || '.' || a.action_key,
       a.action_label || ' ' || lower(p.page_title) || ' in ' || p.module_key
from pages p cross join actions a
on conflict (permission_key) do update set description = excluded.description;

insert into identity.role_permissions(role_id, permission_id)
select r.id, p.id
from identity.roles r
join identity.permissions p on p.permission_key like any (array[
  'acl-system.audit_trail.%','acl-system.institutions.%','acl-system.print_template_catalog.%',
  'acl-system.payment_gateways.%','acl-system.attendance_connections.%','acl-system.critical_alerts.%',
  'acl-system.feature_announcements.%','acl-system.bank_logs.%',
  'inventory.purchases.%','inventory.fixed_assets.%','inventory.depreciation.%','inventory.reports.%',
  'library.browse_books.%','library.patrons.%','library.overdue.%','library.reports.%',
  'transport.fuel.%','transport.maintenance.%','transport.reports.%',
  'accounts.vouchers.%','accounts.reports.%','communications.templates.%','communications.newsletters.%',
  'material-distribution.reports.%','alumni.applications.%','resources.documents.%'
])
where r.name = 'Admin'
on conflict do nothing;
