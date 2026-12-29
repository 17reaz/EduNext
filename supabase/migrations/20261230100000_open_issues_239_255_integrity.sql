-- Batch #239-#255: staff data, library/transport catalogues and
-- admission approval queue lifecycle/visibility.

-- #239: joining dates must be plausible and cannot be in the future.
alter table people.staff
  add constraint staff_joining_date_lower_bound
  check (joining_date is null or joining_date >= date '1900-01-01') not valid;

create or replace function private.guard_staff_joining_date()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.joining_date is not null and new.joining_date > current_date then
    raise exception 'Staff joining date cannot be in the future' using errcode = '22023';
  end if;
  if new.joining_date is not null and new.joining_date < date '1900-01-01' then
    raise exception 'Staff joining date must be on or after 1 January 1900' using errcode = '22023';
  end if;
  return new;
end;
$function$;
drop trigger if exists staff_joining_date_guard on people.staff;
create trigger staff_joining_date_guard
before insert or update of joining_date on people.staff
for each row execute function private.guard_staff_joining_date();

-- #240: supported staff lifecycle states are enforced for direct writes too.
alter table people.staff
  add constraint staff_status_supported
  check (status in ('active','inactive','on_leave','suspended','resigned','terminated')) not valid;

-- #241: a library loan cannot be due before it was issued.
alter table library.loans
  add constraint library_loan_due_not_before_issue
  check (due_at >= issued_at) not valid;

-- #243: normalize and bound book catalogue metadata; ISBN and same-edition
-- title/author/publisher duplicates are serialized per school.
create or replace function library.normalize_and_guard_book()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_title text;
  v_author text;
  v_publisher text;
begin
  new.title := btrim(coalesce(new.title, ''));
  new.author := nullif(btrim(coalesce(new.author, '')), '');
  new.publisher := nullif(btrim(coalesce(new.publisher, '')), '');
  new.isbn := nullif(upper(regexp_replace(btrim(coalesce(new.isbn, '')), '[^A-Za-z0-9]', '', 'g')), '');
  if char_length(new.title) not between 2 and 200 then
    raise exception 'Book title must contain 2–200 characters' using errcode = '22023';
  end if;
  if new.author is not null and char_length(new.author) > 150 then
    raise exception 'Book author must not exceed 150 characters' using errcode = '22023';
  end if;
  if new.publisher is not null and char_length(new.publisher) > 150 then
    raise exception 'Book publisher must not exceed 150 characters' using errcode = '22023';
  end if;
  if new.isbn is not null and (char_length(new.isbn) not in (10,13) or new.isbn !~ '^[0-9]{9}[0-9X]$|^[0-9]{13}$') then
    raise exception 'ISBN must be a valid 10- or 13-character ISBN value' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(new.school_id::text || ':library-book-catalogue', 0));
  if exists (
    select 1 from library.books b
    where b.school_id = new.school_id
      and b.id is distinct from new.id
      and (
        (new.isbn is not null and upper(regexp_replace(btrim(coalesce(b.isbn,'')), '[^A-Za-z0-9]', '', 'g')) = new.isbn)
        or (
          lower(btrim(b.title)) = lower(new.title)
          and lower(btrim(coalesce(b.author,''))) = lower(coalesce(new.author,''))
          and lower(btrim(coalesce(b.publisher,''))) = lower(coalesce(new.publisher,''))
        )
      )
  ) then
    raise exception 'This ISBN or same-edition book is already in the school catalogue' using errcode = '23505';
  end if;
  return new;
end;
$function$;
drop trigger if exists library_books_metadata_guard on library.books;
create trigger library_books_metadata_guard
before insert or update of school_id, title, author, publisher, isbn
on library.books
for each row execute function library.normalize_and_guard_book();
alter table library.books
  add constraint library_books_title_bounds
  check (char_length(btrim(title)) between 2 and 200) not valid,
  add constraint library_books_isbn_bounds
  check (isbn is null or char_length(regexp_replace(btrim(isbn), '[^A-Za-z0-9]', '', 'g')) in (10,13)) not valid;

-- #244: route names are trimmed, bounded and unique case-insensitively per school.
create or replace function transport.normalize_and_guard_route_name()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.name := btrim(coalesce(new.name, ''));
  if char_length(new.name) not between 2 and 120 then
    raise exception 'Transport route name must contain 2–120 characters' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(new.school_id::text || ':transport-route-name:' || lower(new.name), 0));
  if exists (
    select 1 from transport.routes r
    where r.school_id = new.school_id
      and r.id is distinct from new.id
      and lower(btrim(r.name)) = lower(new.name)
  ) then
    raise exception 'A route with this name already exists in the school' using errcode = '23505';
  end if;
  return new;
end;
$function$;
drop trigger if exists transport_routes_name_guard on transport.routes;
create trigger transport_routes_name_guard
before insert or update of school_id, name on transport.routes
for each row execute function transport.normalize_and_guard_route_name();
alter table transport.routes
  add constraint transport_routes_name_bounds
  check (char_length(btrim(name)) between 2 and 120) not valid;

-- #253: stage-specific reviewers can read the queue, configured stages and
-- decision history required by the admission approval workspace.
drop policy if exists admission_approval_steps_read on admission.approval_steps;
create policy admission_approval_steps_read on admission.approval_steps for select to authenticated
using (
  private.has_school_permission(school_id,'admission.approvals.view')
  or private.has_school_permission(school_id,'admission.approvals.configure')
  or private.has_school_permission(school_id,'admission.approvals.first_review')
  or private.has_school_permission(school_id,'admission.approvals.final_approval')
  or private.has_school_permission(school_id,'admission.manage.manage')
);
drop policy if exists admission_approval_requests_read on admission.approval_requests;
create policy admission_approval_requests_read on admission.approval_requests for select to authenticated
using (
  private.has_school_permission(school_id,'admission.approvals.view')
  or private.has_school_permission(school_id,'admission.approvals.first_review')
  or private.has_school_permission(school_id,'admission.approvals.final_approval')
  or private.has_school_permission(school_id,'admission.manage.manage')
);
drop policy if exists admission_approval_actions_read on admission.approval_actions;
create policy admission_approval_actions_read on admission.approval_actions for select to authenticated
using (
  private.has_school_permission(school_id,'admission.approvals.view')
  or private.has_school_permission(school_id,'admission.approvals.first_review')
  or private.has_school_permission(school_id,'admission.approvals.final_approval')
  or private.has_school_permission(school_id,'admission.manage.manage')
);

-- #254: withdrawing a pending applicant cancels the request atomically; other
-- status changes cannot bypass an active approval. Final decisions also require
-- the applicant to remain pending_approval.
create or replace function admission.guard_pending_applicant_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if old.status = 'pending_approval' and new.status is distinct from old.status then
    if new.status = 'withdrawn' then
      update admission.approval_requests
      set status = 'cancelled', completed_at = now()
      where school_id = new.school_id
        and applicant_id = new.id
        and status = 'pending';
    elsif exists (
      select 1 from admission.approval_requests r
      where r.school_id = new.school_id and r.applicant_id = new.id and r.status = 'pending'
    ) then
      raise exception 'An applicant with an active approval request can only be withdrawn or decided through the approval workflow' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$function$;
drop trigger if exists admission_pending_applicant_status_guard on admission.applicants;
create trigger admission_pending_applicant_status_guard
before update of status on admission.applicants
for each row execute function admission.guard_pending_applicant_status_change();

create or replace function admission.guard_approval_request_decision_target()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if old.status = 'pending' and new.status in ('approved','rejected') and not exists (
    select 1 from admission.applicants a
    where a.school_id = new.school_id and a.id = new.applicant_id and a.status = 'pending_approval'
  ) then
    raise exception 'Applicant is no longer pending approval; this request cannot be decided' using errcode = '23514';
  end if;
  return new;
end;
$function$;
drop trigger if exists admission_approval_request_target_guard on admission.approval_requests;
create trigger admission_approval_request_target_guard
before update of status on admission.approval_requests
for each row execute function admission.guard_approval_request_decision_target();

-- #255: a stage cannot be removed while any pending request still needs it.
create or replace function admission.prevent_removing_active_approval_stage()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if exists (
    select 1 from admission.approval_requests r
    where r.school_id = old.school_id
      and r.status = 'pending'
      and r.current_step <= old.step_order
  ) then
    raise exception 'This approval stage is required by one or more pending requests; complete or cancel those requests before removing it' using errcode = '23514';
  end if;
  return old;
end;
$function$;
drop trigger if exists admission_approval_stage_pending_guard on admission.approval_steps;
create trigger admission_approval_stage_pending_guard
before delete on admission.approval_steps
for each row execute function admission.prevent_removing_active_approval_stage();

revoke all on function private.guard_staff_joining_date() from public, anon, authenticated;
revoke all on function library.normalize_and_guard_book() from public, anon, authenticated;
revoke all on function transport.normalize_and_guard_route_name() from public, anon, authenticated;
revoke all on function admission.guard_pending_applicant_status_change() from public, anon, authenticated;
revoke all on function admission.guard_approval_request_decision_target() from public, anon, authenticated;
revoke all on function admission.prevent_removing_active_approval_stage() from public, anon, authenticated;
