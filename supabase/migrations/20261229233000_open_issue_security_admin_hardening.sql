-- Follow-up hardening for open EduNex issues: HR, admission, exams and Admin Service.
begin;

-- #158: independent HR reviewers cannot approve/reject their own staff requests.
create or replace function public.review_hr_request(
 p_school_id uuid,p_request_id uuid,p_request_type text,p_status text
) returns void language plpgsql security definer set search_path=''
as $$
declare v_reviewer uuid:=auth.uid(); v_staff_id uuid; v_updated integer;
begin
 if v_reviewer is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_status not in ('approved','rejected') then raise exception 'Invalid HR review status' using errcode='22023'; end if;
 if not private.has_school_permission(p_school_id,'hr.manage.manage') then raise exception 'HR review permission required' using errcode='42501'; end if;
 if p_request_type='hr_leave_applications' then
   select staff_id into v_staff_id from public.hr_leave_applications where id=p_request_id and school_id=p_school_id and status='pending' for update;
 elsif p_request_type='hr_profile_update_requests' then
   select staff_id into v_staff_id from public.hr_profile_update_requests where id=p_request_id and school_id=p_school_id and status='pending' for update;
 elsif p_request_type='hr_schedule_overrides' then
   select staff_id into v_staff_id from public.hr_schedule_overrides where id=p_request_id and school_id=p_school_id and status='pending' for update;
 else raise exception 'Unsupported HR request type' using errcode='22023';
 end if;
 if not found then raise exception 'Pending HR request was not found for this school' using errcode='P0002'; end if;
 if exists(select 1 from people.staff s where s.id=v_staff_id and s.school_id=p_school_id and s.user_id=v_reviewer) then
   raise exception 'You cannot review your own HR request' using errcode='42501';
 end if;
 if p_request_type='hr_leave_applications' then
   update public.hr_leave_applications set status=p_status,reviewed_by=v_reviewer,reviewed_at=now() where id=p_request_id and school_id=p_school_id and status='pending';
 elsif p_request_type='hr_profile_update_requests' then
   update public.hr_profile_update_requests set status=p_status,reviewed_by=v_reviewer,reviewed_at=now() where id=p_request_id and school_id=p_school_id and status='pending';
 else
   update public.hr_schedule_overrides set status=p_status,approved_by=v_reviewer,approved_at=now() where id=p_request_id and school_id=p_school_id and status='pending';
 end if;
 get diagnostics v_updated=row_count;
 if v_updated=0 then raise exception 'Pending HR request was not found for this school' using errcode='P0002'; end if;
end $$;
revoke all on function public.review_hr_request(uuid,uuid,text,text) from public,anon;
grant execute on function public.review_hr_request(uuid,uuid,text,text) to authenticated;

-- #220: reject duplicate external admission payment references per school and method.
create unique index if not exists admission_collection_transaction_reference_unique
on admission.collections(school_id,payment_method,lower(btrim(transaction_reference)))
where transaction_reference is not null and btrim(transaction_reference)<>'';

-- #233: published exam subject definitions cannot be edited or deleted.
create or replace function assessment.prevent_published_exam_subject_changes()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_exam_id uuid; v_school_id uuid; v_status text;
begin
 if tg_op='DELETE' then v_exam_id:=old.exam_id; v_school_id:=old.school_id;
 else v_exam_id:=old.exam_id; v_school_id:=old.school_id; end if;
 select status into v_status from assessment.exams where id=v_exam_id and school_id=v_school_id for update;
 if v_status='published' then raise exception 'Published exam subjects are locked'; end if;
 if tg_op='DELETE' then return old; else return new; end if;
end $$;
drop trigger if exists prevent_published_exam_subject_changes on assessment.exam_subjects;
create trigger prevent_published_exam_subject_changes
before update or delete on assessment.exam_subjects
for each row execute function assessment.prevent_published_exam_subject_changes();

-- Admin Service shared validation for catalogue/service linkage and request fee.
create or replace function admin_service.validate_request_service()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_fee numeric(12,2); v_active boolean;
begin
 if new.service_id is null then
   if new.fee_amount is null or new.fee_amount<0 then raise exception 'Service fee must be non-negative'; end if;
   return new;
 end if;
 select default_fee,is_active into v_fee,v_active
 from admin_service.service_catalogue where school_id=new.school_id and id=new.service_id;
 if not found then raise exception 'Service catalogue item not found for this school'; end if;
 if tg_op='INSERT' and not v_active then raise exception 'Inactive services cannot be requested'; end if;
 if tg_op='INSERT' or new.service_id is distinct from old.service_id then
   if not v_active then raise exception 'Inactive services cannot be selected'; end if;
   new.fee_amount:=v_fee;
 elsif new.fee_amount is distinct from old.fee_amount then
   raise exception 'Request fee is catalogue-controlled; update the service catalogue instead';
 end if;
 return new;
end $$;
drop trigger if exists admin_service_request_service_guard on admin_service.requests;
create trigger admin_service_request_service_guard
before insert or update of service_id,fee_amount on admin_service.requests
for each row execute function admin_service.validate_request_service();

-- #272 and #276: completion guard works for INSERT and UPDATE; malformed settings
-- are rejected at write time rather than failing unpredictably in the trigger.
alter table admin_service.school_settings
 drop constraint if exists admin_service_settings_supported_types;
alter table admin_service.school_settings
 add constraint admin_service_settings_supported_types check (
   (not (settings ? 'require_collection_before_completion')
     or jsonb_typeof(settings->'require_collection_before_completion')='boolean')
   and (not (settings ? 'default_priority')
     or settings->>'default_priority' in ('low','normal','high','urgent'))
   and (not (settings ? 'allow_external_requesters')
     or jsonb_typeof(settings->'allow_external_requesters')='boolean')
 );
create or replace function admin_service.guard_request_completion()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_required boolean:=false; v_collected numeric(12,2):=0;
begin
 if new.status<>'completed' or (tg_op='UPDATE' and old.status='completed') then return new; end if;
 select coalesce((settings->>'require_collection_before_completion')='true',false)
 into v_required from admin_service.school_settings where school_id=new.school_id;
 if v_required then
   select coalesce(sum(amount),0) into v_collected from admin_service.collections
   where school_id=new.school_id and request_id=new.id and status='collected';
   if v_collected<new.fee_amount then raise exception 'Full service fee collection is required before completion'; end if;
 end if;
 return new;
end $$;
drop trigger if exists admin_service_request_completion_guard on admin_service.requests;
create trigger admin_service_request_completion_insert_guard
before insert on admin_service.requests
for each row execute function admin_service.guard_request_completion();
create trigger admin_service_request_completion_update_guard
before update of status on admin_service.requests
for each row execute function admin_service.guard_request_completion();

-- #273: no collections against cancelled/rejected requests.
create or replace function admin_service.guard_collection_amount()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_fee numeric(12,2); v_collected numeric(12,2); v_status text;
begin
 if tg_op='INSERT' and new.status<>'collected' then raise exception 'New receipts must start as collected'; end if;
 if new.status<>'collected' then return new; end if;
 select fee_amount,status into v_fee,v_status from admin_service.requests
 where school_id=new.school_id and id=new.request_id for update;
 if not found then raise exception 'Service request not found for this school'; end if;
 if v_status in ('cancelled','rejected') then raise exception 'Collections are not allowed for cancelled or rejected requests'; end if;
 if tg_op='UPDATE' and old.status='collected' and old.amount=new.amount and old.request_id=new.request_id then return new; end if;
 select coalesce(sum(amount),0) into v_collected from admin_service.collections
 where school_id=new.school_id and request_id=new.request_id and status='collected'
 and (tg_op='INSERT' or id<>new.id);
 if v_collected+new.amount>v_fee then raise exception 'Collection exceeds the outstanding service fee'; end if;
 return new;
end $$;
drop trigger if exists admin_service_collection_amount_guard on admin_service.collections;
create trigger admin_service_collection_amount_insert_guard
before insert on admin_service.collections
for each row execute function admin_service.guard_collection_amount();
create trigger admin_service_collection_amount_update_guard
before update of request_id,amount,status on admin_service.collections
for each row execute function admin_service.guard_collection_amount();

-- #277: receipt numbers are always allocated by the database, never caller supplied.
create or replace function admin_service.assign_receipt_number()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_period text:=to_char(current_date,'YYMM'); v_next bigint;
begin
 perform pg_advisory_xact_lock(hashtextextended(new.school_id::text||':receipt',0));
 select coalesce(max(nullif(split_part(receipt_no,'-',3),'')::bigint),0)+1 into v_next
 from admin_service.collections where school_id=new.school_id and receipt_no like 'ASR-'||v_period||'-%';
 new.receipt_no:='ASR-'||v_period||'-'||lpad(v_next::text,5,'0');
 return new;
end $$;
drop trigger if exists admin_service_receipt_number on admin_service.collections;
create trigger admin_service_receipt_number before insert on admin_service.collections
for each row execute function admin_service.assign_receipt_number();

-- #278: receipt insert must be a new collected receipt; reversals require a reason and actor.
create or replace function admin_service.protect_collection_receipt()
returns trigger language plpgsql set search_path=''
as $$
begin
 if tg_op='INSERT' then
   if new.status<>'collected' or new.reversed_by is not null or new.reversed_at is not null or new.reversal_reason is not null then
     raise exception 'New receipts must be collected; use the audited reversal workflow';
   end if;
   return new;
 end if;
 if old.request_id is distinct from new.request_id or old.receipt_no is distinct from new.receipt_no
 or old.amount is distinct from new.amount or old.payment_method is distinct from new.payment_method
 or old.transaction_reference is distinct from new.transaction_reference then
   raise exception 'Receipt details are immutable; void or refund the receipt instead';
 end if;
 if old.status<>'collected' and new.status is distinct from old.status then raise exception 'A reversed receipt cannot be changed again'; end if;
 if new.status in ('void','refunded') and (
   nullif(btrim(new.reversal_reason),'') is null or new.reversed_by is null or new.reversed_at is null
 ) then raise exception 'A reversal reason, actor and timestamp are required'; end if;
 return new;
end $$;
drop trigger if exists admin_service_receipt_immutable on admin_service.collections;
create trigger admin_service_receipt_immutable before insert or update on admin_service.collections
for each row execute function admin_service.protect_collection_receipt();

-- #281: bounded, nonblank catalogue text.
alter table admin_service.service_catalogue
 drop constraint if exists admin_service_catalogue_text_bounds;
alter table admin_service.service_catalogue
 add constraint admin_service_catalogue_text_bounds check (
   length(btrim(service_code)) between 1 and 40
   and length(btrim(name)) between 1 and 120
   and length(btrim(category)) between 1 and 60
   and (description is null or length(description)<=1000)
 ) not valid;

commit;
