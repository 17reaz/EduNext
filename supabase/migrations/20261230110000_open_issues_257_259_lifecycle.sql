-- Batch #257/#259: safe admission-paper upload cleanup and authoritative
-- expiry lifecycle for student ID/access cards.

-- #257: create-only admission roles may clean up only their own unreferenced
-- question-paper uploads after a failed row insert.
create or replace function private.can_delete_unlinked_admission_paper_upload(
  p_object_name text,
  p_owner_id text
) returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_school_id uuid;
begin
  if auth.uid() is null or p_owner_id is distinct from auth.uid()::text then
    return false;
  end if;
  if coalesce(split_part(p_object_name, '/', 2), '') = ''
    or coalesce(split_part(p_object_name, '/', 3), '') = '' then
    return false;
  end if;
  begin
    v_school_id := split_part(p_object_name, '/', 1)::uuid;
  exception when invalid_text_representation then
    return false;
  end;
  if not private.has_school_table_permission(v_school_id, 'admission', 'question_papers', 'create') then
    return false;
  end if;
  return not exists (
    select 1 from admission.question_papers p
    where p.school_id = v_school_id and p.storage_path = p_object_name
  );
end;
$function$;
revoke all on function private.can_delete_unlinked_admission_paper_upload(text, text) from public, anon;
grant execute on function private.can_delete_unlinked_admission_paper_upload(text, text) to authenticated;
drop policy if exists admission_question_papers_owner_orphan_cleanup on storage.objects;
create policy admission_question_papers_owner_orphan_cleanup
on storage.objects for delete to authenticated
using (
  bucket_id = 'admission-question-papers'
  and private.can_delete_unlinked_admission_paper_upload(name, owner_id)
);

create or replace function private.school_local_date(p_school_id uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $function$
  select (now() at time zone coalesce(nullif(ss.timezone, ''), 'Asia/Dhaka'))::date
  from core.school_settings ss
  where ss.school_id = p_school_id
  union all
  select (now() at time zone 'Asia/Dhaka')::date
  where not exists (select 1 from core.school_settings ss where ss.school_id = p_school_id)
  limit 1;
$function$;
revoke all on function private.school_local_date(uuid) from public, anon, authenticated;

-- #259: expire old cards before issuing/reactivating a replacement, and also
-- run a daily database cleanup so status is not dependent on a new issue request.
create or replace function people.expire_student_cards_before_issue()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.status = 'active' and (
    tg_op = 'INSERT'
    or old.status is distinct from 'active'
    or new.student_id is distinct from old.student_id
    or new.card_type is distinct from old.card_type
    or new.expires_at is distinct from old.expires_at
  ) then
    update people.student_access_cards
    set status = 'expired', updated_at = now()
    where school_id = new.school_id
      and student_id = new.student_id
      and card_type = new.card_type
      and id is distinct from new.id
      and status = 'active'
      and expires_at is not null
      and expires_at < private.school_local_date(school_id);

    if new.expires_at is not null and new.expires_at < private.school_local_date(new.school_id) then
      new.status := 'expired';
    end if;
  end if;
  return new;
end;
$function$;
drop trigger if exists student_access_cards_expiry_before_issue on people.student_access_cards;
create trigger student_access_cards_expiry_before_issue
before insert or update of status, expires_at, student_id, card_type
on people.student_access_cards
for each row execute function people.expire_student_cards_before_issue();

create or replace function people.expire_student_access_cards_daily()
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_count integer;
begin
  update people.student_access_cards
  set status = 'expired', updated_at = now()
  where status = 'active'
    and expires_at is not null
    and expires_at < current_date;
  get diagnostics v_count = row_count;
  return v_count;
end;
$function$;
revoke all on function people.expire_student_cards_before_issue() from public, anon, authenticated;
revoke all on function people.expire_student_access_cards_daily() from public, anon, authenticated;
do $schedule$
declare
  v_job_id bigint;
begin
  for v_job_id in select jobid from cron.job where jobname = 'student-access-card-expiry'
  loop
    perform cron.unschedule(v_job_id);
  end loop;
  perform cron.schedule(
    'student-access-card-expiry',
    '15 0 * * *',
    'select people.expire_student_access_cards_daily();'
  );
end
$schedule$;
