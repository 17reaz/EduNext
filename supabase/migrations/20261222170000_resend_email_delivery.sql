-- Resend-backed school email delivery and tenant-scoped email logs.
insert into identity.permissions (permission_key, description)
values ('communications.email.send', 'Send transactional email messages from the school workspace')
on conflict (permission_key) do update
set description = excluded.description;

create or replace function public.can_send_school_email(p_school_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_school_permission(p_school_id, 'communications.email.send');
$$;

revoke all on function public.can_send_school_email(uuid) from public, anon;
grant execute on function public.can_send_school_email(uuid) to authenticated;

create table if not exists communications.email_logs (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  recipient_email text not null,
  subject text not null,
  status text not null check (status in ('sent', 'failed')),
  provider_message_id text,
  error_message text,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists email_logs_school_created_idx
  on communications.email_logs (school_id, created_at desc);

alter table communications.email_logs enable row level security;
grant select, insert on communications.email_logs to authenticated;

drop policy if exists email_logs_school_member_read on communications.email_logs;
create policy email_logs_school_member_read
  on communications.email_logs
  for select to authenticated
  using (private.is_school_member(school_id));

drop policy if exists email_logs_authorized_send_insert on communications.email_logs;
create policy email_logs_authorized_send_insert
  on communications.email_logs
  for insert to authenticated
  with check (
    private.has_school_permission(school_id, 'communications.email.send')
    and created_by = (select auth.uid())
  );
