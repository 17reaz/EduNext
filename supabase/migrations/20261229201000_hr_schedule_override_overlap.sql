-- Issue #98: prevent conflicting pending/approved staff schedule overrides.
create or replace function private.prevent_overlapping_hr_schedule_overrides()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.status not in ('pending', 'approved') then
    return new;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(new.school_id::text),
    pg_catalog.hashtext(new.staff_id::text || ':' || new.override_date::text)
  );

  if exists (
    select 1
    from public.hr_schedule_overrides o
    where o.school_id = new.school_id
      and o.staff_id = new.staff_id
      and o.override_date = new.override_date
      and o.id is distinct from new.id
      and o.status in ('pending', 'approved')
      and coalesce(o.starts_at, time '00:00') < coalesce(new.ends_at, time '24:00')
      and coalesce(new.starts_at, time '00:00') < coalesce(o.ends_at, time '24:00')
  ) then
    raise exception 'This staff member already has an overlapping pending or approved schedule override for this date'
      using errcode = '23P01';
  end if;
  return new;
end
$function$;

drop trigger if exists hr_schedule_overrides_prevent_overlap on public.hr_schedule_overrides;
create trigger hr_schedule_overrides_prevent_overlap
before insert or update of school_id, staff_id, override_date, starts_at, ends_at, status
on public.hr_schedule_overrides
for each row
execute function private.prevent_overlapping_hr_schedule_overrides();

revoke all on function private.prevent_overlapping_hr_schedule_overrides() from public, anon, authenticated;
