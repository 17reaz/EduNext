-- Issue #41: constrain alumni graduation years to the supported historical range.
alter table alumni.records
  add constraint alumni_graduation_year_valid
  check (graduation_year is null or graduation_year between 1900 and 2100) not valid;
