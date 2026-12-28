-- Keep room allocation schedule slots synchronized with Academic routine edits.
create or replace function operations.refresh_room_allocations_after_routine_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update operations.room_allocations
  set weekday = new.weekday,
      period_no = new.period_no,
      starts_at = new.starts_at,
      ends_at = new.ends_at,
      updated_at = now()
  where school_id = new.school_id
    and routine_id = new.id;
  return new;
end;
$$;

drop trigger if exists class_routines_refresh_room_allocations on academics.class_routines;
create trigger class_routines_refresh_room_allocations
after update of school_id, weekday, period_no, starts_at, ends_at
on academics.class_routines
for each row
execute function operations.refresh_room_allocations_after_routine_change();

revoke all on function operations.refresh_room_allocations_after_routine_change() from public, anon, authenticated;
