-- Issue #38: derive leave duration from the inclusive date range on the server.
create or replace function public.set_hr_leave_application_days()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.start_date is null or new.end_date is null or new.end_date < new.start_date then
    raise exception 'Leave end date must be on or after the start date' using errcode = '22023';
  end if;

  new.days := (new.end_date - new.start_date + 1)::numeric(6,2);
  return new;
end
$function$;

drop trigger if exists trg_hr_leave_application_days on public.hr_leave_applications;
create trigger trg_hr_leave_application_days
before insert or update of start_date, end_date, days
on public.hr_leave_applications
for each row
execute function public.set_hr_leave_application_days();

revoke all on function public.set_hr_leave_application_days() from public, anon, authenticated;
