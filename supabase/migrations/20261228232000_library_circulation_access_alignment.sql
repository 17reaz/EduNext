-- Keep the borrower directory usable for both patron managers and circulation staff.
drop policy if exists library_books_select on library.books;
create policy library_books_select on library.books for select to authenticated
  using (private.has_school_permission(school_id, 'library.catalogue.view')
      or private.has_school_permission(school_id, 'library.browse_books.view')
      or private.has_school_permission(school_id, 'library.circulation.view'));

create or replace function library.get_library_students(p_school_id uuid)
returns table (id uuid, student_code text, first_name text, last_name text, status text)
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not (
    private.has_school_permission(p_school_id, 'library.patrons.view')
    or private.has_school_permission(p_school_id, 'library.circulation.view')
    or private.has_school_permission(p_school_id, 'library.circulation.create')
  ) then
    raise exception 'You do not have permission to view library borrowers';
  end if;
  return query
    select s.id, s.student_code, s.first_name, s.last_name, s.status
    from people.students s where s.school_id = p_school_id order by s.student_code;
end;
$$;
revoke all on function library.get_library_students(uuid) from public, anon;
grant execute on function library.get_library_students(uuid) to authenticated;
