-- Issue #42: enforce library loan date and return-state integrity.
alter table library.loans
  add constraint library_loans_due_not_before_issue
    check (due_at >= issued_at) not valid,
  add constraint library_loans_return_not_before_issue
    check (returned_at is null or returned_at >= issued_at) not valid,
  add constraint library_loans_return_state_consistent
    check (
      (status = 'issued' and returned_at is null)
      or (status = 'returned' and returned_at is not null)
      or status = 'lost'
    ) not valid;
