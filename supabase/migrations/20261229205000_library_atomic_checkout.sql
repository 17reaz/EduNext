-- Issue #143: reserve a book copy in the same transaction as creating a loan.
create unique index if not exists library_loans_one_active_loan_per_copy_uidx
  on library.loans (school_id, book_copy_id)
  where status in ('issued', 'overdue');

create or replace function private.sync_library_copy_checkout_state()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_copy_status text;
  v_student_status text;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'issued' or new.returned_at is not null then
      raise exception 'A new library loan must start as issued with no return date' using errcode = '22023';
    end if;

    select c.status into v_copy_status
    from library.book_copies c
    where c.school_id = new.school_id and c.id = new.book_copy_id
    for update;
    if not found then raise exception 'Book copy does not belong to this school' using errcode = '23503'; end if;
    if v_copy_status <> 'available' then
      raise exception 'This book copy is not available for checkout' using errcode = '23514';
    end if;

    select s.status into v_student_status
    from people.students s
    where s.school_id = new.school_id and s.id = new.student_id
    for share;
    if not found or lower(coalesce(v_student_status,'')) <> 'active' then
      raise exception 'Only an active student in this school can borrow a book' using errcode = '23514';
    end if;
    if new.due_at < new.issued_at then
      raise exception 'Loan due date cannot be earlier than issue date' using errcode = '22023';
    end if;

    update library.book_copies
    set status = 'issued'
    where school_id = new.school_id and id = new.book_copy_id;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.school_id is distinct from old.school_id
      or new.book_copy_id is distinct from old.book_copy_id
      or new.student_id is distinct from old.student_id
      or new.issued_at is distinct from old.issued_at then
      raise exception 'A loan cannot be reassigned after checkout' using errcode = '22023';
    end if;

    if old.status in ('returned', 'lost') and new.status is distinct from old.status then
      raise exception 'Returned or lost loans are terminal' using errcode = '22023';
    end if;

    if new.status = 'returned' and old.status in ('issued', 'overdue') then
      new.returned_at := coalesce(new.returned_at, current_date);
      update library.book_copies
      set status = 'available'
      where school_id = old.school_id and id = old.book_copy_id;
    elsif new.status = 'lost' and old.status in ('issued', 'overdue') then
      new.returned_at := null;
      update library.book_copies
      set status = 'lost'
      where school_id = old.school_id and id = old.book_copy_id;
    end if;
    if new.due_at < new.issued_at then
      raise exception 'Loan due date cannot be earlier than issue date' using errcode = '22023';
    end if;
    return new;
  end if;

  return old;
end
$function$;

drop trigger if exists library_loans_sync_copy_state on library.loans;
create trigger library_loans_sync_copy_state
before insert or update of school_id, book_copy_id, student_id, issued_at, due_at, status, returned_at
on library.loans
for each row execute function private.sync_library_copy_checkout_state();

-- Reconcile copies that already have an active loan.
update library.book_copies c
set status = 'issued'
where c.status = 'available'
  and exists (
    select 1 from library.loans l
    where l.school_id = c.school_id and l.book_copy_id = c.id
      and l.status in ('issued', 'overdue')
  );

revoke all on function private.sync_library_copy_checkout_state() from public, anon, authenticated;
