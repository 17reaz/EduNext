-- EduNex SMS wallet, manual recharge approval, credit ledger and send reports.
create table if not exists public.sms_wallets (
 school_id uuid primary key references core.schools(id) on delete cascade,
 credit_balance integer not null default 0 check (credit_balance >= 0),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.sms_recharge_requests (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 requested_credits integer not null check (requested_credits > 0), amount_bdt numeric(12,2) not null check (amount_bdt > 0),
 payment_method text not null check (payment_method in ('bkash','nagad','bank')), transaction_id text not null,
 payer_number text, note text, status text not null default 'pending' check (status in ('pending','approved','rejected')),
 reviewed_by uuid references auth.users(id), reviewed_at timestamptz, review_note text,
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now(),
 unique(payment_method, transaction_id)
);
create table if not exists public.sms_credit_ledger (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 transaction_type text not null check (transaction_type in ('recharge','debit','refund','adjustment')),
 credits integer not null check (credits > 0), reference_id uuid, note text,
 created_by uuid references auth.users(id), created_at timestamptz not null default now()
);
create table if not exists public.sms_delivery_logs (
 id uuid primary key default gen_random_uuid(), school_id uuid not null references core.schools(id) on delete cascade,
 recipient text not null, message text not null, sms_units integer not null default 1 check (sms_units > 0),
 status text not null default 'processing' check (status in ('processing','accepted','failed')),
 provider_response text, created_by uuid references auth.users(id), created_at timestamptz not null default now(), finalized_at timestamptz
);
create index if not exists sms_recharge_requests_school_created_idx on public.sms_recharge_requests(school_id,created_at desc);
create index if not exists sms_recharge_requests_pending_idx on public.sms_recharge_requests(status,created_at desc);
create index if not exists sms_delivery_logs_school_created_idx on public.sms_delivery_logs(school_id,created_at desc);
create index if not exists sms_credit_ledger_school_created_idx on public.sms_credit_ledger(school_id,created_at desc);
alter table public.sms_wallets enable row level security;
alter table public.sms_recharge_requests enable row level security;
alter table public.sms_credit_ledger enable row level security;
alter table public.sms_delivery_logs enable row level security;
revoke all on public.sms_wallets,public.sms_recharge_requests,public.sms_credit_ledger,public.sms_delivery_logs from anon,authenticated;
grant select on public.sms_wallets,public.sms_recharge_requests,public.sms_credit_ledger,public.sms_delivery_logs to authenticated;
grant insert on public.sms_recharge_requests to authenticated;
grant all on public.sms_wallets,public.sms_recharge_requests,public.sms_credit_ledger,public.sms_delivery_logs to service_role;
create policy sms_wallets_member_read on public.sms_wallets for select to authenticated using (
 exists(select 1 from identity.school_memberships m where m.school_id=sms_wallets.school_id and m.user_id=(select auth.uid()) and m.status='active'));
create policy sms_recharge_member_read on public.sms_recharge_requests for select to authenticated using (
 public.is_edunext_platform_admin() or exists(select 1 from identity.school_memberships m where m.school_id=sms_recharge_requests.school_id and m.user_id=(select auth.uid()) and m.status='active'));
create policy sms_recharge_member_submit on public.sms_recharge_requests for insert to authenticated with check (
 created_by=(select auth.uid()) and status='pending' and reviewed_by is null and reviewed_at is null
 and exists(select 1 from identity.school_memberships m where m.school_id=sms_recharge_requests.school_id and m.user_id=(select auth.uid()) and m.status='active'));
create policy sms_ledger_member_read on public.sms_credit_ledger for select to authenticated using (
 exists(select 1 from identity.school_memberships m where m.school_id=sms_credit_ledger.school_id and m.user_id=(select auth.uid()) and m.status='active'));
create policy sms_logs_member_read on public.sms_delivery_logs for select to authenticated using (
 exists(select 1 from identity.school_memberships m where m.school_id=sms_delivery_logs.school_id and m.user_id=(select auth.uid()) and m.status='active'));

create or replace function public.sms_reserve_credit(p_school_id uuid,p_recipient text,p_message text,p_sms_units integer,p_user_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_balance integer; v_log_id uuid;
begin
 if coalesce(current_setting('request.jwt.claim.role',true),'') <> 'service_role' then raise exception 'service role required'; end if;
 if p_sms_units<1 or p_sms_units>100 then raise exception 'Invalid SMS units'; end if;
 select credit_balance into v_balance from public.sms_wallets where school_id=p_school_id for update;
 if not found or v_balance<p_sms_units then raise exception 'Insufficient SMS credits'; end if;
 update public.sms_wallets set credit_balance=credit_balance-p_sms_units,updated_at=now() where school_id=p_school_id;
 insert into public.sms_delivery_logs(school_id,recipient,message,sms_units,status,created_by)
 values(p_school_id,p_recipient,p_message,p_sms_units,'processing',p_user_id) returning id into v_log_id;
 insert into public.sms_credit_ledger(school_id,transaction_type,credits,reference_id,note,created_by)
 values(p_school_id,'debit',p_sms_units,v_log_id,'SMS credit reserved for outgoing message',p_user_id);
 return v_log_id;
end; $$;

create or replace function public.sms_finalize_send(p_log_id uuid,p_success boolean,p_provider_response text)
returns void language plpgsql security definer set search_path=''
as $$
declare v_log public.sms_delivery_logs%rowtype;
begin
 if coalesce(current_setting('request.jwt.claim.role',true),'') <> 'service_role' then raise exception 'service role required'; end if;
 select * into v_log from public.sms_delivery_logs where id=p_log_id for update;
 if not found or v_log.status<>'processing' then return; end if;
 update public.sms_delivery_logs set status=case when p_success then 'accepted' else 'failed' end,
 provider_response=left(coalesce(p_provider_response,''),500),finalized_at=now() where id=p_log_id;
 if not p_success then
  update public.sms_wallets set credit_balance=credit_balance+v_log.sms_units,updated_at=now() where school_id=v_log.school_id;
  insert into public.sms_credit_ledger(school_id,transaction_type,credits,reference_id,note,created_by)
  values(v_log.school_id,'refund',v_log.sms_units,p_log_id,'Refund for rejected SMS request',v_log.created_by);
 end if;
end; $$;

create or replace function public.sms_approve_recharge(p_request_id uuid,p_approve boolean,p_review_note text default null)
returns void language plpgsql security definer set search_path=''
as $$
declare v_request public.sms_recharge_requests%rowtype;
begin
 if (select auth.uid()) is null or not public.is_edunext_platform_admin() then raise exception 'Platform administrator access required'; end if;
 select * into v_request from public.sms_recharge_requests where id=p_request_id for update;
 if not found or v_request.status<>'pending' then raise exception 'Recharge request is no longer pending'; end if;
 update public.sms_recharge_requests set status=case when p_approve then 'approved' else 'rejected' end,
 reviewed_by=(select auth.uid()),reviewed_at=now(),review_note=left(p_review_note,500) where id=p_request_id;
 if p_approve then
  insert into public.sms_wallets(school_id,credit_balance) values(v_request.school_id,v_request.requested_credits)
  on conflict(school_id) do update set credit_balance=public.sms_wallets.credit_balance+excluded.credit_balance,updated_at=now();
  insert into public.sms_credit_ledger(school_id,transaction_type,credits,reference_id,note,created_by)
  values(v_request.school_id,'recharge',v_request.requested_credits,v_request.id,
  'Manual recharge approved: '||v_request.payment_method||' / '||v_request.transaction_id,(select auth.uid()));
 end if;
end; $$;
revoke all on function public.sms_reserve_credit(uuid,text,text,integer,uuid) from public,anon,authenticated;
revoke all on function public.sms_finalize_send(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.sms_reserve_credit(uuid,text,text,integer,uuid) to service_role;
grant execute on function public.sms_finalize_send(uuid,boolean,text) to service_role;
revoke all on function public.sms_approve_recharge(uuid,boolean,text) from public,anon;
grant execute on function public.sms_approve_recharge(uuid,boolean,text) to authenticated;
