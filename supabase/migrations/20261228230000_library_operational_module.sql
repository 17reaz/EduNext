-- Complete school Library domain workflows. Forward-only; preserves existing catalogue/copy/loan records.
alter table library.books
  add column if not exists description text,
  add column if not exists edition text,
  add column if not exists publication_year smallint,
  add column if not exists language text,
  add column if not exists shelf_location text,
  add column if not exists archived_at timestamptz;

alter table library.book_copies
  add column if not exists condition text not null default 'good',
  add column if not exists acquired_at date,
  add column if not exists price numeric(12,2),
  add column if not exists notes text;

alter table library.loans
  add column if not exists renewal_count integer not null default 0,
  add column if not exists fine_amount numeric(12,2) not null default 0,
  add column if not exists notes text;

alter table library.book_copies
  drop constraint if exists book_copies_status_check;
alter table library.book_copies
  add constraint book_copies_status_check
  check (status in ('available','issued','lost','damaged','withdrawn'));

alter table library.loans
  drop constraint if exists loans_status_check;
alter table library.loans
  add constraint loans_status_check
  check (status in ('issued','returned','lost'));

create unique index if not exists library_books_school_isbn_unique
  on library.books(school_id, isbn) where isbn is not null and btrim(isbn) <> '';
create unique index if not exists library_active_copy_loan_unique
  on library.loans(school_id, book_copy_id) where returned_at is null and status = 'issued';
create index if not exists library_loans_school_due_active_idx
  on library.loans(school_id, due_at) where returned_at is null and status = 'issued';
create index if not exists library_copies_school_book_idx
  on library.book_copies(school_id, book_id, status);

create table if not exists library.settings (
  school_id uuid primary key references core.schools(id) on delete cascade,
  loan_period_days integer not null default 14 check (loan_period_days between 1 and 365),
  max_active_loans integer not null default 3 check (max_active_loans between 1 and 50),
  renewal_limit integer not null default 1 check (renewal_limit between 0 and 10),
  fine_per_day numeric(10,2) not null default 0 check (fine_per_day >= 0),
  grace_days integer not null default 0 check (grace_days between 0 and 60),
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now()
);

-- Permission-aware policies replace the old tenant-member-wide CRUD policy.
drop policy if exists tenant_member_manage on library.books;
drop policy if exists tenant_member_manage on library.book_copies;
drop policy if exists tenant_member_manage on library.loans;
drop policy if exists tenant_member_manage on library.settings;

with pages(page_key, page_title) as (
  values ('catalogue','Catalogue'),('browse_books','Browse books'),('circulation','Circulation'),
         ('patrons','Patrons'),('overdue','Overdue'),('reports','Reports'),('settings','Settings')
), actions(action_key, action_label) as (
  values ('view','View'),('create','Create'),('update','Update'),('delete','Delete')
)
insert into identity.permissions(permission_key, description)
select 'library.' || p.page_key || '.' || a.action_key,
       a.action_label || ' ' || lower(p.page_title) || ' in Library'
from pages p cross join actions a
on conflict (permission_key) do update set description = excluded.description;

insert into identity.permissions(permission_key, description)
values ('library.settings.update','Update Library settings')
on conflict (permission_key) do update set description = excluded.description;

insert into identity.role_permissions(role_id, permission_id)
select r.id, p.id
from identity.roles r
join identity.permissions p on p.permission_key like 'library.%'
where r.name = 'Admin'
on conflict do nothing;

create policy library_books_select on library.books for select to authenticated
  using (private.has_school_permission(school_id, 'library.catalogue.view')
      or private.has_school_permission(school_id, 'library.browse_books.view'));
create policy library_books_insert on library.books for insert to authenticated
  with check (private.has_school_permission(school_id, 'library.catalogue.create'));
create policy library_books_update on library.books for update to authenticated
  using (private.has_school_permission(school_id, 'library.catalogue.update'))
  with check (private.has_school_permission(school_id, 'library.catalogue.update'));
create policy library_books_delete on library.books for delete to authenticated
  using (private.has_school_permission(school_id, 'library.catalogue.delete'));

create policy library_copies_select on library.book_copies for select to authenticated
  using (private.has_school_permission(school_id, 'library.catalogue.view')
      or private.has_school_permission(school_id, 'library.browse_books.view')
      or private.has_school_permission(school_id, 'library.circulation.view'));
create policy library_copies_insert on library.book_copies for insert to authenticated
  with check (private.has_school_permission(school_id, 'library.catalogue.create'));
create policy library_copies_update on library.book_copies for update to authenticated
  using (private.has_school_permission(school_id, 'library.catalogue.update'))
  with check (private.has_school_permission(school_id, 'library.catalogue.update'));
create policy library_copies_delete on library.book_copies for delete to authenticated
  using (private.has_school_permission(school_id, 'library.catalogue.delete'));

create policy library_loans_select on library.loans for select to authenticated
  using (private.has_school_permission(school_id, 'library.circulation.view')
      or private.has_school_permission(school_id, 'library.patrons.view')
      or private.has_school_permission(school_id, 'library.overdue.view')
      or private.has_school_permission(school_id, 'library.reports.view'));
create policy library_settings_select on library.settings for select to authenticated
  using (private.has_school_permission(school_id, 'library.settings.view'));
create policy library_settings_insert on library.settings for insert to authenticated
  with check (private.has_school_permission(school_id, 'library.settings.update'));
create policy library_settings_update on library.settings for update to authenticated
  using (private.has_school_permission(school_id, 'library.settings.update'))
  with check (private.has_school_permission(school_id, 'library.settings.update'));

grant usage on schema library to authenticated;
grant select, insert, update, delete on library.books, library.book_copies to authenticated;
grant select on library.loans to authenticated;
grant select, insert, update on library.settings to authenticated;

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
  if not exists (select 1 from people.students s where s.id = p_student_id and s.school_id = p_school_id and s.status = 'active') then
    raise exception 'Select an active student from this school';
  end if;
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

create or replace function library.return_book(p_school_id uuid, p_loan_id uuid)
returns numeric
language plpgsql security definer set search_path = ''
as $$
declare
  v_loan library.loans%rowtype;
  v_settings library.settings%rowtype;
  v_fine numeric(12,2);
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id, 'library.circulation.update') then
    raise exception 'You do not have permission to return library books';
  end if;
  select * into v_loan from library.loans
    where id = p_loan_id and school_id = p_school_id for update;
  if not found or v_loan.status <> 'issued' or v_loan.returned_at is not null then
    raise exception 'This loan is not currently active';
  end if;
  select * into v_settings from library.settings where school_id = p_school_id;
  v_fine := greatest(current_date - v_loan.due_at - coalesce(v_settings.grace_days,0),0)
            * coalesce(v_settings.fine_per_day,0);
  update library.loans set returned_at = current_date, status = 'returned', fine_amount = v_fine
    where id = p_loan_id and school_id = p_school_id;
  update library.book_copies set status = 'available'
    where id = v_loan.book_copy_id and school_id = p_school_id and status = 'issued';
  return v_fine;
end;
$$;

create or replace function library.renew_loan(p_school_id uuid, p_loan_id uuid, p_due_at date default null)
returns date
language plpgsql security definer set search_path = ''
as $$
declare
  v_loan library.loans%rowtype;
  v_settings library.settings%rowtype;
  v_due date;
begin
  if auth.uid() is null or not private.has_school_permission(p_school_id, 'library.circulation.update') then
    raise exception 'You do not have permission to renew library books';
  end if;
  select * into v_loan from library.loans
    where id = p_loan_id and school_id = p_school_id for update;
  if not found or v_loan.status <> 'issued' or v_loan.returned_at is not null then
    raise exception 'This loan is not currently active';
  end if;
  select * into v_settings from library.settings where school_id = p_school_id;
  if v_loan.renewal_count >= coalesce(v_settings.renewal_limit,1) then
    raise exception 'Renewal limit reached';
  end if;
  v_due := coalesce(p_due_at, greatest(v_loan.due_at,current_date) + coalesce(v_settings.loan_period_days,14));
  if v_due <= v_loan.due_at then raise exception 'New due date must be later than current due date'; end if;
  update library.loans set due_at = v_due, renewal_count = renewal_count + 1
    where id = p_loan_id and school_id = p_school_id;
  return v_due;
end;
$$;

revoke all on function library.issue_book(uuid,uuid,uuid,date) from public, anon;
revoke all on function library.return_book(uuid,uuid) from public, anon;
revoke all on function library.renew_loan(uuid,uuid,date) from public, anon;
grant execute on function library.issue_book(uuid,uuid,uuid,date) to authenticated;
grant execute on function library.return_book(uuid,uuid) to authenticated;
grant execute on function library.renew_loan(uuid,uuid,date) to authenticated;
