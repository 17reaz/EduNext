-- Issue #259: expired cards must stop reserving the active-card slot.
update people.student_access_cards
set status = 'expired', updated_at = now()
where status = 'active' and expires_at is not null and expires_at < current_date;

create or replace function private.normalize_student_access_card_expiry()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.status = 'active' and new.expires_at is not null and new.expires_at < current_date then
    new.status := 'expired';
  end if;

  if tg_op = 'INSERT' and new.status = 'active' then
    update people.student_access_cards
    set status = 'expired', updated_at = now()
    where school_id = new.school_id
      and student_id = new.student_id
      and card_type = new.card_type
      and status = 'active'
      and expires_at is not null
      and expires_at < current_date;
  end if;
  return new;
end
$function$;

drop trigger if exists student_access_cards_normalize_expiry on people.student_access_cards;
create trigger student_access_cards_normalize_expiry
before insert or update of status, expires_at
on people.student_access_cards
for each row execute function private.normalize_student_access_card_expiry();

revoke all on function private.normalize_student_access_card_expiry() from public, anon, authenticated;
