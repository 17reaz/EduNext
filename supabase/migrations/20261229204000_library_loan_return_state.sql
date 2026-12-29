-- Issue #144: keep library loan status and return date consistent.
create or replace function private.validate_library_loan_return_state()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.status not in ('issued', 'overdue', 'returned', 'lost') then
    raise exception 'Unsupported library loan status' using errcode = '22023';
  end if;

  if new.status = 'returned' then
    new.returned_at := coalesce(new.returned_at, current_date);
  elsif new.returned_at is not null then
    raise exception 'A loan can have a return date only when its status is returned' using errcode = '23514';
  end if;

  if new.returned_at is not null and new.returned_at < new.issued_at then
    raise exception 'Return date cannot be earlier than the issue date' using errcode = '22023';
  end if;
  if new.due_at < new.issued_at then
    raise exception 'Due date cannot be earlier than the issue date' using errcode = '22023';
  end if;
  return new;
end
$function$;

drop trigger if exists library_loans_validate_return_state on library.loans;
create trigger library_loans_validate_return_state
before insert or update of status, returned_at, issued_at, due_at
on library.loans
for each row execute function private.validate_library_loan_return_state();

alter table library.loans
  add constraint library_loans_status_return_date_consistent
  check (
    (status = 'returned' and returned_at is not null)
    or (status in ('issued', 'overdue', 'lost') and returned_at is null)
  ) not valid;

revoke all on function private.validate_library_loan_return_state() from public, anon, authenticated;
