begin;

create table if not exists communications.message_templates (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 120),
  code text not null check (code ~ '^[A-Z0-9_-]{2,60}$'),
  channel text not null check (channel in ('email','sms','internal')),
  subject text,
  body text not null check (length(btrim(body)) between 1 and 10000),
  status text not null default 'draft' check (status in ('draft','active','archived')),
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, code),
  unique (school_id, id)
);
create index if not exists communications_templates_school_updated_idx
  on communications.message_templates(school_id, updated_at desc);

create table if not exists communications.audience_groups (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 120),
  description text,
  recipients jsonb not null default '[]'::jsonb
    check (jsonb_typeof(recipients) = 'array' and jsonb_array_length(recipients) <= 5000),
  is_active boolean not null default true,
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id)
);
create index if not exists communications_audience_school_name_idx
  on communications.audience_groups(school_id, name);

create table if not exists communications.campaigns (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  audience_group_id uuid not null,
  name text not null check (length(btrim(name)) between 1 and 160),
  channel text not null check (channel in ('email','sms')),
  subject text,
  body text not null check (length(btrim(body)) between 1 and 10000),
  status text not null default 'draft'
    check (status in ('draft','scheduled','sending','sent','partially_sent','failed','cancelled')),
  scheduled_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  constraint campaigns_school_audience_fk
    foreign key (school_id, audience_group_id)
    references communications.audience_groups(school_id, id) on delete restrict,
  constraint campaigns_email_subject_check check (channel <> 'email' or nullif(btrim(subject),'') is not null)
);
create index if not exists communications_campaigns_school_created_idx
  on communications.campaigns(school_id, created_at desc);

create table if not exists communications.campaign_deliveries (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  campaign_id uuid,
  channel text not null check (channel in ('email','sms','internal')),
  recipient text not null,
  recipient_name text,
  subject text,
  status text not null check (status in ('queued','processing','sent','failed','delivered','bounced','review')),
  provider_message_id text,
  error_message text,
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  constraint campaign_deliveries_school_campaign_fk
    foreign key (school_id, campaign_id)
    references communications.campaigns(school_id, id) on delete set null
);
create index if not exists communications_deliveries_school_created_idx
  on communications.campaign_deliveries(school_id, created_at desc);
create index if not exists communications_deliveries_campaign_idx
  on communications.campaign_deliveries(school_id, campaign_id, created_at desc);

create table if not exists communications.newsletters (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 180),
  subject text,
  body text not null check (length(btrim(body)) between 1 and 20000),
  status text not null default 'draft' check (status in ('draft','scheduled','published','archived')),
  publish_at timestamptz,
  created_by uuid default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id)
);
create index if not exists communications_newsletters_school_publish_idx
  on communications.newsletters(school_id, publish_at desc nulls last);

create table if not exists communications.school_settings (
  school_id uuid primary key references core.schools(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_by uuid default auth.uid() references auth.users(id),
  updated_at timestamptz not null default now()
);

alter table communications.message_templates enable row level security;
alter table communications.audience_groups enable row level security;
alter table communications.campaigns enable row level security;
alter table communications.campaign_deliveries enable row level security;
alter table communications.newsletters enable row level security;
alter table communications.school_settings enable row level security;

grant select, insert, update, delete on communications.message_templates to authenticated;
grant select, insert, update, delete on communications.audience_groups to authenticated;
grant select, insert, update, delete on communications.campaigns to authenticated;
grant select, insert, update on communications.campaign_deliveries to authenticated;
grant select, insert, update, delete on communications.newsletters to authenticated;
grant usage on schema communications to authenticated;\ngrant select, insert, update on communications.school_settings to authenticated;

drop policy if exists email_logs_school_member_read on communications.email_logs;
create policy email_logs_school_member_read on communications.email_logs for select to authenticated
using (private.has_school_permission(school_id,'communications.delivery_logs.view'));

drop policy if exists communications_templates_select on communications.message_templates;
create policy communications_templates_select on communications.message_templates for select to authenticated
using (private.has_school_permission(school_id,'communications.templates.view'));
drop policy if exists communications_templates_insert on communications.message_templates;
create policy communications_templates_insert on communications.message_templates for insert to authenticated
with check (private.has_school_permission(school_id,'communications.templates.create') and created_by = (select auth.uid()));
drop policy if exists communications_templates_update on communications.message_templates;
create policy communications_templates_update on communications.message_templates for update to authenticated
using (private.has_school_permission(school_id,'communications.templates.update'))
with check (private.has_school_permission(school_id,'communications.templates.update'));
drop policy if exists communications_templates_delete on communications.message_templates;
create policy communications_templates_delete on communications.message_templates for delete to authenticated
using (private.has_school_permission(school_id,'communications.templates.delete'));

drop policy if exists communications_audiences_select on communications.audience_groups;
create policy communications_audiences_select on communications.audience_groups for select to authenticated
using (private.has_school_permission(school_id,'communications.audiences.view'));
drop policy if exists communications_audiences_insert on communications.audience_groups;
create policy communications_audiences_insert on communications.audience_groups for insert to authenticated
with check (private.has_school_permission(school_id,'communications.audiences.create') and created_by = (select auth.uid()));
drop policy if exists communications_audiences_update on communications.audience_groups;
create policy communications_audiences_update on communications.audience_groups for update to authenticated
using (private.has_school_permission(school_id,'communications.audiences.update'))
with check (private.has_school_permission(school_id,'communications.audiences.update'));
drop policy if exists communications_audiences_delete on communications.audience_groups;
create policy communications_audiences_delete on communications.audience_groups for delete to authenticated
using (private.has_school_permission(school_id,'communications.audiences.delete'));

drop policy if exists communications_campaigns_select on communications.campaigns;
create policy communications_campaigns_select on communications.campaigns for select to authenticated
using (private.has_school_permission(school_id,'communications.campaigns.view'));
drop policy if exists communications_campaigns_insert on communications.campaigns;
create policy communications_campaigns_insert on communications.campaigns for insert to authenticated
with check (private.has_school_permission(school_id,'communications.campaigns.create') and created_by = (select auth.uid()));
drop policy if exists communications_campaigns_update on communications.campaigns;
create policy communications_campaigns_update on communications.campaigns for update to authenticated
using (private.has_school_permission(school_id,'communications.campaigns.update'))
with check (private.has_school_permission(school_id,'communications.campaigns.update'));
drop policy if exists communications_campaigns_delete on communications.campaigns;
create policy communications_campaigns_delete on communications.campaigns for delete to authenticated
using (private.has_school_permission(school_id,'communications.campaigns.delete'));

drop policy if exists communications_deliveries_select on communications.campaign_deliveries;
create policy communications_deliveries_select on communications.campaign_deliveries for select to authenticated
using (private.has_school_permission(school_id,'communications.delivery_logs.view'));
drop policy if exists communications_deliveries_insert on communications.campaign_deliveries;
create policy communications_deliveries_insert on communications.campaign_deliveries for insert to authenticated
with check (
  created_by = (select auth.uid()) and (
    (private.has_school_permission(school_id,'communications.email.send') and channel='email')
    or (private.has_school_permission(school_id,'communications.sms.send') and channel='sms')
    or private.has_school_permission(school_id,'communications.messages.send')
  )
);

drop policy if exists communications_deliveries_update on communications.campaign_deliveries;
create policy communications_deliveries_update on communications.campaign_deliveries for update to authenticated
using (
  (channel='email' and private.has_school_permission(school_id,'communications.email.send'))
  or (channel='sms' and private.has_school_permission(school_id,'communications.sms.send'))
  or private.has_school_permission(school_id,'communications.messages.send')
)
with check (
  (channel='email' and private.has_school_permission(school_id,'communications.email.send'))
  or (channel='sms' and private.has_school_permission(school_id,'communications.sms.send'))
  or private.has_school_permission(school_id,'communications.messages.send')
);

create unique index if not exists communications_campaign_recipient_once_idx
  on communications.campaign_deliveries(school_id, campaign_id, channel, recipient)
  where campaign_id is not null;

drop policy if exists communications_newsletters_select on communications.newsletters;
create policy communications_newsletters_select on communications.newsletters for select to authenticated
using (private.has_school_permission(school_id,'communications.newsletters.view'));
drop policy if exists communications_newsletters_insert on communications.newsletters;
create policy communications_newsletters_insert on communications.newsletters for insert to authenticated
with check (private.has_school_permission(school_id,'communications.newsletters.create') and created_by = (select auth.uid()));
drop policy if exists communications_newsletters_update on communications.newsletters;
create policy communications_newsletters_update on communications.newsletters for update to authenticated
using (private.has_school_permission(school_id,'communications.newsletters.update'))
with check (private.has_school_permission(school_id,'communications.newsletters.update'));
drop policy if exists communications_newsletters_delete on communications.newsletters;
create policy communications_newsletters_delete on communications.newsletters for delete to authenticated
using (private.has_school_permission(school_id,'communications.newsletters.delete'));

drop policy if exists communications_settings_select on communications.school_settings;
create policy communications_settings_select on communications.school_settings for select to authenticated
using (private.has_school_permission(school_id,'communications.settings.view'));
drop policy if exists communications_settings_insert on communications.school_settings;
create policy communications_settings_insert on communications.school_settings for insert to authenticated
with check (private.has_school_permission(school_id,'communications.settings.update') and updated_by = (select auth.uid()));
drop policy if exists communications_settings_update on communications.school_settings;
create policy communications_settings_update on communications.school_settings for update to authenticated
using (private.has_school_permission(school_id,'communications.settings.update'))
with check (private.has_school_permission(school_id,'communications.settings.update'));

-- Explicit, tenant-scoped permission catalog. Owner bypass is handled by the shared RBAC helper.
with permissions(permission_key, description) as (values
 ('communications.messages.view','View school message activity'),
 ('communications.messages.create','Compose school messages'),
 ('communications.messages.send','Send internal school messages'),
 ('communications.templates.view','View message templates'),
 ('communications.templates.create','Create message templates'),
 ('communications.templates.update','Update message templates'),
 ('communications.templates.delete','Delete message templates'),
 ('communications.audiences.view','View communication audience groups'),
 ('communications.audiences.create','Create communication audience groups'),
 ('communications.audiences.update','Update communication audience groups'),
 ('communications.audiences.delete','Delete communication audience groups'),
 ('communications.campaigns.view','View communication campaigns'),
 ('communications.campaigns.create','Create communication campaigns'),
 ('communications.campaigns.update','Update communication campaigns'),
 ('communications.campaigns.delete','Delete communication campaigns'),
 ('communications.delivery_logs.view','View delivery logs and analytics'),
 ('communications.newsletters.view','View newsletters'),
 ('communications.newsletters.create','Create newsletters'),
 ('communications.newsletters.update','Update newsletters'),
 ('communications.newsletters.delete','Delete newsletters'),
 ('communications.settings.view','View communications settings'),
 ('communications.settings.update','Update communications settings')
)
insert into identity.permissions(permission_key,description)
select permission_key,description from permissions
on conflict(permission_key) do update set description=excluded.description;

insert into identity.role_permissions(role_id,permission_id)
select r.id,p.id from identity.roles r cross join identity.permissions p
where r.name='Admin' and p.permission_key like 'communications.%'
on conflict do nothing;

-- Updated timestamps for mutable records.
create or replace function communications.touch_updated_at()
returns trigger language plpgsql set search_path='' as $$
begin new.updated_at = now(); return new; end;
$$;
revoke all on function communications.touch_updated_at() from public, anon, authenticated;
drop trigger if exists message_templates_touch_updated on communications.message_templates;
create trigger message_templates_touch_updated before update on communications.message_templates
for each row execute function communications.touch_updated_at();
drop trigger if exists audience_groups_touch_updated on communications.audience_groups;
create trigger audience_groups_touch_updated before update on communications.audience_groups
for each row execute function communications.touch_updated_at();
drop trigger if exists campaigns_touch_updated on communications.campaigns;
create trigger campaigns_touch_updated before update on communications.campaigns
for each row execute function communications.touch_updated_at();
drop trigger if exists newsletters_touch_updated on communications.newsletters;
create trigger newsletters_touch_updated before update on communications.newsletters
for each row execute function communications.touch_updated_at();

commit;
