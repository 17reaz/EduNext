-- Teaching & Self-Care: employee self-service and private staff inbox
create table if not exists communications.message_recipients (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references core.schools(id) on delete cascade,
  message_id uuid not null references communications.messages(id) on delete cascade,
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (message_id, recipient_user_id)
);
create index if not exists message_recipients_inbox_idx
  on communications.message_recipients (school_id, recipient_user_id, created_at desc);
alter table communications.message_recipients enable row level security;
revoke all on communications.message_recipients from anon, authenticated;
grant select, update on communications.message_recipients to authenticated;

drop policy if exists staff_inbox_recipient_read on communications.message_recipients;
create policy staff_inbox_recipient_read on communications.message_recipients
for select to authenticated
using (recipient_user_id = (select auth.uid()));
drop policy if exists staff_inbox_mark_read on communications.message_recipients;
create policy staff_inbox_mark_read on communications.message_recipients
for update to authenticated
using (recipient_user_id = (select auth.uid()))
with check (recipient_user_id = (select auth.uid()));

drop policy if exists staff_inbox_message_read on communications.messages;
create policy staff_inbox_message_read on communications.messages
for select to authenticated
using (
  private.has_school_table_permission(school_id, 'communications', 'messages', 'view')
  or created_by = (select auth.uid())
  or exists (
    select 1 from communications.message_recipients r
    where r.message_id = messages.id
      and r.school_id = messages.school_id
      and r.recipient_user_id = (select auth.uid())
  )
);

create or replace function public.send_staff_message(
  p_school_id uuid, p_recipient_user_id uuid, p_subject text, p_body text
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_sender uuid := auth.uid();
  v_message_id uuid;
begin
  if v_sender is null then raise exception 'Authentication required'; end if;
  if p_school_id is null or p_recipient_user_id is null then raise exception 'School and recipient are required'; end if;
  if nullif(pg_catalog.btrim(p_subject), '') is null or nullif(pg_catalog.btrim(p_body), '') is null then
    raise exception 'Subject and message are required';
  end if;
  if pg_catalog.length(p_subject) > 180 or pg_catalog.length(p_body) > 10000 then raise exception 'Message exceeds the allowed length'; end if;
  if not private.is_school_member(p_school_id) then raise exception 'You are not a member of this school'; end if;
  if not exists (select 1 from people.staff s where s.school_id=p_school_id and s.user_id=v_sender and s.status='active') then
    raise exception 'Only active school employees can send staff messages';
  end if;
  if not exists (select 1 from people.staff s where s.school_id=p_school_id and s.user_id=p_recipient_user_id and s.status='active') then
    raise exception 'Recipient is not an active employee of this school';
  end if;
  if v_sender = p_recipient_user_id then raise exception 'Choose another employee'; end if;
  insert into communications.messages (school_id,subject,body,channel,status,created_by)
  values (p_school_id,pg_catalog.btrim(p_subject),pg_catalog.btrim(p_body),'internal','sent',v_sender)
  returning id into v_message_id;
  insert into communications.message_recipients (school_id,message_id,recipient_user_id)
  values (p_school_id,v_message_id,p_recipient_user_id);
  return v_message_id;
end;
$$;
revoke all on function public.send_staff_message(uuid,uuid,text,text) from public, anon;
grant execute on function public.send_staff_message(uuid,uuid,text,text) to authenticated;

drop policy if exists staff_self_select on people.staff;
create policy staff_self_select on people.staff for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists staff_self_attendance_insert on public.hr_employee_attendance;
create policy staff_self_attendance_insert on public.hr_employee_attendance
for insert to authenticated
with check (
  attendance_date = current_date and status = 'present' and check_out is null
  and recorded_by = (select auth.uid())
  and exists (select 1 from people.staff s where s.id=hr_employee_attendance.staff_id
    and s.school_id=hr_employee_attendance.school_id and s.user_id=(select auth.uid()) and s.status='active')
);
