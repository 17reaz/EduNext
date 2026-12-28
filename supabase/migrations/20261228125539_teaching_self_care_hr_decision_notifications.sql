-- Deliver HR decision notifications to the employee's private Teaching & Self-Care inbox.
begin;

create or replace function public.notify_staff_hr_decision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient uuid;
  v_message_id uuid;
  v_subject text;
  v_request_label text;
begin
  if old.status is distinct from new.status
     and old.status = 'pending'
     and new.status in ('approved', 'rejected') then
    select s.user_id into v_recipient
    from people.staff s
    where s.id = new.staff_id
      and s.school_id = new.school_id
      and s.status = 'active';

    if v_recipient is not null then
      v_request_label := case tg_table_name
        when 'hr_leave_applications' then 'Leave application'
        when 'hr_profile_update_requests' then 'Profile update request'
        when 'hr_schedule_overrides' then 'Schedule change request'
        else 'HR request'
      end;
      v_subject := v_request_label || ' ' || new.status;
      insert into communications.messages (school_id, subject, body, channel, status, created_by)
      values (
        new.school_id,
        v_subject,
        v_request_label || ' for your employee account was ' || new.status ||
          case when nullif(pg_catalog.btrim(coalesce(pg_catalog.to_jsonb(new)->>'review_note', '')), '') is not null
            then '. HR note: ' || pg_catalog.btrim(pg_catalog.to_jsonb(new)->>'review_note')
            else '.' end,
        'internal',
        'sent',
        auth.uid()
      )
      returning id into v_message_id;

      insert into communications.message_recipients (school_id, message_id, recipient_user_id)
      values (new.school_id, v_message_id, v_recipient)
      on conflict (message_id, recipient_user_id) do nothing;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.notify_staff_hr_decision() from public, anon, authenticated;

drop trigger if exists trg_hr_leave_staff_notification on public.hr_leave_applications;
create trigger trg_hr_leave_staff_notification
after update of status on public.hr_leave_applications
for each row execute function public.notify_staff_hr_decision();

drop trigger if exists trg_hr_profile_staff_notification on public.hr_profile_update_requests;
create trigger trg_hr_profile_staff_notification
after update of status on public.hr_profile_update_requests
for each row execute function public.notify_staff_hr_decision();

drop trigger if exists trg_hr_schedule_staff_notification on public.hr_schedule_overrides;
create trigger trg_hr_schedule_staff_notification
after update of status on public.hr_schedule_overrides
for each row execute function public.notify_staff_hr_decision();

commit;
