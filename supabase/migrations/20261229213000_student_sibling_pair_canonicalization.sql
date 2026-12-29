-- Issue #286: sibling relationships are unordered pairs; canonicalize both directions.
alter table people.student_sibling_links
  drop constraint if exists student_sibling_pair_unique;

with ranked as (
  select
    id, school_id,
    least(student_id, sibling_student_id) as first_student_id,
    greatest(student_id, sibling_student_id) as second_student_id,
    row_number() over (
      partition by school_id, least(student_id, sibling_student_id), greatest(student_id, sibling_student_id)
      order by case verification_status when 'verified' then 1 when 'pending' then 2 else 3 end,
        created_at, id
    ) as row_no
  from people.student_sibling_links
),
notes_agg as (
  select school_id,
    least(student_id, sibling_student_id) as first_student_id,
    greatest(student_id, sibling_student_id) as second_student_id,
    string_agg(distinct nullif(notes, ''), E'\n---\n') as merged_notes
  from people.student_sibling_links
  group by school_id, least(student_id, sibling_student_id), greatest(student_id, sibling_student_id)
)
update people.student_sibling_links keeper
set student_id = ranked.first_student_id,
    sibling_student_id = ranked.second_student_id,
    notes = coalesce(notes_agg.merged_notes, keeper.notes)
from ranked
join notes_agg using (school_id, first_student_id, second_student_id)
where keeper.id = ranked.id and ranked.row_no = 1;

with ranked as (
  select id,
    row_number() over (
      partition by school_id, least(student_id, sibling_student_id), greatest(student_id, sibling_student_id)
      order by case verification_status when 'verified' then 1 when 'pending' then 2 else 3 end,
        created_at, id
    ) as row_no
  from people.student_sibling_links
)
delete from people.student_sibling_links duplicate
using ranked
where duplicate.id = ranked.id and ranked.row_no > 1;

alter table people.student_sibling_links
  add constraint student_sibling_pair_unique unique (school_id, student_id, sibling_student_id);

create or replace function private.canonicalize_student_sibling_pair()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_swap uuid;
begin
  if new.student_id = new.sibling_student_id then
    raise exception 'A student cannot be linked as their own sibling' using errcode = '23514';
  end if;
  if new.student_id > new.sibling_student_id then
    v_swap := new.student_id;
    new.student_id := new.sibling_student_id;
    new.sibling_student_id := v_swap;
  end if;
  return new;
end
$function$;

drop trigger if exists student_sibling_pair_canonicalize on people.student_sibling_links;
create trigger student_sibling_pair_canonicalize
before insert or update of student_id, sibling_student_id
on people.student_sibling_links
for each row execute function private.canonicalize_student_sibling_pair();

revoke all on function private.canonicalize_student_sibling_pair() from public, anon, authenticated;
