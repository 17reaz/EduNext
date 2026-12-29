-- Issue #82: prevent invalid and overlapping academic session date ranges.
create index if not exists academic_sessions_school_date_range_idx
  on academics.academic_sessions (school_id, start_date, end_date);

create or replace function private.validate_academic_session_date_range()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.start_date is null or new.end_date is null or new.end_date < new.start_date then
    raise exception 'Academic session end date must be on or after its start date' using errcode = '22023';
  end if;

  -- Serialize writes per school to prevent concurrent overlapping-session inserts.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(new.school_id::text),
    pg_catalog.hashtext('academic_sessions_date_range')
  );

  if exists (
    select 1
    from academics.academic_sessions s
    where s.school_id = new.school_id
      and s.id is distinct from new.id
      and daterange(s.start_date, s.end_date, '[]') && daterange(new.start_date, new.end_date, '[]')
  ) then
    raise exception 'Academic session dates overlap another session in this school' using errcode = '23P01';
  end if;
  return new;
end
$function$;

drop trigger if exists academic_sessions_validate_date_range on academics.academic_sessions;
create trigger academic_sessions_validate_date_range
before insert or update of school_id, start_date, end_date
on academics.academic_sessions
for each row
execute function private.validate_academic_session_date_range();

revoke all on function private.validate_academic_session_date_range() from public, anon, authenticated;
