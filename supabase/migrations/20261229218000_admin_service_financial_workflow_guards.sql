-- Issues #270-#278: enforce Admin Service request, catalogue, settings and receipt invariants.
create or replace function admin_service.validate_school_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare v_settings jsonb := new.settings;
begin
  if jsonb_typeof(v_settings) <> 'object' then
    raise exception 'Admin Service settings must be a JSON object' using errcode = '22023';
  end if;
  if v_settings ? 'allow_external_requesters' and jsonb_typeof(v_settings->'allow_external_requesters') <> 'boolean' then
    raise exception 'allow_external_requesters must be boolean' using errcode = '22023';
  end if;
  if v_settings ? 'require_collection_before_completion' and jsonb_typeof(v_settings->'require_collection_before_completion') <> 'boolean' then
    raise exception 'require_collection_before_completion must be boolean' using errcode = '22023';
  end if;
  if v_settings ? 'default_priority' and v_settings->>'default_priority' not in ('low','normal','high','urgent') then
    raise exception 'default_priority must be low, normal, high or urgent' using errcode = '22023';
  end if;
  return new;
end
$function$;

drop trigger if exists admin_service_settings_validate on admin_service.school_settings;
create trigger admin_service_settings_validate
before insert or update of settings on admin_service.school_settings
for each row execute function admin_service.validate_school_settings();

create or replace function admin_service.guard_request_catalogue()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_service admin_service.service_catalogue%rowtype;
  v_default_priority text;
begin
  if tg_op = 'INSERT' then
    if new.service_id is null then
      raise exception 'A service catalogue item is required for every new Admin Service request' using errcode = '23514';
    end if;
    select * into v_service
    from admin_service.service_catalogue
    where school_id = new.school_id and id = new.service_id;
    if not found then raise exception 'Service does not belong to this school' using errcode = '23503'; end if;
    if not v_service.is_active then
      raise exception 'This service is inactive and cannot receive new requests' using errcode = '23514';
    end if;

    new.fee_amount := v_service.default_fee;
    select settings->>'default_priority' into v_default_priority
    from admin_service.school_settings where school_id = new.school_id;
    if new.priority is null or btrim(new.priority) = '' then
      new.priority := coalesce(v_default_priority, 'normal');
    end if;
    if new.status not in ('open','waiting') then new.status := 'open'; end if;
    return new;
  end if;

  if new.service_id is distinct from old.service_id then
    raise exception 'The selected service cannot be changed after request creation' using errcode = '22023';
  end if;
  if new.fee_amount is distinct from old.fee_amount then
    raise exception 'Request fee is derived from the catalogue and cannot be edited directly' using errcode = '22023';
  end if;
  return new;
end
$function$;

drop trigger if exists admin_service_request_catalogue_guard on admin_service.requests;
create trigger admin_service_request_catalogue_guard
before insert or update on admin_service.requests
for each row execute function admin_service.guard_request_catalogue();

create or replace function admin_service.assign_receipt_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_period text := to_char(current_date,'YYMM');
  v_next bigint;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.school_id::text || ':receipt',0));
  select coalesce(max(nullif(split_part(receipt_no,'-',3),'')::bigint),0)+1
  into v_next
  from admin_service.collections
  where school_id = new.school_id and receipt_no like 'ASR-' || v_period || '-%';
  new.receipt_no := 'ASR-' || v_period || '-' || lpad(v_next::text,5,'0');
  return new;
end
$function$;

create or replace function admin_service.guard_collection_amount()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_fee numeric(12,2);
  v_collected numeric(12,2);
  v_request_status text;
begin
  if tg_op = 'INSERT' then
    new.status := 'collected';
    new.reversal_reason := null;
    new.reversed_by := null;
    new.reversed_at := null;
    new.collected_by := auth.uid();
    new.collected_at := now();
  else
    if new.school_id is distinct from old.school_id
      or new.request_id is distinct from old.request_id
      or new.receipt_no is distinct from old.receipt_no
      or new.amount is distinct from old.amount
      or new.payment_method is distinct from old.payment_method
      or new.transaction_reference is distinct from old.transaction_reference
      or new.collected_by is distinct from old.collected_by
      or new.collected_at is distinct from old.collected_at then
      raise exception 'Receipt details are immutable; void or refund the receipt instead' using errcode = '22023';
    end if;

    if old.status <> 'collected' then
      if new.status is distinct from old.status
        or new.reversal_reason is distinct from old.reversal_reason
        or new.reversed_by is distinct from old.reversed_by
        or new.reversed_at is distinct from old.reversed_at then
        raise exception 'A reversed receipt is immutable' using errcode = '22023';
      end if;
      return new;
    end if;

    if new.status = 'collected' then
      if new.reversal_reason is distinct from old.reversal_reason
        or new.reversed_by is distinct from old.reversed_by
        or new.reversed_at is distinct from old.reversed_at then
        raise exception 'Reversal metadata can only be set by a receipt reversal' using errcode = '22023';
      end if;
      return new;
    end if;

    if new.status not in ('void','refunded') then
      raise exception 'A collected receipt can only be voided or refunded' using errcode = '22023';
    end if;
    if nullif(btrim(coalesce(new.reversal_reason,'')),'') is null then
      raise exception 'A reversal reason is required' using errcode = '22023';
    end if;
    new.reversed_by := auth.uid();
    new.reversed_at := now();
    return new;
  end if;

  if new.amount is null or new.amount <= 0 then
    raise exception 'Collection amount must be greater than zero' using errcode = '22023';
  end if;
  select r.fee_amount, r.status into v_fee, v_request_status
  from admin_service.requests r
  where r.school_id = new.school_id and r.id = new.request_id
  for update;
  if not found then raise exception 'Service request not found for this school' using errcode = '23503'; end if;
  if v_request_status not in ('open','in_progress') then
    raise exception 'Collections are allowed only for approved, open or in-progress requests' using errcode = '23514';
  end if;

  select coalesce(sum(c.amount),0) into v_collected
  from admin_service.collections c
  where c.school_id = new.school_id and c.request_id = new.request_id and c.status = 'collected';
  if v_collected + new.amount > v_fee then
    raise exception 'Collection exceeds the outstanding service fee' using errcode = '23514';
  end if;
  return new;
end
$function$;

drop trigger if exists admin_service_collection_amount_guard on admin_service.collections;
create trigger admin_service_collection_amount_guard
before insert or update of school_id,request_id,amount,status,payment_method,transaction_reference,collected_by,collected_at,reversal_reason,reversed_by,reversed_at
on admin_service.collections
for each row execute function admin_service.guard_collection_amount();

create or replace function admin_service.guard_request_completion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_required boolean := false;
  v_collected numeric(12,2);
  v_setting jsonb;
begin
  if new.status <> 'completed' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'completed' then return new; end if;

  select settings->'require_collection_before_completion' into v_setting
  from admin_service.school_settings where school_id = new.school_id;
  v_required := case when jsonb_typeof(v_setting) = 'boolean' then (v_setting #>> '{}')::boolean else false end;

  if v_required then
    select coalesce(sum(amount),0) into v_collected
    from admin_service.collections
    where school_id = new.school_id and request_id = new.id and status = 'collected';
    if v_collected < new.fee_amount then
      raise exception 'Full service fee collection is required before completion' using errcode = '23514';
    end if;
  end if;
  return new;
end
$function$;

drop trigger if exists admin_service_request_completion_guard on admin_service.requests;
create trigger admin_service_request_completion_guard
before insert or update of status on admin_service.requests
for each row execute function admin_service.guard_request_completion();

create or replace function admin_service.protect_collection_receipt()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if old.school_id is distinct from new.school_id
    or old.request_id is distinct from new.request_id
    or old.receipt_no is distinct from new.receipt_no
    or old.amount is distinct from new.amount
    or old.payment_method is distinct from new.payment_method
    or old.transaction_reference is distinct from new.transaction_reference
    or old.collected_by is distinct from new.collected_by
    or old.collected_at is distinct from new.collected_at then
    raise exception 'Receipt details are immutable; void or refund the receipt instead' using errcode = '22023';
  end if;
  if old.status <> 'collected' and (
    new.status is distinct from old.status
    or new.reversal_reason is distinct from old.reversal_reason
    or new.reversed_by is distinct from old.reversed_by
    or new.reversed_at is distinct from old.reversed_at
  ) then
    raise exception 'A reversed receipt is immutable' using errcode = '22023';
  end if;
  if old.status = 'collected' and new.status in ('void','refunded')
    and nullif(btrim(coalesce(new.reversal_reason,'')),'') is null then
    raise exception 'A reversal reason is required' using errcode = '22023';
  end if;
  return new;
end
$function$;

create or replace function admin_service.record_collection_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into admin_service.request_events(school_id,request_id,event_type,note,actor_id)
  values(
    new.school_id,
    new.request_id,
    case when tg_op = 'INSERT' then 'collection_recorded' else 'collection_updated' end,
    case
      when tg_op = 'INSERT' then 'Receipt ' || new.receipt_no || ' recorded for ' || new.amount::text
      when new.status in ('void','refunded') and old.status = 'collected'
        then 'Receipt ' || new.receipt_no || ' ' || new.status || '. Reason: ' || new.reversal_reason
      else 'Receipt ' || new.receipt_no || ' status: ' || new.status
    end,
    auth.uid()
  );
  return new;
end
$function$;

revoke all on function admin_service.validate_school_settings() from public, anon, authenticated;
revoke all on function admin_service.guard_request_catalogue() from public, anon, authenticated;
revoke all on function admin_service.assign_receipt_number() from public, anon, authenticated;
revoke all on function admin_service.guard_collection_amount() from public, anon, authenticated;
revoke all on function admin_service.guard_request_completion() from public, anon, authenticated;
revoke all on function admin_service.protect_collection_receipt() from public, anon, authenticated;
revoke all on function admin_service.record_collection_event() from public, anon, authenticated;
