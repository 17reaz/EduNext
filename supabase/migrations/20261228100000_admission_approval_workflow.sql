-- Admission multi-stage approval workflow.
-- Every transition is tenant-scoped, permission-checked and audit logged.

alter table admission.applicants drop constraint if exists applicants_status_check;
alter table admission.applicants add constraint applicants_status_check
  check (status in ('submitted','under_review','assessment_scheduled','waitlisted','pending_approval','accepted','rejected','enrolled','withdrawn'));

insert into identity.permissions(permission_key,description) values
 ('admission.approvals.view','View admission approval queue and history'),
 ('admission.approvals.first_review','Perform first-stage admission review'),
 ('admission.approvals.final_approval','Perform final admission approval'),
 ('admission.approvals.configure','Configure admission approval stages')
on conflict(permission_key) do update set description=excluded.description;

-- Permissions remain assignable through the school's dynamic role-permission settings; no role names are hard-coded.

create table if not exists admission.approval_steps (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null references core.schools(id) on delete cascade,
 step_order integer not null check(step_order between 1 and 10),
 step_name text not null check(char_length(btrim(step_name)) between 2 and 80),
 permission_key text not null references identity.permissions(permission_key),
 is_required boolean not null default true,
 created_at timestamptz not null default now(),
 unique(school_id,step_order)
);
create table if not exists admission.approval_requests (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null references core.schools(id) on delete cascade,
 applicant_id uuid not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected','cancelled')),
 current_step integer not null default 1 check(current_step between 1 and 10),
 submitted_by uuid not null default auth.uid(),
 submitted_at timestamptz not null default now(),
 completed_at timestamptz,
 foreign key(school_id,applicant_id) references admission.applicants(school_id,id) on delete cascade
);
create unique index if not exists admission_one_active_approval_per_applicant
 on admission.approval_requests(school_id,applicant_id) where status='pending';
create index if not exists admission_approval_queue_idx
 on admission.approval_requests(school_id,status,submitted_at desc);
create table if not exists admission.approval_actions (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null references core.schools(id) on delete cascade,
 request_id uuid not null references admission.approval_requests(id) on delete cascade,
 step_order integer not null,
 step_name text not null,
 action text not null check(action in ('approved','rejected')),
 comment text,
 acted_by uuid not null default auth.uid(),
 acted_at timestamptz not null default now()
);
create index if not exists admission_approval_actions_request_idx
 on admission.approval_actions(school_id,request_id,acted_at);

alter table admission.approval_steps enable row level security;
alter table admission.approval_requests enable row level security;
alter table admission.approval_actions enable row level security;
grant select,insert,update,delete on admission.approval_steps to authenticated;
grant select on admission.approval_requests,admission.approval_actions to authenticated;
drop policy if exists admission_approval_steps_read on admission.approval_steps;
create policy admission_approval_steps_read on admission.approval_steps for select to authenticated
 using(private.has_school_permission(school_id,'admission.approvals.view') or private.has_school_permission(school_id,'admission.approvals.configure') or private.has_school_permission(school_id,'admission.manage.manage'));
drop policy if exists admission_approval_steps_manage on admission.approval_steps;
create policy admission_approval_steps_manage on admission.approval_steps for all to authenticated
 using(private.has_school_permission(school_id,'admission.approvals.configure') or private.has_school_permission(school_id,'admission.manage.manage'))
 with check(private.has_school_permission(school_id,'admission.approvals.configure') or private.has_school_permission(school_id,'admission.manage.manage'));
drop policy if exists admission_approval_requests_read on admission.approval_requests;
create policy admission_approval_requests_read on admission.approval_requests for select to authenticated
 using(private.has_school_permission(school_id,'admission.approvals.view') or private.has_school_permission(school_id,'admission.manage.manage'));
drop policy if exists admission_approval_actions_read on admission.approval_actions;
create policy admission_approval_actions_read on admission.approval_actions for select to authenticated
 using(private.has_school_permission(school_id,'admission.approvals.view'));

-- Default two-stage workflow for schools already configured for Admission.
insert into admission.approval_steps(school_id,step_order,step_name,permission_key)
select ss.school_id,1,'Admission Officer Review','admission.approvals.first_review'
from (select school_id from admission.school_settings union select distinct school_id from admission.applicants) ss
where not exists(select 1 from admission.approval_steps x where x.school_id=ss.school_id)
on conflict(school_id,step_order) do nothing;
insert into admission.approval_steps(school_id,step_order,step_name,permission_key)
select ss.school_id,2,'Principal Final Approval','admission.approvals.final_approval'
from (select school_id from admission.school_settings union select distinct school_id from admission.applicants) ss
where not exists(select 1 from admission.approval_steps x where x.school_id=ss.school_id and x.step_order=2)
on conflict(school_id,step_order) do nothing;

create or replace function admission.guard_approval_status_transition()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status is distinct from old.status and new.status in ('pending_approval','accepted','rejected')
   and coalesce(current_setting('app.admission_approval_transition',true),'')<>'on' then
   raise exception 'Admission approval transitions must use the approval workflow.';
 end if;
 return new;
end $$;
drop trigger if exists admission_applicant_approval_guard on admission.applicants;
create trigger admission_applicant_approval_guard before update of status on admission.applicants
for each row execute function admission.guard_approval_status_transition();
revoke all on function admission.guard_approval_status_transition() from public,anon,authenticated;

create or replace function admission.start_applicant_approval(p_school_id uuid,p_applicant_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_app admission.applicants%rowtype; v_request uuid;
begin
 if auth.uid() is null or not private.has_school_permission(p_school_id,'admission.update.update')
   and not private.has_school_permission(p_school_id,'admission.manage.manage') then
   raise exception 'You do not have permission to submit this application for approval.';
 end if;
 if not exists(select 1 from admission.approval_steps where school_id=p_school_id and is_required) then
   raise exception 'Configure at least one required approval stage first.';
 end if;
 select * into v_app from admission.applicants where id=p_applicant_id and school_id=p_school_id for update;
 if not found then raise exception 'Applicant not found.'; end if;
 if v_app.status not in ('submitted','under_review','assessment_scheduled','waitlisted') then
   raise exception 'Only active applications can be submitted for approval.';
 end if;
 if exists(select 1 from admission.approval_requests where school_id=p_school_id and applicant_id=p_applicant_id and status='pending') then
   raise exception 'This applicant already has an active approval request.';
 end if;
 select id into v_request from admission.approval_requests where school_id=p_school_id and applicant_id=p_applicant_id order by submitted_at desc limit 1;
 if v_request is not null then
   update admission.approval_requests set status='cancelled' where id=v_request and school_id=p_school_id and status='pending';
 end if;
 insert into admission.approval_requests(school_id,applicant_id,current_step,submitted_by)
 values(p_school_id,p_applicant_id,(select min(step_order) from admission.approval_steps where school_id=p_school_id and is_required),auth.uid())
 returning id into v_request;
 perform set_config('app.admission_approval_transition','on',true);
 update admission.applicants set status='pending_approval' where id=p_applicant_id and school_id=p_school_id;
 return v_request;
end $$;
revoke all on function admission.start_applicant_approval(uuid,uuid) from public,anon;
grant execute on function admission.start_applicant_approval(uuid,uuid) to authenticated;

create or replace function admission.decide_applicant_approval(
 p_school_id uuid,p_request_id uuid,p_decision text,p_comment text default null
) returns text language plpgsql security definer set search_path='' as $$
declare v_req admission.approval_requests%rowtype; v_step admission.approval_steps%rowtype; v_next integer;
begin
 if auth.uid() is null then raise exception 'Authentication required.'; end if;
 if p_decision not in ('approved','rejected') then raise exception 'Decision must be approved or rejected.'; end if;
 if p_decision='rejected' and char_length(btrim(coalesce(p_comment,'')))<5 then raise exception 'A rejection reason of at least 5 characters is required.'; end if;
 select * into v_req from admission.approval_requests where id=p_request_id and school_id=p_school_id for update;
 if not found or v_req.status<>'pending' then raise exception 'Active approval request not found.'; end if;
 select * into v_step from admission.approval_steps where school_id=p_school_id and step_order=v_req.current_step and is_required;
 if not found then raise exception 'The current approval stage is not configured.'; end if;
 if not (private.has_school_permission(p_school_id,v_step.permission_key) or private.has_school_permission(p_school_id,'admission.manage.manage')) then
   raise exception 'You do not have permission to complete this approval stage.';
 end if;
 insert into admission.approval_actions(school_id,request_id,step_order,step_name,action,comment,acted_by)
 values(p_school_id,p_request_id,v_step.step_order,v_step.step_name,p_decision,nullif(btrim(coalesce(p_comment,'')),''),auth.uid());
 if p_decision='rejected' then
   update admission.approval_requests set status='rejected',completed_at=now() where id=p_request_id;
   perform set_config('app.admission_approval_transition','on',true);
   update admission.applicants set status='rejected',reviewed_at=now(),reviewed_by=auth.uid()
    where id=v_req.applicant_id and school_id=p_school_id;
   return 'rejected';
 end if;
 select min(step_order) into v_next from admission.approval_steps
  where school_id=p_school_id and is_required and step_order>v_req.current_step;
 if v_next is not null then
   update admission.approval_requests set current_step=v_next where id=p_request_id;
   return 'pending';
 end if;
 update admission.approval_requests set status='approved',completed_at=now() where id=p_request_id;
 perform set_config('app.admission_approval_transition','on',true);
 update admission.applicants set status='accepted',reviewed_at=now(),reviewed_by=auth.uid()
  where id=v_req.applicant_id and school_id=p_school_id;
 return 'approved';
end $$;
revoke all on function admission.decide_applicant_approval(uuid,uuid,text,text) from public,anon;
grant execute on function admission.decide_applicant_approval(uuid,uuid,text,text) to authenticated;

-- Keep request/action writes behind the security-definer RPCs.
revoke insert,update,delete on admission.approval_requests,admission.approval_actions from anon,authenticated;
