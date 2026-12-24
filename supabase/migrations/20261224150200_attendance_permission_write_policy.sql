-- Taking attendance is an explicit write-capable permission, despite its legacy ".view" suffix.
drop policy if exists operations_attendance_insert on operations.attendance_records;
drop policy if exists operations_attendance_update on operations.attendance_records;
create policy operations_attendance_insert on operations.attendance_records
  for insert to authenticated
  with check(private.has_school_permission(school_id,'students.take_attendance.view'));
create policy operations_attendance_update on operations.attendance_records
  for update to authenticated
  using(private.has_school_permission(school_id,'students.take_attendance.view'))
  with check(private.has_school_permission(school_id,'students.take_attendance.view'));
