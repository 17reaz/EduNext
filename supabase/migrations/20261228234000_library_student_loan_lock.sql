-- Serialize borrowing against a student's row so concurrent issues cannot exceed the loan cap.
create or replace function library.issue_book(
  p_school_id uuid, p_book_copy_id uuid, p_student_id uuid, p_due_at date default null
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_copy library.book_copies%rowtype;
  v_settings library.settings%rowtype;
  v_loan_id uuid;
  v_due date;
  v_active_count integer;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id, 'library.circulation.create') then
    raise exception 'You do not have permission to issue library books';
  end if;
  insert into library.settings(school_id) values (p_school_id) on conflict (school_id) do nothing;
  select * into v_settings from library.settings where school_id = p_school_id;
  select * into v_copy from library.book_copies
    where id = p_book_copy_id and school_id = p_school_id for update;
  if not found then raise exception 'Book copy was not found in this school'; end if;
  if v_copy.status <> 'available' then raise exception 'This copy is not available'; end if;
  perform 1 from people.students
    where id = p_student_id and school_id = p_school_id and status = 'active'
    for update;
  if not found then raise exception 'Select an active student from this school'; end if;
  select count(*) into v_active_count from library.loans
    where school_id = p_school_id and student_id = p_student_id and status = 'issued' and returned_at is null;
  if v_active_count >= v_settings.max_active_loans then raise exception 'Student has reached the active loan limit'; end if;
  v_due := coalesce(p_due_at, current_date + v_settings.loan_period_days);
  if v_due <= current_date then raise exception 'Due date must be in the future'; end if;
  insert into library.loans(school_id, book_copy_id, student_id, issued_at, due_at, status)
  values (p_school_id, p_book_copy_id, p_student_id, current_date, v_due, 'issued')
  returning id into v_loan_id;
  update library.book_copies set status = 'issued'
    where id = p_book_copy_id and school_id = p_school_id;
  return v_loan_id;
end;
$$;
revoke all on function library.issue_book(uuid,uuid,uuid,date) from public, anon;
grant execute on function library.issue_book(uuid,uuid,uuid,date) to authenticated;
