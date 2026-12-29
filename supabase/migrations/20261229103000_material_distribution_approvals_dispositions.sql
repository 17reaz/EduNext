-- Material Distribution: auditable approvals, non-good returns and disposition decisions.
do language plpgsql 'begin
 if not exists (select 1 from pg_constraint where conname = ''material_returns_school_id_unique'' and conrelid = ''inventory.material_returns''::regclass) then
  alter table inventory.material_returns add constraint material_returns_school_id_unique unique (school_id,id);
 end if;
end';

create table if not exists inventory.material_request_approval_history (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 request_id uuid not null, from_status text not null, to_status text not null check(to_status in ('approved','rejected')),
 decision_note text, actor_id uuid references auth.users(id) on delete set null default auth.uid(), decided_at timestamptz not null default now(),
 foreign key(school_id,request_id) references inventory.material_requests(school_id,id), unique(school_id,id)
);
create index if not exists material_request_approval_history_idx on inventory.material_request_approval_history(school_id,request_id,decided_at desc);
create or replace function inventory.log_material_request_decision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if old.status is distinct from new.status and new.status in ('approved','rejected') then
  insert into inventory.material_request_approval_history(school_id,request_id,from_status,to_status,decision_note,actor_id,decided_at)
  values(new.school_id,new.id,old.status,new.status,new.decision_note,auth.uid(),coalesce(new.decided_at,now()));
 end if; return new;
end; $$;
drop trigger if exists material_request_decision_history on inventory.material_requests;
create trigger material_request_decision_history after update of status on inventory.material_requests for each row execute function inventory.log_material_request_decision();

create table if not exists inventory.material_dispositions (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 return_id uuid not null, distribution_id uuid not null, quantity numeric(14,3) not null check(quantity>0),
 condition text not null check(condition in ('damaged','lost')), status text not null default 'pending' check(status in ('pending','resolved')),
 disposition text check(disposition in ('repair','write_off','lost_confirmed','returned_to_vendor')), decision_note text,
 reported_by uuid references auth.users(id) on delete set null default auth.uid(), decided_by uuid references auth.users(id) on delete set null,
 decided_at timestamptz, created_at timestamptz not null default now(),
 foreign key(school_id,return_id) references inventory.material_returns(school_id,id),
 foreign key(school_id,distribution_id) references inventory.material_distributions(school_id,id), unique(school_id,id),
 check((status='pending' and disposition is null and decided_at is null) or (status='resolved' and disposition is not null and decided_at is not null))
);
create index if not exists material_dispositions_school_status_idx on inventory.material_dispositions(school_id,status,created_at desc);
create or replace function inventory.guard_material_disposition() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='UPDATE' then
  if old.school_id is distinct from new.school_id or old.return_id is distinct from new.return_id or old.distribution_id is distinct from new.distribution_id
   or old.quantity is distinct from new.quantity or old.condition is distinct from new.condition then raise exception 'Disposition identity is immutable' using errcode='23514'; end if;
  if old.status='resolved' then raise exception 'Resolved dispositions cannot be changed' using errcode='23514'; end if;
  if new.status<>'resolved' or new.disposition is null then raise exception 'A disposition decision is required' using errcode='23514'; end if;
  if not private.has_school_table_permission(new.school_id,'material-distribution','returns','update') then raise exception 'You do not have permission to decide dispositions' using errcode='42501'; end if;
  if new.condition='damaged' and new.disposition='lost_confirmed' then raise exception 'Damaged materials cannot be marked as lost' using errcode='23514'; end if;
  if new.condition='lost' and new.disposition not in ('lost_confirmed','write_off') then raise exception 'Lost materials require a loss confirmation or write-off' using errcode='23514'; end if;
  new.decided_by:=auth.uid(); new.decided_at:=now();
 end if; return new;
end; $$;
drop trigger if exists material_disposition_guard on inventory.material_dispositions;
create trigger material_disposition_guard before update on inventory.material_dispositions for each row execute function inventory.guard_material_disposition();

create or replace function inventory.post_material_return() returns trigger language plpgsql security invoker set search_path='' as $$
declare v_distribution inventory.material_distributions%rowtype;
begin
 if auth.uid() is null then raise exception 'Authenticated actor required' using errcode='42501'; end if;
 if not private.has_school_table_permission(new.school_id,'material-distribution','distribution','update')
  or not private.has_school_table_permission(new.school_id,'inventory','stock_movements','create') then raise exception 'You do not have permission to receive returned materials' using errcode='42501'; end if;
 select * into v_distribution from inventory.material_distributions where school_id=new.school_id and id=new.distribution_id for update;
 if not found then raise exception 'Distribution not found' using errcode='P0002'; end if;
 if v_distribution.returned_quantity+new.quantity>v_distribution.quantity then raise exception 'Return quantity exceeds the outstanding issued quantity' using errcode='23514'; end if;
 update inventory.material_distributions set returned_quantity=returned_quantity+new.quantity,
  status=case when returned_quantity+new.quantity=quantity then 'returned' else 'partially_returned' end
  where school_id=new.school_id and id=new.distribution_id;
 if new.condition='good' then
  insert into inventory.stock_movements(school_id,item_id,movement_type,quantity,reference,movement_date,source_type,source_id,notes)
  values(new.school_id,v_distribution.item_id,'in',new.quantity,v_distribution.distribution_no,new.returned_on,'material_return',new.id,coalesce(new.notes,'Good condition return'));
 end if;
 new.received_by:=auth.uid(); return new;
end; $$;
drop trigger if exists material_return_post_stock on inventory.material_returns;
create trigger material_return_post_stock before insert on inventory.material_returns for each row execute function inventory.post_material_return();
create or replace function inventory.create_material_disposition() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.condition in ('damaged','lost') then
  insert into inventory.material_dispositions(school_id,return_id,distribution_id,quantity,condition)
  values(new.school_id,new.id,new.distribution_id,new.quantity,new.condition);
 end if; return new;
end; $$;
drop trigger if exists material_return_create_disposition on inventory.material_returns;
create trigger material_return_create_disposition after insert on inventory.material_returns for each row execute function inventory.create_material_disposition();

alter table inventory.material_request_approval_history enable row level security;
alter table inventory.material_dispositions enable row level security;
revoke all on inventory.material_request_approval_history,inventory.material_dispositions from anon,authenticated;
grant select,insert on inventory.material_request_approval_history to authenticated;
grant select,insert,update on inventory.material_dispositions to authenticated;
drop policy if exists material_request_approval_history_select on inventory.material_request_approval_history;
create policy material_request_approval_history_select on inventory.material_request_approval_history for select to authenticated
 using(private.has_school_table_permission(school_id,'material-distribution','requests','view'));
drop policy if exists material_request_approval_history_insert on inventory.material_request_approval_history;
create policy material_request_approval_history_insert on inventory.material_request_approval_history for insert to authenticated
 with check(private.has_school_table_permission(school_id,'material-distribution','requests','update'));
drop policy if exists material_dispositions_select on inventory.material_dispositions;
create policy material_dispositions_select on inventory.material_dispositions for select to authenticated
 using(private.has_school_table_permission(school_id,'material-distribution','returns','view'));
drop policy if exists material_dispositions_insert on inventory.material_dispositions;
create policy material_dispositions_insert on inventory.material_dispositions for insert to authenticated
 with check(private.has_school_table_permission(school_id,'material-distribution','distribution','create'));
drop policy if exists material_dispositions_update on inventory.material_dispositions;
create policy material_dispositions_update on inventory.material_dispositions for update to authenticated
 using(private.has_school_table_permission(school_id,'material-distribution','returns','update'))
 with check(private.has_school_table_permission(school_id,'material-distribution','returns','update'));
